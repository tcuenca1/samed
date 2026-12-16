import type { PermisoAccion, Role } from '@samed/shared';
import type { ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { decide } from '../lib/guard';
import { Notice } from './ui';

export function Protected() {
  const { user } = useAuth();
  const loc = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  return <Outlet />;
}

export function RequirePermiso({ permiso, roles, children }: { permiso: PermisoAccion; roles?: readonly Role[]; children: ReactNode }) {
  const { user } = useAuth();
  const d = decide(user, permiso, roles);
  if (d === 'login') return <Navigate to="/login" replace />;
  if (d === 'denied') return <Notice kind="error">Acceso denegado: su rol no tiene permiso para esta sección.</Notice>;
  return <>{children}</>;
}
