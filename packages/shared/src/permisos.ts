import { Role } from './enums';

export type PermisoAccion =
  | 'users:read'
  | 'users:write'
  | 'patients:read'
  | 'patients:admit'
  | 'patients:clinical'
  | 'allergies:read'
  | 'allergies:write'
  | 'medications:read'
  | 'medications:write'
  | 'prescriptions:read'
  | 'prescriptions:write'
  | 'prescriptions:validate'
  | 'pharmacy:batches'
  | 'pharmacy:dispense'
  | 'doses:pending'
  | 'doses:administer'
  | 'doses:omit'
  | 'alerts:read'
  | 'audit:read'
  | 'reports:read';

/**
 * Matriz oficial de permisos por rol de SAMed (CI-604).
 * Toda autorización se aplica obligatoriamente en servidor (RF-003, RNF-101).
 * ADMINISTRADOR no tiene acceso a datos clínicos (RNF-002, RNF-108).
 */
export const PERMISOS_POR_ROL: Record<Role, readonly PermisoAccion[]> = {
  [Role.ADMINISTRADOR]: ['users:read', 'users:write', 'patients:read', 'patients:admit'],
  [Role.MEDICO]: [
    'patients:read',
    'patients:clinical',
    'allergies:read',
    'allergies:write',
    'medications:read',
    'prescriptions:read',
    'prescriptions:write',
    'alerts:read',
  ],
  [Role.FARMACEUTICO]: [
    'patients:read',
    'patients:clinical',
    'allergies:read',
    'medications:read',
    'medications:write',
    'prescriptions:read',
    'prescriptions:validate',
    'pharmacy:batches',
    'pharmacy:dispense',
    'alerts:read',
  ],
  [Role.ENFERMERIA]: [
    'patients:read',
    'patients:clinical',
    'allergies:read',
    'medications:read',
    'prescriptions:read',
    'doses:pending',
    'doses:administer',
    'doses:omit',
    'alerts:read',
  ],
  [Role.AUDITOR]: ['audit:read', 'reports:read', 'prescriptions:read'],
};

export function tienePermiso(rol: Role, accion: PermisoAccion): boolean {
  return PERMISOS_POR_ROL[rol]?.includes(accion) ?? false;
}

/**
 * Devuelve copia inmutable de los permisos asignados a un rol (RF-003, RF-017).
 */
export function listarPermisos(rol: Role): readonly PermisoAccion[] {
  return [...(PERMISOS_POR_ROL[rol] ?? [])];
}

/**
 * Determina si el rol puede consultar datos clinicos del paciente (RNF-108).
 * ADMINISTRADOR y AUDITOR estan excluidos de datos clinicos mutables.
 */
export function esRolClinico(rol: Role): boolean {
  return rol === Role.MEDICO || rol === Role.FARMACEUTICO || rol === Role.ENFERMERIA;
}
