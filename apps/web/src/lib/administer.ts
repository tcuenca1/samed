import type { AdministerDoseRequest } from '@samed/shared';
import { api } from './api';
import { describeError } from './errors';
import { prepareAdminister, type Errors } from './forms';
import type { DoseAdministration } from './types';

export type AdministerOutcome =
  | { kind: 'invalid'; errors: Errors }
  | { kind: 'ok'; result: DoseAdministration }
  | { kind: 'error'; message: string };

/**
 * Registra una administración (PN-05). Valida en la interfaz (RF-018) antes de llamar a la API:
 * sin QR válido no se envía nada. El servidor repite todas las verificaciones (RN-001 a RN-006).
 */
export async function submitAdminister(
  doseId: string,
  raw: { scannedQrCode: string; notes: string; emergency?: boolean; emergencyReason?: string },
  call: (id: string, b: AdministerDoseRequest) => Promise<DoseAdministration> = api.administerDose,
): Promise<AdministerOutcome> {
  const p = prepareAdminister(raw);
  if (!p.ok) return { kind: 'invalid', errors: p.errors };
  try {
    return { kind: 'ok', result: await call(doseId, p.data) };
  } catch (e) {
    return { kind: 'error', message: describeError(e) };
  }
}
