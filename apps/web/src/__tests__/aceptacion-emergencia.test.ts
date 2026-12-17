import { describe, expect, it, vi } from 'vitest';
import { submitAdminister } from '../lib/administer';
import { ApiError } from '../lib/api';
import { prepareAdminister } from '../lib/forms';
import type { DoseAdministration } from '../lib/types';

const QR = 'SAMED-PAT-0001';
const MOTIVO = 'Paro cardiorrespiratorio en cama 4';
const adm = (): DoseAdministration => ({
  id: 'a1', scheduledDoseId: 'dose-1', patientId: 'p1', administeredById: 'u1', auditLogId: 'l1',
  scannedQrCode: QR, doseMg: 500, administeredAt: '2026-12-16T10:00:00Z',
});

describe('Emergencia acotada RF-034 en el formulario (E-1..E-6)', () => {
  it('TC-021 E-3: con emergencia y motivo de menos de 10 caracteres se bloquea y no llama a la API', async () => {
    const call = vi.fn();
    const r = await submitAdminister('dose-1', { scannedQrCode: QR, notes: '', emergency: true, emergencyReason: 'paro' }, call);
    expect(r.kind).toBe('invalid');
    if (r.kind === 'invalid') expect(r.errors.emergencyReason).toContain('minimo 10');
    expect(call).not.toHaveBeenCalled();
  });

  it('TC-022 E-3: motivo vacío o solo espacios se bloquea', () => {
    for (const reason of ['', '          ']) {
      const r = prepareAdminister({ scannedQrCode: QR, notes: '', emergency: true, emergencyReason: reason });
      expect(r.ok).toBe(false);
      if (!r.ok) expect(r.errors.emergencyReason).toBeTruthy();
    }
  });

  it('TC-023 E-3: el límite son 10 caracteres sin contar espacios de los extremos', () => {
    const nueve = prepareAdminister({ scannedQrCode: QR, notes: '', emergency: true, emergencyReason: '  123456789  ' });
    const diez = prepareAdminister({ scannedQrCode: QR, notes: '', emergency: true, emergencyReason: '  1234567890  ' });
    expect(nueve.ok).toBe(false);
    expect(diez.ok).toBe(true);
    if (diez.ok) expect(diez.data.emergencyReason).toBe('1234567890');
  });

  it('TC-024 E-1: con emergencia válida envía emergencyOverride=true y emergencyReason a la API', async () => {
    const call = vi.fn().mockResolvedValue(adm());
    const r = await submitAdminister('dose-1', { scannedQrCode: QR, notes: '', emergency: true, emergencyReason: `  ${MOTIVO}  ` }, call);
    expect(r.kind).toBe('ok');
    expect(call).toHaveBeenCalledOnce();
    expect(call).toHaveBeenCalledWith('dose-1', { scannedQrCode: QR, emergencyOverride: true, emergencyReason: MOTIVO });
  });

  it('TC-025 E-2: sin emergencia no se envían emergencyOverride ni emergencyReason (rige RN-001)', async () => {
    const call = vi.fn().mockResolvedValue(adm());
    await submitAdminister('dose-1', { scannedQrCode: QR, notes: '', emergency: false, emergencyReason: MOTIVO }, call);
    expect(call).toHaveBeenCalledWith('dose-1', { scannedQrCode: QR });
  });

  it('TC-026 E-6 / CA-05: con emergencia, un QR vacío o inválido igualmente se bloquea', async () => {
    const call = vi.fn();
    for (const qr of ['', '   ', 'abc']) {
      const r = await submitAdminister('dose-1', { scannedQrCode: qr, notes: '', emergency: true, emergencyReason: MOTIVO }, call);
      expect(r.kind).toBe('invalid');
      if (r.kind === 'invalid') expect(r.errors.scannedQrCode).toBeTruthy();
    }
    expect(call).not.toHaveBeenCalled();
  });
});

describe('Criterios de aceptación CA-00..CA-06 en el cliente Web', () => {
  it('TC-027 CA-00: el caso feliz envía QR y notas y devuelve la administración', async () => {
    const call = vi.fn().mockResolvedValue(adm());
    const r = await submitAdminister('dose-1', { scannedQrCode: QR, notes: ' sin novedad ' }, call);
    expect(call).toHaveBeenCalledWith('dose-1', { scannedQrCode: QR, notes: 'sin novedad' });
    expect(r.kind).toBe('ok');
    if (r.kind === 'ok') expect(r.result.scheduledDoseId).toBe('dose-1');
  });

  it.each([
    ['CA-01 estado no validado', 422, 'PRESCRIPTION_NOT_VALIDATED', 'La prescripción está en estado SUSPENDIDA.'],
    ['CA-02 alergia', 422, 'ALLERGY_BLOCK', 'El paciente tiene alergia registrada a paracetamol.'],
    ['CA-03 dosis máxima diaria', 422, 'MAX_DAILY_DOSE_EXCEEDED', 'Acumulado 1500 mg; máximo 1000 mg.'],
    ['CA-04 dosis ya administrada', 409, 'DOSE_ALREADY_ADMINISTERED', 'Dosis ya administrada.'],
    ['CA-05 QR de otro paciente', 422, 'QR_MISMATCH', 'El QR no corresponde al paciente.'],
  ])('TC-028 %s: muestra el mensaje del servidor y no da la administración por hecha', async (_n, status, code, msg) => {
    const call = vi.fn().mockRejectedValue(new ApiError(status, code, msg));
    const r = await submitAdminister('dose-1', { scannedQrCode: QR, notes: '' }, call);
    expect(r).toEqual({ kind: 'error', message: msg });
  });

  it('TC-029 CA-06: si la auditoría no se escribe (500) informa el error con su identificador', async () => {
    const call = vi.fn().mockRejectedValue(new ApiError(500, 'AUDITORIA_NO_ESCRITA', 'detalle interno', 'ERR-77'));
    const r = await submitAdminister('dose-1', { scannedQrCode: QR, notes: '' }, call);
    expect(r.kind).toBe('error');
    if (r.kind === 'error') {
      expect(r.message).toBe('Error del servidor. Identificador: ERR-77.');
      expect(r.message).not.toContain('detalle interno');
    }
  });

  it('TC-030 E-4/E-5/E-8: los rechazos del servidor a una emergencia (estado, kit, 403) se muestran sin ocultarlos', async () => {
    const casos: [number, string][] = [
      [422, 'Prescripción Rechazada: no admite emergencia.'],
      [422, 'El medicamento no pertenece al kit de emergencia.'],
      [403, 'No tiene permiso para esta operación.'],
    ];
    for (const [status, msg] of casos) {
      const call = vi.fn().mockRejectedValue(new ApiError(status, 'X', msg));
      const r = await submitAdminister('dose-1', { scannedQrCode: QR, notes: '', emergency: true, emergencyReason: MOTIVO }, call);
      expect(call).toHaveBeenCalledOnce();
      expect(r).toEqual({ kind: 'error', message: msg });
    }
  });
});
