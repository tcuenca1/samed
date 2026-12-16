import { Injectable, NotFoundException } from '@nestjs/common';
import { AdministerDoseRequest } from '@samed/shared';
import { CleanroomAdministerRepository } from './cleanroom-administer.repository';
import {
  assertPatientQrMatches,
  assertPrescriptionValidatedAndDoseDispensed,
} from './validators/state-and-qr.validator';

/**
 * Nucleo Cleanroom PN-05 (INC-CR-1):
 * Precondiciones verificadas: RBAC ENFERMERIA (en controller), INV-001 (RN-001), INV-005 (RN-005).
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

    const saved = await this.repo.persistBaseAdministration({
      dose,
      actorId,
      scannedQrCode: dto.scannedQrCode.trim(),
      notes: dto.notes,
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
  }
}
