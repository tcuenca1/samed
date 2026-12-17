import type { AlertType, AuditResult, DoseStatus, PrescriptionStatus, Role } from '@samed/shared';

// Tipos tomados de packages/shared/openapi.yaml (components.schemas).
export interface User { id: string; username: string; fullName: string; role: Role; isActive: boolean; mfaEnabled?: boolean; createdAt: string }
export interface LoginResponse { accessToken: string; expiresInSeconds: number; user: User }
export interface MfaStatusResponse {
  mfaEnabled: boolean;
  stepUpActive: boolean;
  mfaVerifiedUntil: string | null;
  stepUpTtlSeconds: number;
  backupCodesRemaining: number;
  lockedUntil: string | null;
}
export interface MfaVerifyResponse {
  stepUpActive: boolean;
  method: 'TOTP' | 'BACKUP_CODE';
  mfaVerifiedUntil: string;
  backupCodesRemaining: number;
}
export interface MfaEnrollResponse { secret: string; otpauthUri: string; backupCodes: string[] }
export interface Patient { id: string; documentNumber: string; qrCode: string; fullName: string; birthDate: string; ward?: string; bed?: string }
export interface Allergy { id: string; patientId: string; activeIngredient: string; severity?: string; notes?: string; recordedById: string; createdAt: string }
export interface PatientDetail extends Patient { noKnownAllergies: boolean; allergies: Allergy[] }
export interface Medication { id: string; code: string; name: string; activeIngredient: string; maxDailyDoseMg: number; unit: string }
export interface Prescription {
  id: string; patientId: string; medicationId: string; prescribedById: string; validatedById?: string;
  status: PrescriptionStatus; doseMg: number; route: string; frequencyHours: number; durationDays: number;
  interactionsChecked?: boolean; manualReviewConfirmed?: boolean; rejectionReason?: string; suspensionReason?: string; createdAt: string;
}
export interface ScheduledDose {
  id: string; prescriptionId: string; patientId: string; batchId?: string; status: DoseStatus; doseMg: number;
  scheduledAt: string; dispensedAt?: string; omittedAt?: string; omissionReason?: string;
}
export interface PrescriptionDetail extends Prescription { doses?: ScheduledDose[]; interactionsWarning?: string | null }
export interface AuditLog {
  id: string; userId: string; patientId?: string; action: string; entityType: string; entityId: string;
  result: AuditResult; reason?: string; occurredAt: string;
}
export interface PrescriptionHistory { prescription: Prescription; doses: ScheduledDose[]; events: AuditLog[] }
export interface MedicationBatch { id: string; medicationId: string; lotNumber: string; quantityInitial: number; quantityAvailable: number; expirationDate: string }
export interface DoseAdministration {
  id: string; scheduledDoseId: string; patientId: string; administeredById: string; auditLogId: string;
  scannedQrCode: string; doseMg: number; administeredAt: string; notes?: string;
}
export interface Alert { id: string; scheduledDoseId: string; patientId: string; type: AlertType; notifyPharmacy: boolean; isResolved: boolean; triggeredAt: string }
export interface AuditPage { items: AuditLog[]; page: number; limit: number; total: number }
export interface DashboardReport { from: string; to: string; administeredCount: number; omittedCount: number; delayedCount: number }
