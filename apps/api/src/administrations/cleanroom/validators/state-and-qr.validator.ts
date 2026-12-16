import { ConflictException, UnprocessableEntityException } from '@nestjs/common';
import { DoseStatus, PrescriptionStatus } from '@prisma/client';

export interface DoseStateInput {
  prescriptionStatus: PrescriptionStatus;
  doseStatus: DoseStatus;
  batchId: string | null;
  emergencyOverride?: boolean;
  emergencyReason?: string;
}

/**
 * INV-001v2 (RN-001 + RF-034 / INC-001 / ESP-001v2):
 * Disyuncion controlada:
 *  - Rama estandar (STD): prescription.status === VALIDADA && dose.status === DISPENSADA && batchId !== null
 *  - Rama emergencia acotada (EMER): emergencyOverride === true && emergencyReason >= 10 chars
 *    && prescription.status === PRESCRITA && dose.status !== ADMINISTRADA/OMITIDA/CANCELADA
 *  - Bloquea siempre BORRADOR, RECHAZADA, SUSPENDIDA, CANCELADA, COMPLETADA y ADMINISTRADA.
 */
export function assertPrescriptionValidatedAndDoseDispensed(input: DoseStateInput): void {
  if (input.doseStatus === DoseStatus.ADMINISTRADA) {
    throw new ConflictException({
      code: 'DOSE_ALREADY_ADMINISTERED',
      message: 'La dosis ya fue administrada previamente.',
    });
  }

  if (input.emergencyOverride) {
    const reason = input.emergencyReason?.trim() ?? '';
    if (reason.length < 10) {
      throw new UnprocessableEntityException({
        code: 'RF_034_EMERGENCY_REASON_REQUIRED',
        message: 'La administracion de emergencia exige un motivo clinico de al menos 10 caracteres.',
      });
    }
    if (input.prescriptionStatus === PrescriptionStatus.PRESCRITA) {
      if (input.doseStatus === DoseStatus.OMITIDA || input.doseStatus === DoseStatus.CANCELADA) {
        throw new ConflictException({
          code: 'RN_001_DOSE_NOT_DISPENSED',
          message: `No se puede administrar en emergencia: dosis en estado ${input.doseStatus}.`,
        });
      }
      return;
    }
    if (
      input.prescriptionStatus === PrescriptionStatus.VALIDADA &&
      input.doseStatus === DoseStatus.DISPENSADA &&
      input.batchId
    ) {
      return;
    }
    throw new ConflictException({
      code: 'RN_001_PRESCRIPTION_NOT_VALIDATED',
      message: `No se permite administracion de emergencia para prescripcion en estado ${input.prescriptionStatus}.`,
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
