export const Role = {
  MEDICO: 'MEDICO',
  FARMACEUTICO: 'FARMACEUTICO',
  ENFERMERIA: 'ENFERMERIA',
  ADMINISTRADOR: 'ADMINISTRADOR',
  AUDITOR: 'AUDITOR',
} as const;

export type Role = (typeof Role)[keyof typeof Role];

export const ROLES_LIST: readonly Role[] = [
  Role.MEDICO,
  Role.FARMACEUTICO,
  Role.ENFERMERIA,
  Role.ADMINISTRADOR,
  Role.AUDITOR,
] as const;

export const PrescriptionStatus = {
  BORRADOR: 'BORRADOR',
  PRESCRITA: 'PRESCRITA',
  VALIDADA: 'VALIDADA',
  RECHAZADA: 'RECHAZADA',
  CANCELADA: 'CANCELADA',
  SUSPENDIDA: 'SUSPENDIDA',
  COMPLETADA: 'COMPLETADA',
} as const;

export type PrescriptionStatus =
  (typeof PrescriptionStatus)[keyof typeof PrescriptionStatus];

export const DoseStatus = {
  PROGRAMADA: 'PROGRAMADA',
  DISPENSADA: 'DISPENSADA',
  ADMINISTRADA: 'ADMINISTRADA',
  OMITIDA: 'OMITIDA',
  CANCELADA: 'CANCELADA',
} as const;

export type DoseStatus = (typeof DoseStatus)[keyof typeof DoseStatus];

export const AlertType = {
  PROXIMA: 'PROXIMA',
  ATRASADA: 'ATRASADA',
  ATRASADA_SIN_DISPENSAR: 'ATRASADA_SIN_DISPENSAR',
} as const;

export type AlertType = (typeof AlertType)[keyof typeof AlertType];

export const AuditResult = {
  EXITO: 'EXITO',
  BLOQUEADO: 'BLOQUEADO',
  ERROR: 'ERROR',
} as const;

export type AuditResult = (typeof AuditResult)[keyof typeof AuditResult];
