import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditResult, Role } from '@prisma/client';
import { randomBytes } from 'crypto';
import {
  CreateAllergyRequest,
  CreatePatientRequest,
  normalizeActiveIngredient,
} from '@samed/shared';
import { PrismaService } from '../prisma/prisma.service';
import { AuditRepository } from '../audit/audit.repository';

@Injectable()
export class PatientsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditRepo: AuditRepository,
  ) {}

  async search(q?: string) {
    const patients = await this.prisma.patient.findMany({
      where: q
        ? {
            OR: [
              { fullName: { contains: q, mode: 'insensitive' } },
              { documentNumber: { contains: q, mode: 'insensitive' } },
              { qrCode: { contains: q, mode: 'insensitive' } },
            ],
          }
        : undefined,
      orderBy: { createdAt: 'desc' },
    });

    return patients.map((p) => this.toSummary(p));
  }

  async create(dto: CreatePatientRequest, actorId: string) {
    const existing = await this.prisma.patient.findUnique({
      where: { documentNumber: dto.documentNumber },
    });
    if (existing) {
      throw new ConflictException({
        code: 'PATIENT_DOCUMENT_EXISTS',
        message: 'Ya existe un paciente registrado con ese numero de documento.',
      });
    }

    const qrCode = `SAMED-PAT-${randomBytes(4).toString('hex').toUpperCase()}`;
    const created = await this.prisma.patient.create({
      data: {
        documentNumber: dto.documentNumber,
        qrCode,
        fullName: dto.fullName,
        birthDate: new Date(dto.birthDate),
        ward: dto.ward ?? null,
        bed: dto.bed ?? null,
        admittedById: actorId,
      },
    });

    await this.auditRepo.createIndependent({
      userId: actorId,
      patientId: created.id,
      action: 'PATIENT_ADMIT',
      entityType: 'Patient',
      entityId: created.id,
      result: AuditResult.EXITO,
    });

    return this.toSummary(created);
  }

  async findById(id: string, role: Role) {
    const patient = await this.prisma.patient.findUnique({
      where: { id },
      include: { allergies: true },
    });
    if (!patient) {
      throw new NotFoundException({
        code: 'PATIENT_NOT_FOUND',
        message: 'Paciente no encontrado.',
      });
    }

    // Separación de datos clínicos: ADMINISTRADOR solo ve ficha administrativa (RNF-002, RNF-108)
    if (role === Role.ADMINISTRADOR) {
      return this.toSummary(patient);
    }

    return {
      ...this.toSummary(patient),
      noKnownAllergies: patient.noKnownAllergies,
      allergies: patient.allergies,
    };
  }

  async listAllergies(patientId: string) {
    const patient = await this.prisma.patient.findUnique({ where: { id: patientId } });
    if (!patient) {
      throw new NotFoundException({
        code: 'PATIENT_NOT_FOUND',
        message: 'Paciente no encontrado.',
      });
    }
    return this.prisma.allergy.findMany({
      where: { patientId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async addAllergy(patientId: string, dto: CreateAllergyRequest, actorId: string) {
    const patient = await this.prisma.patient.findUnique({ where: { id: patientId } });
    if (!patient) {
      throw new NotFoundException({
        code: 'PATIENT_NOT_FOUND',
        message: 'Paciente no encontrado.',
      });
    }

    const normalized = normalizeActiveIngredient(dto.activeIngredient);
    const existing = await this.prisma.allergy.findUnique({
      where: {
        patientId_activeIngredient: { patientId, activeIngredient: normalized },
      },
    });
    if (existing) {
      throw new ConflictException({
        code: 'ALLERGY_ALREADY_REGISTERED',
        message: 'La alergia al principio activo ya se encuentra registrada.',
      });
    }

    const allergy = await this.prisma.$transaction(async (tx) => {
      const created = await tx.allergy.create({
        data: {
          patientId,
          activeIngredient: normalized,
          severity: dto.severity ?? null,
          notes: dto.notes ?? null,
          recordedById: actorId,
        },
      });
      await tx.patient.update({
        where: { id: patientId },
        data: { noKnownAllergies: false },
      });
      await this.auditRepo.createInTransaction(tx, {
        userId: actorId,
        patientId,
        action: 'ALLERGY_REGISTER',
        entityType: 'Allergy',
        entityId: created.id,
        result: AuditResult.EXITO,
        metadata: { activeIngredient: normalized },
      });
      return created;
    });

    return allergy;
  }

  private toSummary(p: {
    id: string;
    documentNumber: string;
    qrCode: string;
    fullName: string;
    birthDate: Date;
    ward: string | null;
    bed: string | null;
  }) {
    return {
      id: p.id,
      documentNumber: p.documentNumber,
      qrCode: p.qrCode,
      fullName: p.fullName,
      birthDate: p.birthDate.toISOString().slice(0, 10),
      ward: p.ward,
      bed: p.bed,
    };
  }
}
