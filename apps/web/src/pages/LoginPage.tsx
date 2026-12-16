import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Field, Notice } from '../components/ui';
import { useForm } from '../components/useForm';
import { describeError } from '../lib/errors';
import { prepareLogin } from '../lib/forms';

export function LoginPage() {
  const { user, login, notice } = useAuth();
  const nav = useNavigate();
  const f = useForm({ username: '', password: '' });
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user) nav('/', { replace: true }); }, [user, nav]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const p = prepareLogin(f.raw);
    if (!p.ok) { f.setErrs(p.errors); return; }
    f.setErrs({}); setError(undefined); setBusy(true);
    try { await login(p.data.username, p.data.password); }
    catch (err) { setError(describeError(err, { login: true })); } // 401, 423 y 429 (RF-001, RF-030)
    finally { setBusy(false); }
  }

  return (
    <div className="login">
      <form className="card form" onSubmit={submit} noValidate>
        <h1>SAMed</h1>
        <p className="muted">Sistema de Administración Segura de Medicamentos</p>
        {notice && <Notice kind="warn">{notice}</Notice>}
        {error && <Notice kind="error">{error}</Notice>}
        <Field label="Usuario" error={f.errs.username}><input autoComplete="username" {...f.bind('username')} /></Field>
        <Field label="Contraseña" error={f.errs.password}><input type="password" autoComplete="current-password" {...f.bind('password')} /></Field>
        <button type="submit" disabled={busy}>{busy ? 'Ingresando…' : 'Ingresar'}</button>
      </form>
    </div>
  );
}
