import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditResult, DoseStatus, PrescriptionStatus } from '@prisma/client';
import { OmitDoseRequest } from '@samed/shared';
import { PrismaService } from '../prisma/prisma.service';
import { AuditRepository } from '../audit/audit.repository';

/**
 * Operaciones auxiliares de dosis fuera del nucleo Cleanroom (ACT-004 H-16):
 * GET /doses/pending (RF-024) y POST /doses/:doseId/omit (RF-015).
 */
@Injectable()
export class DosesAuxService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditRepo: AuditRepository,
  ) {}

  async listPending(patientId?: string, status?: DoseStatus) {
    const allowedStatuses = status ? [status] : [DoseStatus.PROGRAMADA, DoseStatus.DISPENSADA];
    const doses = await this.prisma.scheduledDose.findMany({
      where: {
        status: { in: allowedStatuses },
        ...(patientId ? { patientId } : {}),
      },
      include: {
        patient: { select: { id: true, fullName: true, ward: true, bed: true } },
        prescription: {
          include: {
            medication: { select: { id: true, name: true, activeIngredient: true } },
          },
        },
      },
      orderBy: { scheduledAt: 'asc' },
    });

    return doses.map((d) => ({
      id: d.id,
      prescriptionId: d.prescriptionId,
      patientId: d.patientId,
      patientName: d.patient.fullName,
      ward: d.patient.ward,
      bed: d.patient.bed,
      medicationName: d.prescription.medication.name,
      activeIngredient: d.prescription.medication.activeIngredient,
      batchId: d.batchId,
      status: d.status,
      doseMg: Number(d.doseMg),
      scheduledAt: d.scheduledAt.toISOString(),
      dispensedAt: d.dispensedAt ? d.dispensedAt.toISOString() : null,
      omittedAt: d.omittedAt ? d.omittedAt.toISOString() : null,
      omissionReason: d.omissionReason,
    }));
  }

  async omitDose(doseId: string, dto: OmitDoseRequest, actorId: string) {
    const dose = await this.prisma.scheduledDose.findUnique({ where: { id: doseId } });
    if (!dose) {
      throw new NotFoundException({ code: 'DOSE_NOT_FOUND', message: 'Dosis no encontrada.' });
    }
    if (dose.status !== DoseStatus.PROGRAMADA && dose.status !== DoseStatus.DISPENSADA) {
      throw new ConflictException({
        code: 'INVALID_DOSE_STATE',
        message: `No se puede omitir una dosis en estado ${dose.status}.`,
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.scheduledDose.update({
        where: { id: doseId },
        data: {
          status: DoseStatus.OMITIDA,
          omittedById: actorId,
          omittedAt: new Date(),
          omissionReason: dto.reason,
          version: { increment: 1 },
        },
      });

      const remaining = await tx.scheduledDose.count({
        where: {
          prescriptionId: dose.prescriptionId,
          status: { in: [DoseStatus.PROGRAMADA, DoseStatus.DISPENSADA] },
        },
      });
      if (remaining === 0) {
        await tx.prescription.updateMany({
          where: { id: dose.prescriptionId, status: PrescriptionStatus.VALIDADA },
          data: { status: PrescriptionStatus.COMPLETADA },
        });
      }

      await this.auditRepo.createInTransaction(tx, {
        userId: actorId,
        patientId: dose.patientId,
        action: 'DOSE_OMIT',
        entityType: 'ScheduledDose',
        entityId: doseId,
        result: AuditResult.EXITO,
        reason: dto.reason,
      });

      return next;
    });

    return {
      id: updated.id,
      prescriptionId: updated.prescriptionId,
      patientId: updated.patientId,
      batchId: updated.batchId,
      status: updated.status,
      doseMg: Number(updated.doseMg),
      scheduledAt: updated.scheduledAt.toISOString(),
      dispensedAt: updated.dispensedAt ? updated.dispensedAt.toISOString() : null,
      omittedAt: updated.omittedAt ? updated.omittedAt.toISOString() : null,
      omissionReason: updated.omissionReason,
    };
  }
}
