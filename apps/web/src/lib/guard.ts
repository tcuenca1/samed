import type { PermisoAccion, Role } from '@samed/shared';
import { canAccess } from './nav';

export type Decision = 'login' | 'denied' | 'allow';

/** Decide qué mostrar para una ruta protegida. Solo mejora la experiencia: el servidor vuelve a autorizar (RF-003). */
export function decide(user: { role: Role } | null, permiso: PermisoAccion, roles?: readonly Role[]): Decision {
  if (!user) return 'login';
  return canAccess(user.role, permiso, roles) ? 'allow' : 'denied';
}
