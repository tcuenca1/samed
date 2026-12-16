import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { AlertType, AuditResult, DoseStatus, Prisma, PrescriptionStatus } from '@prisma/client';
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

export interface AtomicAdministerHooks {
  validateAllRules: (input: {
    dose: CleanroomDoseContext;
    allergies: string[];
    accumulated24h: Prisma.Decimal;
  }) => void;
}

/**
 * Repositorio transaccional Cleanroom PN-05 (INC-CR-3):
 * - CHK-CR3-01: SELECT ... FOR UPDATE antes de evaluar reglas (sin TOCTOU).
 * - ACT-004 H-01: pg_advisory_xact_lock por (patient_id, active_ingredient).
 * - CHK-CR3-02: P2002 (UNIQUE scheduled_dose_id) traducido a 409 Conflict.
 * - CHK-CR3-03 / H-18: fallo al escribir audit_logs revierte toda la transaccion y lanza 500 AUDIT_WRITE_FAILED.
 * - CHK-CR3-05: cierre automatico de prescripcion a COMPLETADA solo si remaining === 0.
 */
@Injectable()
export class CleanroomAdministerRepository {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditRepo: AuditRepository,
  ) {}

  async executeAtomicAdministration(params: {
    doseId: string;
    actorId: string;
    scannedQrCode: string;
    notes?: string;
    emergencyOverride?: boolean;
    emergencyReason?: string;
    hooks: AtomicAdministerHooks;
  }): Promise<{
    administration: {
      id: string;
      scheduledDoseId: string;
      patientId: string;
      administeredById: string;
      auditLogId: string;
      scannedQrCode: string;
      doseMg: Prisma.Decimal;
      administeredAt: Date;
      notes: string | null;
    };
    prescriptionCompleted: boolean;
  }> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        // 1. CHK-CR3-01: bloqueo pesimista FOR UPDATE antes de leer reglas
        const locked = await tx.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM scheduled_doses WHERE id = ${params.doseId}::uuid FOR UPDATE
        `;
        if (locked.length === 0) {
          throw new NotFoundException({
            code: 'DOSE_NOT_FOUND',
            message: 'Dosis programada no encontrada.',
          });
        }

        const dose = await tx.scheduledDose.findUnique({
          where: { id: params.doseId },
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
        if (!dose) {
          throw new NotFoundException({
            code: 'DOSE_NOT_FOUND',
            message: 'Dosis programada no encontrada.',
          });
        }

        // 2. ACT-004 H-01: lock por (paciente, principio activo) para concurrencia RN-003
        const normalizedIngredient = normalizeActiveIngredient(
          dose.prescription.medication.activeIngredient,
        );
        const advisoryKey = `${dose.patientId}:${normalizedIngredient}`;
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${advisoryKey}))`;

        const nowUtc = new Date();
        const allergies = (
          await tx.allergy.findMany({
            where: { patientId: dose.patientId },
            select: { activeIngredient: true },
          })
        ).map((a) => a.activeIngredient);

        const windowStart = new Date(nowUtc.getTime() - 24 * 60 * 60 * 1000);
        const recentAdmins = await tx.doseAdministration.findMany({
          where: {
            patientId: dose.patientId,
            administeredAt: { gt: windowStart, lte: nowUtc },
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

        const accumulated24h = recentAdmins.reduce((acc, row) => {
          const ing = normalizeActiveIngredient(
            row.scheduledDose.prescription.medication.activeIngredient,
          );
          return ing === normalizedIngredient ? acc.plus(row.doseMg) : acc;
        }, new Prisma.Decimal(0));

        // 3. Evaluacion determinista INV-001, INV-005, INV-002, INV-003
        params.hooks.validateAllRules({ dose, allergies, accumulated24h });

        // 4. INV-006 (H-18) + INV-007 (RF-034): escritura atomica de AuditLog y alerta retrospectiva
        const isEmergency = Boolean(params.emergencyOverride && dose.prescription.status === PrescriptionStatus.PRESCRITA);
        let auditLog;
        try {
          auditLog = await this.auditRepo.createInTransaction(tx, {
            userId: params.actorId,
            patientId: dose.patientId,
            action: isEmergency ? 'DOSE_ADMINISTER_EMERGENCY' : 'DOSE_ADMINISTER',
            entityType: 'ScheduledDose',
            entityId: dose.id,
            result: AuditResult.EXITO,
            reason: isEmergency ? (params.emergencyReason ?? null) : null,
            metadata: isEmergency
              ? { increment: 'INC-001', emergencyOverride: true, retrospectiveDeadlineMin: 30 }
              : { increment: 'INC-CR-3' },
          });
        } catch {
          throw new InternalServerErrorException({
            code: 'AUDIT_WRITE_FAILED',
            message: 'No se pudo registrar la auditoria obligatoria; operacion revertida.',
          });
        }

        if (isEmergency) {
          await tx.alert.create({
            data: {
              scheduledDoseId: dose.id,
              patientId: dose.patientId,
              type: AlertType.ATRASADA_SIN_DISPENSAR,
              notifyPharmacy: true,
              isResolved: false,
            },
          });
        }

        const administration = await tx.doseAdministration.create({
          data: {
            scheduledDoseId: dose.id,
            patientId: dose.patientId,
            administeredById: params.actorId,
            auditLogId: auditLog.id,
            scannedQrCode: params.scannedQrCode,
            doseMg: dose.doseMg,
            administeredAt: nowUtc,
            notes: params.notes ?? null,
          },
        });

        await tx.scheduledDose.update({
          where: { id: dose.id },
          data: { status: DoseStatus.ADMINISTRADA, version: { increment: 1 } },
        });

        // 5. CHK-CR3-05: cierre automatico VALIDADA -> COMPLETADA solo si remaining === 0
        const remaining = await tx.scheduledDose.count({
          where: {
            prescriptionId: dose.prescriptionId,
            status: { in: [DoseStatus.PROGRAMADA, DoseStatus.DISPENSADA] },
          },
        });

        let prescriptionCompleted = false;
        if (remaining === 0) {
          await tx.prescription.updateMany({
            where: { id: dose.prescriptionId, status: PrescriptionStatus.VALIDADA },
            data: { status: PrescriptionStatus.COMPLETADA },
          });
          prescriptionCompleted = true;
        }

        return { administration, prescriptionCompleted };
      });
    } catch (err: unknown) {
      // CHK-CR3-02: traducir colision fisica UNIQUE(scheduled_dose_id) (P2002) a 409 Conflict
      const prismaErr = err as { code?: string };
      if (prismaErr?.code === 'P2002') {
        throw new ConflictException({
          code: 'DOSE_ALREADY_ADMINISTERED',
          message: 'La dosis ya fue administrada (colision concurrente controlada).',
        });
      }
      throw err;
    }
  }

  async auditBlockedAttempt(params: {
    actorId: string;
    patientId?: string | null;
    doseId: string;
    reason: string;
  }): Promise<void> {
    try {
      await this.auditRepo.createIndependent({
        userId: params.actorId,
        patientId: params.patientId ?? null,
        action: 'DOSE_ADMINISTER',
        entityType: 'ScheduledDose',
        entityId: params.doseId,
        result: AuditResult.BLOQUEADO,
        reason: params.reason,
      });
    } catch {
      // Si la auditoria independiente falla en un rechazo, no enmascarar la excepcion de negocio original.
    }
  }
}
