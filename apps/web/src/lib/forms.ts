import type { ZodIssue, ZodTypeAny, z } from 'zod';
import {
  AdministerDoseRequestSchema, CreateAllergyRequestSchema, CreateBatchRequestSchema, CreateMedicationRequestSchema,
  CreatePatientRequestSchema, CreatePrescriptionRequestSchema, CreateUserRequestSchema, LoginRequestSchema,
  OmitDoseRequestSchema, RejectPrescriptionRequestSchema, SuspendPrescriptionRequestSchema,
} from '@samed/shared';

/** Validación de formularios en la interfaz con los mismos esquemas Zod que usa la API (RF-018). */
export type Errors = Record<string, string>;
export type Prepared<T> = { ok: true; data: T } | { ok: false; errors: Errors };

const num = (s: string): number | undefined => (s.trim() === '' ? undefined : Number(s));
const opt = (s?: string): string | undefined => { const t = (s ?? '').trim(); return t === '' ? undefined : t; };

function message(i: ZodIssue): string {
  switch (i.code) {
    case 'invalid_type':
      return i.received === 'undefined' || i.received === 'null' ? 'Campo obligatorio' : i.received === 'nan' ? 'Debe ser un número' : 'Valor no válido';
    case 'too_small':
      if (i.type === 'string') return i.minimum === 1 ? 'Campo obligatorio' : `Mínimo ${i.minimum} caracteres`;
      return i.inclusive ? `Debe ser al menos ${i.minimum}` : `Debe ser mayor que ${i.minimum}`;
    case 'too_big':
      return i.type === 'string' ? `Máximo ${i.maximum} caracteres` : `Debe ser como máximo ${i.maximum}`;
    case 'invalid_string':
      return i.validation === 'uuid' ? 'Seleccione una opción' : i.message;
    default:
      return i.message;
  }
}

function run<S extends ZodTypeAny>(schema: S, input: unknown): Prepared<z.output<S>> {
  const r = schema.safeParse(input);
  if (r.success) return { ok: true, data: r.data };
  const errors: Errors = {};
  for (const issue of r.error.issues) {
    const key = issue.path.join('.') || '_';
    if (!errors[key]) errors[key] = message(issue);
  }
  return { ok: false, errors };
}

export const prepareLogin = (r: { username: string; password: string }) => run(LoginRequestSchema, r);
/**
 * Administración con QR (RF-014). Con `emergency = true` aplica el flujo acotado de RF-034: envía
 * `emergencyOverride: true` y `emergencyReason` (mínimo 10 caracteres). Sin emergencia no se envían
 * esos campos, así que el servidor aplica RN-001 sin cambios (caso E-2).
 */
export const prepareAdminister = (r: { scannedQrCode: string; notes: string; emergency?: boolean; emergencyReason?: string }) =>
  run(AdministerDoseRequestSchema, {
    scannedQrCode: r.scannedQrCode,
    notes: opt(r.notes),
    ...(r.emergency ? { emergencyOverride: true, emergencyReason: opt(r.emergencyReason) } : {}),
  });
export const prepareOmit = (r: { reason: string }) => run(OmitDoseRequestSchema, r);
export const prepareReject = (r: { reason: string }) => run(RejectPrescriptionRequestSchema, r);
export const prepareSuspend = (r: { reason: string }) => run(SuspendPrescriptionRequestSchema, r);
export const prepareUser = (r: { username: string; password: string; fullName: string; role: string }) => run(CreateUserRequestSchema, r);
export const preparePatient = (r: { documentNumber: string; fullName: string; birthDate: string; ward: string; bed: string }) =>
  run(CreatePatientRequestSchema, { ...r, ward: opt(r.ward), bed: opt(r.bed) });
export const prepareAllergy = (r: { activeIngredient: string; severity: string; notes: string }) =>
  run(CreateAllergyRequestSchema, { activeIngredient: r.activeIngredient, severity: opt(r.severity), notes: opt(r.notes) });
export const prepareMedication = (r: { code: string; name: string; activeIngredient: string; maxDailyDoseMg: string; unit: string }) =>
  run(CreateMedicationRequestSchema, { ...r, maxDailyDoseMg: num(r.maxDailyDoseMg), unit: opt(r.unit) });
export const preparePrescription = (r: { patientId: string; medicationId: string; doseMg: string; route: string; frequencyHours: string; durationDays: string }) =>
  run(CreatePrescriptionRequestSchema, { ...r, doseMg: num(r.doseMg), frequencyHours: num(r.frequencyHours), durationDays: num(r.durationDays) });
export const prepareBatch = (r: { medicationId: string; lotNumber: string; quantityInitial: string; expirationDate: string }) =>
  run(CreateBatchRequestSchema, { ...r, quantityInitial: num(r.quantityInitial) });
