import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { api, setMfaRequiredHandler, setToken, setUnauthorizedHandler } from '../lib/api';
import { MfaStepUpModal } from '../components/MfaStepUpModal';
import type { User } from '../lib/types';

interface Session { user: User; token: string; expiresAt: number }

export interface AuthValue {
  user: User | null;
  notice: string | null;
  mfaVerifiedUntil?: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  promptMfaStepUp?: () => Promise<boolean>;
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
  const [mfaVerifiedUntil, setMfaVerifiedUntil] = useState<string | null>(null);
  const [mfaModalOpen, setMfaModalOpen] = useState(false);
  const pendingMfaResolvers = useRef<Array<(ok: boolean) => void>>([]);

  const resolveMfaWaiters = useCallback((ok: boolean) => {
    const waiters = pendingMfaResolvers.current.splice(0);
    for (const resolve of waiters) resolve(ok);
  }, []);

  const promptMfaStepUp = useCallback(() => {
    setMfaModalOpen(true);
    return new Promise<boolean>((resolve) => {
      pendingMfaResolvers.current.push(resolve);
    });
  }, []);

  const end = useCallback((msg: string | null) => {
    setToken(null);
    try { sessionStorage.removeItem(KEY); } catch { /* sin almacenamiento */ }
    setSession(null);
    setMfaVerifiedUntil(null);
    setMfaModalOpen(false);
    resolveMfaWaiters(false);
    setNotice(msg);
  }, [resolveMfaWaiters]);

  // Un 401 en cualquier petición autenticada cierra la sesión local (RF-036).
  useEffect(() => { setUnauthorizedHandler(() => end(EXPIRED)); return () => setUnauthorizedHandler(null); }, [end]);

  // Un 403 MFA_REQUIRED abre el modal step-up sin cerrar la sesión (RFC-001).
  useEffect(() => {
    setMfaRequiredHandler(promptMfaStepUp);
    return () => setMfaRequiredHandler(null);
  }, [promptMfaStepUp]);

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

  const value = useMemo<AuthValue>(
    () => ({ user: session?.user ?? null, notice, mfaVerifiedUntil, login, logout, promptMfaStepUp }),
    [session, notice, mfaVerifiedUntil, login, logout, promptMfaStepUp],
  );
  return (
    <AuthContext.Provider value={value}>
      {children}
      <MfaStepUpModal
        open={mfaModalOpen}
        onSuccess={(until) => {
          setMfaVerifiedUntil(until);
          setMfaModalOpen(false);
          resolveMfaWaiters(true);
        }}
        onCancel={() => {
          setMfaModalOpen(false);
          resolveMfaWaiters(false);
        }}
      />
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthValue {
  const v = useContext(AuthContext);
  if (!v) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return v;
}
