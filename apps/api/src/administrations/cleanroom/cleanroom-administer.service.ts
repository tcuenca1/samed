import { Injectable, NotFoundException } from '@nestjs/common';
import { AdministerDoseRequest } from '@samed/shared';
import { CleanroomAdministerRepository } from './cleanroom-administer.repository';
import {
  assertPatientQrMatches,
  assertPrescriptionValidatedAndDoseDispensed,
} from './validators/state-and-qr.validator';
import { assertNoActiveAllergy } from './validators/allergy.validator';
import { assertDailyDoseWithinLimit } from './validators/daily-dose-limit.validator';

/**
 * Nucleo Cleanroom PN-05 (INC-CR-2):
 * Verifica INV-001, INV-005, INV-002 (alergias en vivo) e INV-003 (ventana 24 h con Decimal y advisory lock).
 */
@Injectable()
export class CleanroomAdministerService {
  constructor(private readonly repo: CleanroomAdministerRepository) {}

  async administerDose(doseId: string, dto: AdministerDoseRequest, actorId: string) {
    const dose = await this.repo.findDoseContext(doseId);
    if (!dose) {
      throw new NotFoundException({
        code: 'DOSE_NOT_FOUND',
        message: 'Dosis programada no encontrada.',
      });
    }

    try {
      assertPrescriptionValidatedAndDoseDispensed({
        prescriptionStatus: dose.prescription.status,
        doseStatus: dose.status,
        batchId: dose.batchId,
      });

      assertPatientQrMatches(dto.scannedQrCode, dose.patient.qrCode);

      const saved = await this.repo.persistValidatedAdministration({
        dose,
        actorId,
        scannedQrCode: dto.scannedQrCode.trim(),
        notes: dto.notes,
        validateClinicalInTx: (_tx, allergies, accumulated24h) => {
          assertNoActiveAllergy(allergies, dose.prescription.medication.activeIngredient);
          assertDailyDoseWithinLimit(
            accumulated24h,
            dose.doseMg,
            dose.prescription.medication.maxDailyDoseMg,
          );
        },
      });

      return {
        id: saved.id,
        scheduledDoseId: saved.scheduledDoseId,
        patientId: saved.patientId,
        administeredById: saved.administeredById,
        auditLogId: saved.auditLogId,
        scannedQrCode: saved.scannedQrCode,
        doseMg: Number(saved.doseMg),
        administeredAt: saved.administeredAt.toISOString(),
        notes: saved.notes,
      };
    } catch (err) {
      const reason = err instanceof Error ? err.message : 'Regla Cleanroom incumplida';
      await this.repo.auditBlockedAttempt({
        actorId,
        patientId: dose.patientId,
        doseId: dose.id,
        reason,
      });
      throw err;
    }
  }
}
