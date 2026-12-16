import { tienePermiso, type PermisoAccion, type Role } from '@samed/shared';

export interface NavItem { to: string; label: string; permiso: PermisoAccion; roles?: readonly Role[] }

/** Cada entrada exige un permiso de la matriz oficial (@samed/shared). La UI solo oculta menús: la autorización real es del servidor (RF-003). */
export const NAV: readonly NavItem[] = [
  { to: '/usuarios', label: 'Usuarios', permiso: 'users:read' },
  { to: '/pacientes', label: 'Pacientes', permiso: 'patients:read' },
  { to: '/prescripciones', label: 'Prescripciones', permiso: 'prescriptions:write' },
  { to: '/validacion', label: 'Validación', permiso: 'prescriptions:validate' },
  { to: '/catalogo', label: 'Catálogo', permiso: 'medications:write' },
  { to: '/lotes', label: 'Lotes', permiso: 'pharmacy:batches' },
  { to: '/dispensacion', label: 'Dispensación', permiso: 'pharmacy:dispense' },
  { to: '/dosis', label: 'Dosis pendientes', permiso: 'doses:pending' },
  { to: '/alertas', label: 'Alertas', permiso: 'alerts:read', roles: ['ENFERMERIA', 'FARMACEUTICO'] },
  { to: '/auditoria', label: 'Auditoría', permiso: 'audit:read' },
  { to: '/tablero', label: 'Tablero', permiso: 'reports:read' },
];

export function navFor(role: Role): NavItem[] {
  return NAV.filter((i) => tienePermiso(role, i.permiso) && (!i.roles || i.roles.includes(role)));
}

export function canAccess(role: Role, permiso: PermisoAccion, roles?: readonly Role[]): boolean {
  return tienePermiso(role, permiso) && (!roles || roles.includes(role));
}
