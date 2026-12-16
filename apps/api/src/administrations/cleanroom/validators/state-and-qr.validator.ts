import { ConflictException, UnprocessableEntityException } from '@nestjs/common';
import { DoseStatus, PrescriptionStatus } from '@prisma/client';

export interface DoseStateInput {
  prescriptionStatus: PrescriptionStatus;
  doseStatus: DoseStatus;
  batchId: string | null;
}

/**
 * INV-001 (RN-001, ESP-001, CA-01):
 * Solo puede administrarse una dosis si prescription.status === VALIDADA,
 * dose.status === DISPENSADA y dose.batchId !== null.
 */
export function assertPrescriptionValidatedAndDoseDispensed(input: DoseStateInput): void {
  if (input.doseStatus === DoseStatus.ADMINISTRADA) {
    throw new ConflictException({
      code: 'DOSE_ALREADY_ADMINISTERED',
      message: 'La dosis ya fue administrada previamente.',
    });
  }

  if (input.prescriptionStatus !== PrescriptionStatus.VALIDADA) {
    throw new ConflictException({
      code: 'RN_001_PRESCRIPTION_NOT_VALIDATED',
      message: `No se puede administrar: prescripcion en estado ${input.prescriptionStatus} (requiere VALIDADA).`,
    });
  }

  if (input.doseStatus !== DoseStatus.DISPENSADA || !input.batchId) {
    throw new ConflictException({
      code: 'RN_001_DOSE_NOT_DISPENSED',
      message: `No se puede administrar: dosis en estado ${input.doseStatus} sin dispensacion valida.`,
    });
  }
}

/**
 * INV-005 (RN-005, ESP-005, CA-05):
 * Comparacion exacta en servidor del QR escaneado contra patient.qrCode.
 * Nunca expone el qrCode esperado en el mensaje de error (CHK-CR1-05).
 */
export function assertPatientQrMatches(scannedQrCode: string, expectedPatientQrCode: string): void {
  const normalizedScanned = scannedQrCode?.trim() ?? '';
  if (!normalizedScanned || normalizedScanned !== expectedPatientQrCode) {
    throw new UnprocessableEntityException({
      code: 'RN_005_QR_MISMATCH',
      message: 'El codigo QR escaneado no corresponde al paciente de la dosis.',
    });
  }
}
