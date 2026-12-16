import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { AdministerDoseRequest } from '@samed/shared';
import { CleanroomAdministerRepository } from './cleanroom-administer.repository';
import {
  assertPatientQrMatches,
  assertPrescriptionValidatedAndDoseDispensed,
} from './validators/state-and-qr.validator';
import { assertNoActiveAllergy } from './validators/allergy.validator';
import { assertDailyDoseWithinLimit } from './validators/daily-dose-limit.validator';

/**
 * Nucleo Cleanroom PN-05 completo (INC-CR-3):
 * INV-004 (FOR UPDATE + UNIQUE) -> INV-001 -> INV-005 -> INV-002 -> INV-003 -> INV-006 (atomico) -> cierre COMPLETADA.
 */
@Injectable()
export class CleanroomAdministerService {
  constructor(private readonly repo: CleanroomAdministerRepository) {}

  async administerDose(doseId: string, dto: AdministerDoseRequest, actorId: string) {
    let observedPatientId: string | null = null;

    try {
      const { administration } = await this.repo.executeAtomicAdministration({
        doseId,
        actorId,
        scannedQrCode: dto.scannedQrCode.trim(),
        notes: dto.notes,
        emergencyOverride: dto.emergencyOverride,
        emergencyReason: dto.emergencyReason,
        hooks: {
          validateAllRules: ({ dose, allergies, accumulated24h }) => {
            observedPatientId = dose.patientId;

            assertPrescriptionValidatedAndDoseDispensed({
              prescriptionStatus: dose.prescription.status,
              doseStatus: dose.status,
              batchId: dose.batchId,
              emergencyOverride: dto.emergencyOverride,
              emergencyReason: dto.emergencyReason,
            });

            assertPatientQrMatches(dto.scannedQrCode, dose.patient.qrCode);

            assertNoActiveAllergy(allergies, dose.prescription.medication.activeIngredient);

            assertDailyDoseWithinLimit(
              accumulated24h,
              dose.doseMg,
              dose.prescription.medication.maxDailyDoseMg,
            );
          },
        },
      });

      return {
        id: administration.id,
        scheduledDoseId: administration.scheduledDoseId,
        patientId: administration.patientId,
        administeredById: administration.administeredById,
        auditLogId: administration.auditLogId,
        scannedQrCode: administration.scannedQrCode,
        doseMg: Number(administration.doseMg),
        administeredAt: administration.administeredAt.toISOString(),
        notes: administration.notes,
      };
    } catch (err) {
      // No intentar auditar bloqueo cuando el fallo fue precisamente AUDIT_WRITE_FAILED (500)
      if (!(err instanceof InternalServerErrorException)) {
        const reason = err instanceof Error ? err.message : 'Regla Cleanroom incumplida';
        await this.repo.auditBlockedAttempt({
          actorId,
          patientId: observedPatientId,
          doseId,
          reason,
        });
      }
      throw err;
    }
  }
}
