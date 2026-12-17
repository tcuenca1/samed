import type {
  AdministerDoseRequest, CreateAllergyRequest, CreateBatchRequest, CreateMedicationRequest, CreatePatientRequest,
  CreatePrescriptionRequest, CreateUserRequest, LoginRequest, OmitDoseRequest, ValidatePrescriptionRequest,
} from '@samed/shared';
import type {
  Alert, Allergy, AuditPage, DashboardReport, DoseAdministration, Medication, MedicationBatch, MfaEnrollResponse,
  MfaStatusResponse, MfaVerifyResponse, Patient, PatientDetail, Prescription, PrescriptionDetail,
  PrescriptionHistory, ScheduledDose, User, LoginResponse,
} from './types';

/** Error devuelto por la API (ErrorResponse del contrato) o fallo de red (status 0). */
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public errorId?: string) {
    super(message);
    this.name = 'ApiError';
  }
}

const BASE = (import.meta.env?.VITE_API_URL ?? 'http://localhost:3000').replace(/\/$/, '');

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;
let onMfaRequired: (() => Promise<boolean>) | null = null;

export function setToken(value: string | null): void { token = value; }
/** Se invoca cuando una petición autenticada recibe 401 (sesión expirada o revocada, RF-036). */
export function setUnauthorizedHandler(fn: (() => void) | null): void { onUnauthorized = fn; }
/** Se invoca cuando una operación crítica responde 403 MFA_REQUIRED (RFC-001). */
export function setMfaRequiredHandler(fn: (() => Promise<boolean>) | null): void { onMfaRequired = fn; }

type Query = Record<string, string | number | boolean | undefined>;

export async function request<T>(
  method: string,
  path: string,
  opts: { body?: unknown; query?: Query; _mfaRetried?: boolean } = {},
): Promise<T> {
  const url = new URL(BASE + path, typeof window === 'undefined' ? 'http://localhost' : window.location.href);
  for (const [k, v] of Object.entries(opts.query ?? {})) {
    if (v !== undefined && v !== '') url.searchParams.set(k, String(v));
  }
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  let res: Response;
  try {
    res = await fetch(url.toString(), { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'No se pudo conectar con el servidor.');
  }
  if (res.status === 204) return undefined as T;

  let data: unknown = null;
  try { data = await res.json(); } catch { /* cuerpo vacío o no JSON */ }
  if (!res.ok) {
    const e = (data ?? {}) as { code?: string; message?: string; errorId?: string };
    if (res.status === 401 && token && path !== '/auth/login' && !path.startsWith('/auth/mfa/')) {
      onUnauthorized?.();
    }
    if (
      res.status === 403 &&
      e.code === 'MFA_REQUIRED' &&
      !opts._mfaRetried &&
      !path.startsWith('/auth/mfa/') &&
      onMfaRequired
    ) {
      const verified = await onMfaRequired();
      if (verified) {
        return request<T>(method, path, { ...opts, _mfaRetried: true });
      }
    }
    throw new ApiError(res.status, e.code ?? `HTTP_${res.status}`, e.message ?? res.statusText, e.errorId);
  }
  return data as T;
}

const get = <T>(path: string, query?: Query) => request<T>('GET', path, { query });
const post = <T>(path: string, body?: unknown) => request<T>('POST', path, { body });

// Un método por operación de packages/shared/openapi.yaml.
export const api = {
  login: (b: LoginRequest) => post<LoginResponse>('/auth/login', b),
  logout: () => post<void>('/auth/logout'),
  me: () => get<User>('/auth/me'),
  mfaStatus: () => get<MfaStatusResponse>('/auth/mfa/status'),
  mfaEnroll: () => post<MfaEnrollResponse>('/auth/mfa/enroll'),
  mfaConfirm: (code: string) => post<{ mfaEnabled: boolean; mfaVerifiedUntil: string }>('/auth/mfa/confirm', { code }),
  mfaVerify: (code: string) => post<MfaVerifyResponse>('/auth/mfa/verify', { code }),
  listUsers: (q: { role?: string; isActive?: boolean } = {}) => get<User[]>('/users', q),
  createUser: (b: CreateUserRequest) => post<User>('/users', b),
  setUserStatus: (id: string, isActive: boolean) => request<User>('PATCH', `/users/${id}/status`, { body: { isActive } }),
  listPatients: (q?: string) => get<Patient[]>('/patients', { q }),
  createPatient: (b: CreatePatientRequest) => post<Patient>('/patients', b),
  getPatient: (id: string) => get<PatientDetail>(`/patients/${id}`),
  listAllergies: (id: string) => get<Allergy[]>(`/patients/${id}/allergies`),
  createAllergy: (id: string, b: CreateAllergyRequest) => post<Allergy>(`/patients/${id}/allergies`, b),
  listMedications: (q?: string) => get<Medication[]>('/medications', { q }),
  // POST /medications existe en la API y en @samed/shared, pero aún no está en openapi.yaml.
  createMedication: (b: CreateMedicationRequest) => post<Medication>('/medications', b),
  listPrescriptions: (q: { patientId?: string; status?: string } = {}) => get<Prescription[]>('/prescriptions', q),
  createPrescription: (b: CreatePrescriptionRequest) => post<Prescription>('/prescriptions', b),
  getPrescription: (id: string) => get<PrescriptionDetail>(`/prescriptions/${id}`),
  emitPrescription: (id: string) => post<Prescription>(`/prescriptions/${id}/emit`),
  validatePrescription: (id: string, b: ValidatePrescriptionRequest) => post<PrescriptionDetail>(`/prescriptions/${id}/validate`, b),
  rejectPrescription: (id: string, reason: string) => post<Prescription>(`/prescriptions/${id}/reject`, { reason }),
  suspendPrescription: (id: string, reason: string) => post<PrescriptionDetail>(`/prescriptions/${id}/suspend`, { reason }),
  prescriptionHistory: (id: string) => get<PrescriptionHistory>(`/prescriptions/${id}/history`),
  listBatches: (q: { medicationId?: string; onlyAvailable?: boolean } = {}) => get<MedicationBatch[]>('/pharmacy/batches', q),
  createBatch: (b: CreateBatchRequest) => post<MedicationBatch>('/pharmacy/batches', b),
  dispenseDose: (doseId: string, batchId: string) => post<ScheduledDose>(`/pharmacy/doses/${doseId}/dispense`, { batchId }),
  pendingDoses: (q: { patientId?: string; from?: string; to?: string } = {}) => get<ScheduledDose[]>('/doses/pending', q),
  administerDose: (doseId: string, b: AdministerDoseRequest) => post<DoseAdministration>(`/doses/${doseId}/administer`, b),
  omitDose: (doseId: string, b: OmitDoseRequest) => post<ScheduledDose>(`/doses/${doseId}/omit`, b),
  alerts: (type?: string) => get<Alert[]>('/alerts', { type }),
  audit: (q: { userId?: string; patientId?: string; from?: string; to?: string; action?: string; page?: number; limit?: number }) => get<AuditPage>('/audit', q),
  dashboard: (q: { from?: string; to?: string }) => get<DashboardReport>('/reports/dashboard', q),
};
