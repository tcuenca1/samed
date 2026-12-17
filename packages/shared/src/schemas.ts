import { z } from 'zod';
import { Role } from './enums';

const roleValues = [
  Role.MEDICO,
  Role.FARMACEUTICO,
  Role.ENFERMERIA,
  Role.ADMINISTRADOR,
  Role.AUDITOR,
] as const;

export const RoleSchema = z.enum(roleValues);

/**
 * Normalización canónica de principios activos (RN-002, RN-003, CHK-CR2-02):
 * trim + minúsculas + eliminación de marcas diacríticas (tildes).
 */
export function normalizeActiveIngredient(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export const LoginRequestSchema = z
  .object({
    username: z.string().trim().min(3).max(60),
    password: z.string().min(8).max(128),
  })
  .strict();

export const CreateUserRequestSchema = z
  .object({
    username: z.string().trim().min(3).max(60),
    password: z.string().min(8).max(128),
    fullName: z.string().trim().min(3).max(120),
    role: RoleSchema,
  })
  .strict();

export const UpdateUserStatusRequestSchema = z
  .object({
    isActive: z.boolean(),
  })
  .strict();

export const CreatePatientRequestSchema = z
  .object({
    documentNumber: z.string().trim().min(4).max(40),
    fullName: z.string().trim().min(3).max(120),
    birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato esperado YYYY-MM-DD'),
    ward: z.string().trim().max(60).optional(),
    bed: z.string().trim().max(30).optional(),
  })
  .strict();

export const CreateAllergyRequestSchema = z
  .object({
    activeIngredient: z.string().trim().min(2).max(120),
    severity: z.enum(['LEVE', 'MODERADA', 'GRAVE']).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export const CreateMedicationRequestSchema = z
  .object({
    code: z.string().trim().min(2).max(40),
    name: z.string().trim().min(2).max(120),
    activeIngredient: z.string().trim().min(2).max(120),
    maxDailyDoseMg: z.number().positive(),
    unit: z.string().trim().min(1).max(20).default('mg'),
  })
  .strict();

export const CreatePrescriptionRequestSchema = z
  .object({
    patientId: z.string().uuid(),
    medicationId: z.string().uuid(),
    doseMg: z.number().positive(),
    route: z.string().trim().min(2).max(40),
    frequencyHours: z.number().int().min(1).max(24),
    durationDays: z.number().int().min(1).max(30),
  })
  .strict();

export const ValidatePrescriptionRequestSchema = z
  .object({
    manualInteractionReviewConfirmed: z.boolean().optional().default(false),
    manualReviewNotes: z.string().trim().max(500).optional(),
  })
  .strict();

export const RejectPrescriptionRequestSchema = z
  .object({
    reason: z.string().trim().min(5).max(500),
  })
  .strict();

export const SuspendPrescriptionRequestSchema = z
  .object({
    reason: z.string().trim().min(5).max(500),
  })
  .strict();

export const CreateBatchRequestSchema = z
  .object({
    medicationId: z.string().uuid(),
    lotNumber: z.string().trim().min(2).max(60),
    quantityInitial: z.number().int().min(1),
    expirationDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Formato esperado YYYY-MM-DD'),
  })
  .strict();

export const DispenseDoseRequestSchema = z
  .object({
    batchId: z.string().uuid().optional(),
  })
  .strict();

export const AdministerDoseRequestSchema = z
  .object({
    scannedQrCode: z.string().trim().min(4).max(120),
    notes: z.string().trim().max(500).optional(),
    emergencyOverride: z.boolean().optional(),
    emergencyReason: z.string().trim().max(500).optional(),
  })
  .strict()
  .superRefine((val, ctx) => {
    if (val.emergencyOverride) {
      if (!val.emergencyReason || val.emergencyReason.trim().length < 10) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['emergencyReason'],
          message: 'Motivo clinico de emergencia obligatorio (minimo 10 caracteres, RF-034).',
        });
      }
    }
  });

export const OmitDoseRequestSchema = z
  .object({
    reason: z.string().trim().min(5).max(500),
  })
  .strict();

export const MfaVerifyRequestSchema = z
  .object({
    code: z
      .string()
      .trim()
      .regex(/^(\d{6}|[A-Za-z0-9]{4}-[A-Za-z0-9]{4})$/, 'Codigo TOTP (6 digitos) o codigo de respaldo (XXXX-XXXX) invalido.'),
  })
  .strict();

export const MfaConfirmRequestSchema = z
  .object({
    code: z.string().trim().regex(/^\d{6}$/, 'Codigo TOTP de 6 digitos requerido.'),
  })
  .strict();

export type LoginRequest = z.infer<typeof LoginRequestSchema>;
export type MfaVerifyRequest = z.infer<typeof MfaVerifyRequestSchema>;
export type MfaConfirmRequest = z.infer<typeof MfaConfirmRequestSchema>;
export type CreateUserRequest = z.infer<typeof CreateUserRequestSchema>;
export type UpdateUserStatusRequest = z.infer<typeof UpdateUserStatusRequestSchema>;
export type CreatePatientRequest = z.infer<typeof CreatePatientRequestSchema>;
export type CreateAllergyRequest = z.infer<typeof CreateAllergyRequestSchema>;
export type CreateMedicationRequest = z.infer<typeof CreateMedicationRequestSchema>;
export type CreatePrescriptionRequest = z.infer<typeof CreatePrescriptionRequestSchema>;
export type ValidatePrescriptionRequest = z.infer<typeof ValidatePrescriptionRequestSchema>;
export type RejectPrescriptionRequest = z.infer<typeof RejectPrescriptionRequestSchema>;
export type SuspendPrescriptionRequest = z.infer<typeof SuspendPrescriptionRequestSchema>;
export type CreateBatchRequest = z.infer<typeof CreateBatchRequestSchema>;
export type DispenseDoseRequest = z.infer<typeof DispenseDoseRequestSchema>;
export type AdministerDoseRequest = z.infer<typeof AdministerDoseRequestSchema>;
export type OmitDoseRequest = z.infer<typeof OmitDoseRequestSchema>;
