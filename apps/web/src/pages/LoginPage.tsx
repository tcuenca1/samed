import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, QrCode, ShieldCheck, ClipboardCheck, User } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { BrandMark } from '../components/BrandMark';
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
  const [showPwd, setShowPwd] = useState(false);

  useEffect(() => {
    if (user) nav('/', { replace: true });
  }, [user, nav]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const p = prepareLogin(f.raw);
    if (!p.ok) {
      f.setErrs(p.errors);
      return;
    }
    f.setErrs({});
    setError(undefined);
    setBusy(true);
    try {
      await login(p.data.username, p.data.password);
    } catch (err) {
      setError(describeError(err, { login: true }));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <div className="login-shell">
        <aside className="login-aside">
          <div>
            <div className="login-brand">
              <BrandMark size={44} />
              <div>
                <h1>SAMed</h1>
                <div className="login-brand-tag">Sistema Clínico de Medicación</div>
              </div>
            </div>
            <p className="login-pitch" style={{ marginTop: '1.15rem' }}>
              Sistema de Administración Segura de Medicamentos con trazabilidad completa desde la
              prescripción hasta la confirmación en cama.
            </p>
          </div>

          <ul className="login-pillars">
            <li>
              <span className="login-pillar-icon" aria-hidden="true">
                <QrCode size={15} />
              </span>
              <span>Verificación por pulsera QR antes de cada dosis</span>
            </li>
            <li>
              <span className="login-pillar-icon" aria-hidden="true">
                <ShieldCheck size={15} />
              </span>
              <span>Control de acceso por rol y verificación MFA</span>
            </li>
            <li>
              <span className="login-pillar-icon" aria-hidden="true">
                <ClipboardCheck size={15} />
              </span>
              <span>Auditoría clínica inmutable y alertas en tiempo real</span>
            </li>
          </ul>
        </aside>

        <form className="login-form-pane" onSubmit={submit} noValidate>
          <div className="login-form-head">
            <h2>Iniciar sesión</h2>
            <p className="muted">Ingrese sus credenciales institucionales para continuar.</p>
          </div>

          {notice && <Notice kind="warn">{notice}</Notice>}
          {error && <Notice kind="error">{error}</Notice>}

          <div className="form">
            <Field label="Usuario" error={f.errs.username}>
              <div className="input-wrap">
                <span className="input-icon" aria-hidden="true">
                  <User size={16} />
                </span>
                <input
                  autoComplete="username"
                  placeholder="ej. enfermeria.samed"
                  aria-invalid={Boolean(f.errs.username)}
                  {...f.bind('username')}
                />
              </div>
            </Field>

            <Field label="Contraseña" error={f.errs.password}>
              <div className="input-wrap">
                <span className="input-icon" aria-hidden="true">
                  <Lock size={16} />
                </span>
                <input
                  type={showPwd ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Ingrese su contraseña"
                  aria-invalid={Boolean(f.errs.password)}
                  style={{ paddingRight: '2.5rem' }}
                  {...f.bind('password')}
                />
                <button
                  type="button"
                  className="input-toggle"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </Field>

            <button type="submit" className="login-submit" disabled={busy}>
              {busy && <span className="spinner" aria-hidden="true" />}
              <span>{busy ? 'Ingresando…' : 'Ingresar'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
