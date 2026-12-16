import { Injectable } from '@nestjs/common';
import { AuditResult, DoseStatus, Prisma, PrescriptionStatus } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditRepository } from '../../audit/audit.repository';

export interface CleanroomDoseContext {
  id: string;
  prescriptionId: string;
  patientId: string;
  batchId: string | null;
  status: DoseStatus;
  doseMg: Prisma.Decimal;
  prescription: {
    id: string;
    status: PrescriptionStatus;
    medication: {
      id: string;
      activeIngredient: string;
      maxDailyDoseMg: Prisma.Decimal;
    };
  };
  patient: {
    id: string;
    qrCode: string;
  };
}

@Injectable()
export class CleanroomAdministerRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditRepo: AuditRepository,
  ) {}

  async findDoseContext(doseId: string): Promise<CleanroomDoseContext | null> {
    return this.prisma.scheduledDose.findUnique({
      where: { id: doseId },
      include: {
        prescription: {
          include: {
            medication: {
              select: { id: true, activeIngredient: true, maxDailyDoseMg: true },
            },
          },
        },
        patient: { select: { id: true, qrCode: true } },
      },
    });
  }

  async persistBaseAdministration(params: {
    dose: CleanroomDoseContext;
    actorId: string;
    scannedQrCode: string;
    notes?: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      // H-15 (ACT-004): insertar AuditLog desde INC-CR-1 para satisfacer FK NOT NULL
      const auditLog = await this.auditRepo.createInTransaction(tx, {
        userId: params.actorId,
        patientId: params.dose.patientId,
        action: 'DOSE_ADMINISTER',
        entityType: 'ScheduledDose',
        entityId: params.dose.id,
        result: AuditResult.EXITO,
        metadata: { increment: 'INC-CR-1' },
      });

      const administration = await tx.doseAdministration.create({
        data: {
          scheduledDoseId: params.dose.id,
          patientId: params.dose.patientId,
          administeredById: params.actorId,
          auditLogId: auditLog.id,
          scannedQrCode: params.scannedQrCode,
          doseMg: params.dose.doseMg,
          notes: params.notes ?? null,
        },
      });

      await tx.scheduledDose.update({
        where: { id: params.dose.id },
        data: { status: DoseStatus.ADMINISTRADA, version: { increment: 1 } },
      });

      return administration;
    });
  }

  async auditBlockedAttempt(params: {
    actorId: string;
    patientId?: string | null;
    doseId: string;
    reason: string;
  }): Promise<void> {
    await this.auditRepo.createIndependent({
      userId: params.actorId,
      patientId: params.patientId ?? null,
      action: 'DOSE_ADMINISTER',
      entityType: 'ScheduledDose',
      entityId: params.doseId,
      result: AuditResult.BLOQUEADO,
      reason: params.reason,
    });
  }
}
