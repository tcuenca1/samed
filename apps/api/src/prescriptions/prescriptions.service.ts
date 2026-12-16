import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { AuditResult, DoseStatus, PrescriptionStatus } from '@prisma/client';
import {
  CreatePrescriptionRequest,
  normalizeActiveIngredient,
  RejectPrescriptionRequest,
  SuspendPrescriptionRequest,
  ValidatePrescriptionRequest,
} from '@samed/shared';
import { PrismaService } from '../prisma/prisma.service';
import { AuditRepository } from '../audit/audit.repository';
import { InteractionsClientService } from '../interactions-client/interactions-client.service';

@Injectable()
export class PrescriptionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditRepo: AuditRepository,
    private readonly interactionsClient: InteractionsClientService,
  ) {}

  async list(patientId?: string, status?: PrescriptionStatus) {
    const rows = await this.prisma.prescription.findMany({
      where: {
        ...(patientId ? { patientId } : {}),
        ...(status ? { status } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
    return rows.map((r) => this.toDto(r));
  }

  async create(dto: CreatePrescriptionRequest, actorId: string) {
    const [patient, med] = await Promise.all([
      this.prisma.patient.findUnique({ where: { id: dto.patientId } }),
      this.prisma.medication.findUnique({ where: { id: dto.medicationId } }),
    ]);
    if (!patient) {
      throw new NotFoundException({ code: 'PATIENT_NOT_FOUND', message: 'Paciente no encontrado.' });
    }
    if (!med) {
      throw new NotFoundException({ code: 'MEDICATION_NOT_FOUND', message: 'Medicamento no encontrado.' });
    }

    const created = await this.prisma.prescription.create({
      data: {
        patientId: dto.patientId,
        medicationId: dto.medicationId,
        prescribedById: actorId,
        status: PrescriptionStatus.BORRADOR,
        doseMg: dto.doseMg,
        route: dto.route,
        frequencyHours: dto.frequencyHours,
        durationDays: dto.durationDays,
      },
    });

    await this.auditRepo.createIndependent({
      userId: actorId,
      patientId: created.patientId,
      action: 'PRESCRIPTION_CREATE',
      entityType: 'Prescription',
      entityId: created.id,
      result: AuditResult.EXITO,
    });

    return this.toDto(created);
  }

  async findById(id: string) {
    const rx = await this.prisma.prescription.findUnique({
      where: { id },
      include: { scheduledDoses: { orderBy: { scheduledAt: 'asc' } } },
    });
    if (!rx) {
      throw new NotFoundException({ code: 'PRESCRIPTION_NOT_FOUND', message: 'Prescripcion no encontrada.' });
    }
    return {
      ...this.toDto(rx),
      doses: rx.scheduledDoses.map((d) => ({
        id: d.id,
        prescriptionId: d.prescriptionId,
        patientId: d.patientId,
        batchId: d.batchId,
        status: d.status,
        doseMg: Number(d.doseMg),
        scheduledAt: d.scheduledAt.toISOString(),
        dispensedAt: d.dispensedAt ? d.dispensedAt.toISOString() : null,
        omittedAt: d.omittedAt ? d.omittedAt.toISOString() : null,
        omissionReason: d.omissionReason,
      })),
    };
  }

  async emit(id: string, actorId: string) {
    const rx = await this.prisma.prescription.findUnique({ where: { id } });
    if (!rx) {
      throw new NotFoundException({ code: 'PRESCRIPTION_NOT_FOUND', message: 'Prescripcion no encontrada.' });
    }
    if (rx.status !== PrescriptionStatus.BORRADOR) {
      throw new ConflictException({
        code: 'INVALID_PRESCRIPTION_STATE',
        message: `No se puede emitir una prescripcion en estado ${rx.status}.`,
      });
    }

    const updated = await this.prisma.prescription.update({
      where: { id },
      data: { status: PrescriptionStatus.PRESCRITA, emittedAt: new Date() },
    });

    await this.auditRepo.createIndependent({
      userId: actorId,
      patientId: updated.patientId,
      action: 'PRESCRIPTION_EMIT',
      entityType: 'Prescription',
      entityId: updated.id,
      result: AuditResult.EXITO,
    });

    return this.toDto(updated);
  }

  async validate(id: string, dto: ValidatePrescriptionRequest, actorId: string) {
    const rx = await this.prisma.prescription.findUnique({
      where: { id },
      include: { medication: true, patient: { include: { allergies: true } } },
    });
    if (!rx) {
      throw new NotFoundException({ code: 'PRESCRIPTION_NOT_FOUND', message: 'Prescripcion no encontrada.' });
    }
    if (rx.status !== PrescriptionStatus.PRESCRITA) {
      throw new ConflictException({
        code: 'INVALID_PRESCRIPTION_STATE',
        message: `Solo se pueden validar prescripciones en estado PRESCRITA (actual: ${rx.status}).`,
      });
    }

    // Separación de funciones (RF-032): un usuario no puede validar su propia prescripción
    if (rx.prescribedById === actorId) {
      await this.auditRepo.createIndependent({
        userId: actorId,
        patientId: rx.patientId,
        action: 'PRESCRIPTION_VALIDATE',
        entityType: 'Prescription',
        entityId: rx.id,
        result: AuditResult.BLOQUEADO,
        reason: 'Auto-validacion prohibida (RF-032)',
      });
      throw new ForbiddenException({
        code: 'SELF_VALIDATION_FORBIDDEN',
        message: 'No se permite validar una prescripcion creada por el mismo usuario.',
      });
    }

    // RN-002 en PN-03 (RF-010): verificar alergia al principio activo
    const targetIngredient = normalizeActiveIngredient(rx.medication.activeIngredient);
    const hasAllergy = rx.patient.allergies.some(
      (a) => normalizeActiveIngredient(a.activeIngredient) === targetIngredient,
    );
    if (hasAllergy) {
      await this.auditRepo.createIndependent({
        userId: actorId,
        patientId: rx.patientId,
        action: 'PRESCRIPTION_VALIDATE',
        entityType: 'Prescription',
        entityId: rx.id,
        result: AuditResult.BLOQUEADO,
        reason: `Alergia activa a ${rx.medication.activeIngredient} (RN-002)`,
      });
      throw new UnprocessableEntityException({
        code: 'RN_002_ALLERGY_CONFLICT',
        message: `Paciente presenta alergia registrada al principio activo ${rx.medication.activeIngredient}.`,
      });
    }

    // Consulta externa de interacciones con timeout 3 s y degradación manual (RF-028, RF-029)
    const activeOrders = await this.prisma.prescription.findMany({
      where: { patientId: rx.patientId, status: PrescriptionStatus.VALIDADA },
      include: { medication: true },
    });
    const ingredients = Array.from(
      new Set([
        targetIngredient,
        ...activeOrders.map((o) => normalizeActiveIngredient(o.medication.activeIngredient)),
      ]),
    );
    const interactionCheck = await this.interactionsClient.checkInteractions(ingredients);

    if (!interactionCheck.available && !dto.manualInteractionReviewConfirmed) {
      throw new UnprocessableEntityException({
        code: 'INTERACTIONS_UNAVAILABLE_CONFIRMATION_REQUIRED',
        message:
          'Servicio externo de interacciones no disponible. Confirme revision manual (manualInteractionReviewConfirmed=true) para continuar.',
      });
    }

    const totalDoses = Math.max(1, Math.floor((rx.durationDays * 24) / rx.frequencyHours));
    const now = new Date();

    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.prescription.update({
        where: { id },
        data: {
          status: PrescriptionStatus.VALIDADA,
          validatedById: actorId,
          validatedAt: now,
          interactionsChecked: interactionCheck.available,
          manualReviewConfirmed: !interactionCheck.available && Boolean(dto.manualInteractionReviewConfirmed),
          manualReviewNotes: dto.manualReviewNotes ?? null,
        },
      });

      const dosesToCreate = Array.from({ length: totalDoses }, (_, i) => ({
        prescriptionId: rx.id,
        patientId: rx.patientId,
        status: DoseStatus.PROGRAMADA,
        doseMg: rx.doseMg,
        scheduledAt: new Date(now.getTime() + i * rx.frequencyHours * 60 * 60 * 1000),
      }));

      await tx.scheduledDose.createMany({ data: dosesToCreate });

      const doses = await tx.scheduledDose.findMany({
        where: { prescriptionId: rx.id },
        orderBy: { scheduledAt: 'asc' },
      });

      await this.auditRepo.createInTransaction(tx, {
        userId: actorId,
        patientId: rx.patientId,
        action: 'PRESCRIPTION_VALIDATE',
        entityType: 'Prescription',
        entityId: rx.id,
        result: AuditResult.EXITO,
        metadata: {
          interactionsChecked: interactionCheck.available,
          manualReviewConfirmed: updated.manualReviewConfirmed,
          generatedDoses: doses.length,
        },
      });

      return { updated, doses };
    });

    return {
      ...this.toDto(result.updated),
      doses: result.doses.map((d) => ({
        id: d.id,
        prescriptionId: d.prescriptionId,
        patientId: d.patientId,
        batchId: d.batchId,
        status: d.status,
        doseMg: Number(d.doseMg),
        scheduledAt: d.scheduledAt.toISOString(),
        dispensedAt: null,
        omittedAt: null,
        omissionReason: null,
      })),
      interactionsWarning: interactionCheck.available ? null : 'interacciones no verificadas',
    };
  }

  async reject(id: string, dto: RejectPrescriptionRequest, actorId: string) {
    const rx = await this.prisma.prescription.findUnique({ where: { id } });
    if (!rx) {
      throw new NotFoundException({ code: 'PRESCRIPTION_NOT_FOUND', message: 'Prescripcion no encontrada.' });
    }
    if (rx.status !== PrescriptionStatus.PRESCRITA) {
      throw new ConflictException({
        code: 'INVALID_PRESCRIPTION_STATE',
        message: `Solo se pueden rechazar prescripciones en estado PRESCRITA (actual: ${rx.status}).`,
      });
    }

    const updated = await this.prisma.prescription.update({
      where: { id },
      data: {
        status: PrescriptionStatus.RECHAZADA,
        validatedById: actorId,
        rejectionReason: dto.reason,
      },
    });

    await this.auditRepo.createIndependent({
      userId: actorId,
      patientId: updated.patientId,
      action: 'PRESCRIPTION_REJECT',
      entityType: 'Prescription',
      entityId: updated.id,
      result: AuditResult.EXITO,
      reason: dto.reason,
    });

    return this.toDto(updated);
  }

  async suspend(id: string, dto: SuspendPrescriptionRequest, actorId: string) {
    const rx = await this.prisma.prescription.findUnique({ where: { id } });
    if (!rx) {
      throw new NotFoundException({ code: 'PRESCRIPTION_NOT_FOUND', message: 'Prescripcion no encontrada.' });
    }
    if (rx.status !== PrescriptionStatus.VALIDADA && rx.status !== PrescriptionStatus.PRESCRITA) {
      throw new ConflictException({
        code: 'INVALID_PRESCRIPTION_STATE',
        message: `No se puede suspender una prescripcion en estado ${rx.status}.`,
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.prescription.update({
        where: { id },
        data: {
          status: PrescriptionStatus.SUSPENDIDA,
          suspensionReason: dto.reason,
          suspendedAt: new Date(),
        },
      });

      await tx.scheduledDose.updateMany({
        where: {
          prescriptionId: id,
          status: { in: [DoseStatus.PROGRAMADA, DoseStatus.DISPENSADA] },
        },
        data: { status: DoseStatus.CANCELADA },
      });

      await this.auditRepo.createInTransaction(tx, {
        userId: actorId,
        patientId: rx.patientId,
        action: 'PRESCRIPTION_SUSPEND',
        entityType: 'Prescription',
        entityId: id,
        result: AuditResult.EXITO,
        reason: dto.reason,
      });

      return next;
    });

    return this.toDto(updated);
  }

  async history(id: string) {
    const rx = await this.prisma.prescription.findUnique({
      where: { id },
      include: { scheduledDoses: { orderBy: { scheduledAt: 'asc' } } },
    });
    if (!rx) {
      throw new NotFoundException({ code: 'PRESCRIPTION_NOT_FOUND', message: 'Prescripcion no encontrada.' });
    }
    const events = await this.prisma.auditLog.findMany({
      where: {
        OR: [
          { entityType: 'Prescription', entityId: id },
          { entityId: { in: rx.scheduledDoses.map((d) => d.id) } },
        ],
      },
      orderBy: { occurredAt: 'asc' },
    });

    return {
      prescription: this.toDto(rx),
      doses: rx.scheduledDoses.map((d) => ({
        id: d.id,
        prescriptionId: d.prescriptionId,
        patientId: d.patientId,
        batchId: d.batchId,
        status: d.status,
        doseMg: Number(d.doseMg),
        scheduledAt: d.scheduledAt.toISOString(),
        dispensedAt: d.dispensedAt ? d.dispensedAt.toISOString() : null,
        omittedAt: d.omittedAt ? d.omittedAt.toISOString() : null,
        omissionReason: d.omissionReason,
      })),
      events,
    };
  }

  private toDto(r: {
    id: string;
    patientId: string;
    medicationId: string;
    prescribedById: string;
    validatedById: string | null;
    status: PrescriptionStatus;
    doseMg: unknown;
    route: string;
    frequencyHours: number;
    durationDays: number;
    interactionsChecked: boolean;
    manualReviewConfirmed: boolean;
    rejectionReason: string | null;
    suspensionReason: string | null;
    createdAt: Date;
  }) {
    return {
      id: r.id,
      patientId: r.patientId,
      medicationId: r.medicationId,
      prescribedById: r.prescribedById,
      validatedById: r.validatedById,
      status: r.status,
      doseMg: Number(r.doseMg),
      route: r.route,
      frequencyHours: r.frequencyHours,
      durationDays: r.durationDays,
      interactionsChecked: r.interactionsChecked,
      manualReviewConfirmed: r.manualReviewConfirmed,
      rejectionReason: r.rejectionReason,
      suspensionReason: r.suspensionReason,
      createdAt: r.createdAt.toISOString(),
    };
  }
}
