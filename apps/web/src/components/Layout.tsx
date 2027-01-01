import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import {
  BarChart3,
  BellRing,
  ClipboardCheck,
  FileText,
  LogOut,
  Menu,
  Package,
  Pill,
  ScrollText,
  ShieldAlert,
  ShieldCheck,
  Syringe,
  UserRound,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { navFor } from '../lib/nav';
import { BrandMark } from './BrandMark';

const NAV_ICONS: Record<string, LucideIcon> = {
  '/usuarios': Users,
  '/pacientes': UserRound,
  '/prescripciones': FileText,
  '/validacion': ClipboardCheck,
  '/catalogo': Pill,
  '/lotes': Package,
  '/dispensacion': Syringe,
  '/dosis': Syringe,
  '/alertas': BellRing,
  '/auditoria': ScrollText,
  '/tablero': BarChart3,
};

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function Layout() {
  const { user, logout, mfaVerifiedUntil, promptMfaStepUp } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);

  if (!user) return null;
  const mfaActive = Boolean(mfaVerifiedUntil && new Date(mfaVerifiedUntil).getTime() > Date.now());
  const items = navFor(user.role);

  return (
    <div className="shell">
      <div
        className={`sidebar-overlay ${menuOpen ? 'open' : ''}`}
        onClick={() => setMenuOpen(false)}
        aria-hidden="true"
      />
      <aside className={`sidebar ${menuOpen ? 'open' : ''}`} aria-label="Navegación principal">
        <div className="sidebar-brand">
          <BrandMark size={34} />
          <div className="sidebar-brand-text">
            <span className="sidebar-brand-name">SAMed</span>
            <span className="sidebar-brand-sub">Gestión Clínica Segura</span>
          </div>
          <button
            type="button"
            className="ghost btn-icon topbar-menu-btn"
            style={{ marginLeft: 'auto', background: 'transparent', borderColor: 'rgba(255,255,255,0.2)', color: '#fff' }}
            onClick={() => setMenuOpen(false)}
            aria-label="Cerrar menú"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Secciones">
          <span className="sidebar-section-label">Módulos</span>
          {items.map((item) => {
            const Icon = NAV_ICONS[item.to] ?? FileText;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMenuOpen(false)}
              >
                <Icon size={17} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <div className="user-avatar" aria-hidden="true">{initials(user.fullName)}</div>
          <div className="user-meta">
            <span className="user-name">{user.fullName}</span>
            <span className="user-role">{user.role}</span>
          </div>
        </div>
      </aside>

      <div className="shell-body">
        <header className="topbar">
          <button
            type="button"
            className="ghost btn-icon topbar-menu-btn"
            onClick={() => setMenuOpen(true)}
            aria-label="Abrir menú"
          >
            <Menu size={18} />
          </button>
          <div className="topbar-context">
            <span>Administración Segura de Medicamentos</span>
          </div>
          <div className="topbar-actions">
            <button
              type="button"
              className={`mfa-pill ${mfaActive ? 'mfa-pill--active' : 'mfa-pill--pending'}`}
              onClick={() => void promptMfaStepUp?.()}
              title="Estado de verificación MFA para operaciones críticas"
            >
              {mfaActive ? <ShieldCheck size={15} /> : <ShieldAlert size={15} />}
              <span>{mfaActive ? 'MFA verificado' : 'Verificar MFA'}</span>
            </button>
            <button
              type="button"
              className="ghost btn-sm"
              onClick={() => void logout()}
            >
              <LogOut size={15} />
              <span>Salir</span>
            </button>
          </div>
        </header>

        <main>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
