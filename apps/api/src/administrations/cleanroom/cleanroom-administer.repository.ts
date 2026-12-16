import { Injectable } from '@nestjs/common';
import { AuditResult, DoseStatus, Prisma, PrescriptionStatus } from '@prisma/client';
import { normalizeActiveIngredient } from '@samed/shared';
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

  async findPatientAllergies(patientId: string, tx?: Prisma.TransactionClient): Promise<string[]> {
    const client = tx ?? this.prisma;
    const rows = await client.allergy.findMany({
      where: { patientId },
      select: { activeIngredient: true },
    });
    return rows.map((r) => r.activeIngredient);
  }

  /**
   * Suma dosis administradas del mismo paciente y principio activo en ventana movil
   * estricta (T_now - 24h, T_now] abarcando todas las prescripciones (CHK-CR2-03, CHK-CR2-05).
   */
  async sumAdministeredDoseLast24h(
    patientId: string,
    activeIngredient: string,
    referenceNowUtc: Date,
    tx?: Prisma.TransactionClient,
  ): Promise<Prisma.Decimal> {
    const client = tx ?? this.prisma;
    const target = normalizeActiveIngredient(activeIngredient);
    const windowStart = new Date(referenceNowUtc.getTime() - 24 * 60 * 60 * 1000);

    const rows = await client.doseAdministration.findMany({
      where: {
        patientId,
        administeredAt: {
          gt: windowStart,
          lte: referenceNowUtc,
        },
      },
      include: {
        scheduledDose: {
          include: {
            prescription: {
              include: {
                medication: { select: { activeIngredient: true } },
              },
            },
          },
        },
      },
    });

    return rows.reduce((acc, row) => {
      const ing = normalizeActiveIngredient(
        row.scheduledDose.prescription.medication.activeIngredient,
      );
      return ing === target ? acc.plus(row.doseMg) : acc;
    }, new Prisma.Decimal(0));
  }

  async persistValidatedAdministration(params: {
    dose: CleanroomDoseContext;
    actorId: string;
    scannedQrCode: string;
    notes?: string;
    validateClinicalInTx: (
      tx: Prisma.TransactionClient,
      allergies: string[],
      accumulated24h: Prisma.Decimal,
    ) => void;
  }) {
    const normalizedIngredient = normalizeActiveIngredient(
      params.dose.prescription.medication.activeIngredient,
    );
    const advisoryKey = `${params.dose.patientId}:${normalizedIngredient}`;

    return this.prisma.$transaction(async (tx) => {
      // ACT-004 H-01: serializar administraciones concurrentes por (paciente, principio activo)
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${advisoryKey}))`;

      const nowUtc = new Date();
      const allergies = await this.findPatientAllergies(params.dose.patientId, tx);
      const accumulated24h = await this.sumAdministeredDoseLast24h(
        params.dose.patientId,
        normalizedIngredient,
        nowUtc,
        tx,
      );

      params.validateClinicalInTx(tx, allergies, accumulated24h);

      const auditLog = await this.auditRepo.createInTransaction(tx, {
        userId: params.actorId,
        patientId: params.dose.patientId,
        action: 'DOSE_ADMINISTER',
        entityType: 'ScheduledDose',
        entityId: params.dose.id,
        result: AuditResult.EXITO,
        metadata: { increment: 'INC-CR-2' },
      });

      const administration = await tx.doseAdministration.create({
        data: {
          scheduledDoseId: params.dose.id,
          patientId: params.dose.patientId,
          administeredById: params.actorId,
          auditLogId: auditLog.id,
          scannedQrCode: params.scannedQrCode,
          doseMg: params.dose.doseMg,
          administeredAt: nowUtc,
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
