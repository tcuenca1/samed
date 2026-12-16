import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, setToken, setUnauthorizedHandler } from '../lib/api';
import type { User } from '../lib/types';

interface Session { user: User; token: string; expiresAt: number }

export interface AuthValue {
  user: User | null;
  notice: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const AuthContext = createContext<AuthValue | null>(null);

const KEY = 'samed.session';
const EXPIRED = 'Su sesión expiró. Inicie sesión de nuevo.';

function load(): Session | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    if (s.expiresAt <= Date.now()) { sessionStorage.removeItem(KEY); return null; }
    setToken(s.token);
    return s;
  } catch { return null; }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(load);
  const [notice, setNotice] = useState<string | null>(null);

  const end = useCallback((msg: string | null) => {
    setToken(null);
    try { sessionStorage.removeItem(KEY); } catch { /* sin almacenamiento */ }
    setSession(null);
    setNotice(msg);
  }, []);

  // Un 401 en cualquier petición autenticada cierra la sesión local (RF-036).
  useEffect(() => { setUnauthorizedHandler(() => end(EXPIRED)); return () => setUnauthorizedHandler(null); }, [end]);

  // Al llegar la hora de expiración del token se cierra la sesión sin esperar a un 401.
  useEffect(() => {
    if (!session) return;
    const t = setTimeout(() => end(EXPIRED), Math.max(session.expiresAt - Date.now(), 0));
    return () => clearTimeout(t);
  }, [session, end]);

  const login = useCallback(async (username: string, password: string) => {
    const r = await api.login({ username, password });
    setToken(r.accessToken);
    const s: Session = { user: r.user, token: r.accessToken, expiresAt: Date.now() + r.expiresInSeconds * 1000 };
    try { sessionStorage.setItem(KEY, JSON.stringify(s)); } catch { /* sin almacenamiento */ }
    setSession(s);
    setNotice(null);
  }, []);

  const logout = useCallback(async () => {
    try { await api.logout(); } catch { /* aun si falla, se descarta la sesión local */ }
    end(null);
  }, [end]);

  const value = useMemo<AuthValue>(() => ({ user: session?.user ?? null, notice, login, logout }), [session, notice, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return v;
}
