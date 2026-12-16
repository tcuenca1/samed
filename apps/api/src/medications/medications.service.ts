import { ConflictException, Injectable } from '@nestjs/common';
import { AuditResult } from '@prisma/client';
import { CreateMedicationRequest, normalizeActiveIngredient } from '@samed/shared';
import { PrismaService } from '../prisma/prisma.service';
import { AuditRepository } from '../audit/audit.repository';

@Injectable()
export class MedicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditRepo: AuditRepository,
  ) {}

  async list() {
    const meds = await this.prisma.medication.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
    return meds.map((m) => ({
      id: m.id,
      code: m.code,
      name: m.name,
      activeIngredient: m.activeIngredient,
      maxDailyDoseMg: Number(m.maxDailyDoseMg),
      unit: m.unit,
    }));
  }

  async create(dto: CreateMedicationRequest, actorId: string) {
    const existing = await this.prisma.medication.findUnique({ where: { code: dto.code } });
    if (existing) {
      throw new ConflictException({
        code: 'MEDICATION_CODE_EXISTS',
        message: 'Ya existe un medicamento con ese codigo.',
      });
    }

    const created = await this.prisma.medication.create({
      data: {
        code: dto.code,
        name: dto.name,
        activeIngredient: normalizeActiveIngredient(dto.activeIngredient),
        maxDailyDoseMg: dto.maxDailyDoseMg,
        unit: dto.unit,
      },
    });

    await this.auditRepo.createIndependent({
      userId: actorId,
      action: 'MEDICATION_CREATE',
      entityType: 'Medication',
      entityId: created.id,
      result: AuditResult.EXITO,
    });

    return {
      id: created.id,
      code: created.code,
      name: created.name,
      activeIngredient: created.activeIngredient,
      maxDailyDoseMg: Number(created.maxDailyDoseMg),
      unit: created.unit,
    };
  }
}
