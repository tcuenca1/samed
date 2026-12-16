import { describe, expect, it } from 'vitest';
import {
  prepareAdminister, prepareBatch, prepareLogin, prepareOmit, preparePrescription, prepareReject,
} from '../lib/forms';

const UUID = '7b0f1c2e-3a4d-4e5f-8a9b-0c1d2e3f4a5b';
const rx = { patientId: UUID, medicationId: UUID, doseMg: '500', route: 'VO', frequencyHours: '8', durationDays: '5' };

describe('Validación de formularios (RF-018)', () => {
  it('TC-001 rechaza una prescripción con dosis 0', () => {
    const r = preparePrescription({ ...rx, doseMg: '0' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.doseMg).toBe('Debe ser mayor que 0');
  });

  it('TC-002 rechaza una prescripción con dosis negativa o vacía', () => {
    const neg = preparePrescription({ ...rx, doseMg: '-5' });
    const vacia = preparePrescription({ ...rx, doseMg: '' });
    expect(neg.ok).toBe(false);
    expect(vacia.ok).toBe(false);
    if (!vacia.ok) expect(vacia.errors.doseMg).toBe('Campo obligatorio');
  });

  it('TC-003 acepta una prescripción válida y convierte los números', () => {
    const r = preparePrescription(rx);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data).toMatchObject({ doseMg: 500, frequencyHours: 8, durationDays: 5 });
  });

  it('TC-004 rechaza un QR vacío al administrar', () => {
    const r = prepareAdminister({ scannedQrCode: '   ', notes: '' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.scannedQrCode).toBeTruthy();
  });

  it('TC-005 rechaza un QR demasiado corto', () => {
    expect(prepareAdminister({ scannedQrCode: 'abc', notes: '' }).ok).toBe(false);
  });

  it('TC-006 acepta un QR válido y omite las notas vacías', () => {
    const r = prepareAdminister({ scannedQrCode: 'QR-PAC-0001', notes: '' });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.notes).toBeUndefined();
  });

  it('TC-007 rechaza una prescripción sin motivo de rechazo', () => {
    expect(prepareReject({ reason: '' }).ok).toBe(false);
    expect(prepareReject({ reason: 'Dosis excede el máximo diario' }).ok).toBe(true);
  });

  it('TC-008 exige motivo de al menos 5 caracteres al omitir una dosis', () => {
    expect(prepareOmit({ reason: 'no' }).ok).toBe(false);
    expect(prepareOmit({ reason: 'Paciente en ayuno' }).ok).toBe(true);
  });

  it('TC-009 valida usuario y contraseña mínimos al ingresar', () => {
    const r = prepareLogin({ username: 'ab', password: '123' });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['password', 'username']);
    expect(prepareLogin({ username: 'enfermera1', password: 'Clave-segura-1' }).ok).toBe(true);
  });

  it('TC-010 rechaza un lote con cantidad 0 o fecha mal formada', () => {
    const base = { medicationId: UUID, lotNumber: 'L-2026-01', quantityInitial: '10', expirationDate: '2027-01-31' };
    expect(prepareBatch(base).ok).toBe(true);
    expect(prepareBatch({ ...base, quantityInitial: '0' }).ok).toBe(false);
    expect(prepareBatch({ ...base, expirationDate: '31/01/2027' }).ok).toBe(false);
  });
});
