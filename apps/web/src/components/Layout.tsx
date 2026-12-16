import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { navFor } from '../lib/nav';

export function Layout() {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <div className="shell">
      <header className="top">
        <strong className="brand">SAMed</strong>
        <span className="who">{user.fullName} · {user.role}</span>
        <button type="button" className="ghost" onClick={() => void logout()}>Salir</button>
      </header>
      <nav className="menu" aria-label="Secciones">
        {navFor(user.role).map((i) => <NavLink key={i.to} to={i.to}>{i.label}</NavLink>)}
      </nav>
      <main><Outlet /></main>
    </div>
  );
}
