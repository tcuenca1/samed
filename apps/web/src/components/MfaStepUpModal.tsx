import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../lib/api';

interface MfaStepUpModalProps {
  open: boolean;
  onSuccess: (verifiedUntil: string) => void;
  onCancel: () => void;
}

export function MfaStepUpModal({ open, onSuccess, onCancel }: MfaStepUpModalProps) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleaned = code.trim();
    if (!/^(\d{6}|[A-Za-z0-9]{4}-[A-Za-z0-9]{4})$/.test(cleaned)) {
      setError('Ingrese un código TOTP de 6 dígitos o un código de respaldo (XXXX-XXXX).');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api.mfaVerify(cleaned);
      setCode('');
      onSuccess(res.mfaVerifiedUntil);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError('No se pudo verificar el código MFA.');
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mfa-stepup-title"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(15, 23, 42, 0.55)',
        display: 'grid',
        placeItems: 'center',
        zIndex: 1000,
        padding: '1rem',
      }}
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="card"
        style={{ width: '100%', maxWidth: '420px', background: '#fff', padding: '1.25rem' }}
      >
        <h2 id="mfa-stepup-title" style={{ marginTop: 0 }}>
          Verificación MFA requerida (RFC-001)
        </h2>
        <p style={{ marginTop: 0 }}>
          Esta operación crítica exige confirmar su segundo factor (TOTP de 6 dígitos o código de
          respaldo). Su sesión actual se mantiene activa.
        </p>
        <label style={{ display: 'block', marginBottom: '0.75rem' }}>
          Código TOTP o de respaldo
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="123456 o ABCD-1234"
            autoFocus
            autoComplete="one-time-code"
            disabled={busy}
            style={{ width: '100%', marginTop: '0.25rem' }}
          />
        </label>
        {error && (
          <p role="alert" className="error" style={{ marginTop: 0 }}>
            {error}
          </p>
        )}
        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
          <button type="button" className="ghost" onClick={onCancel} disabled={busy}>
            Cancelar
          </button>
          <button type="submit" disabled={busy}>
            {busy ? 'Verificando...' : 'Verificar y continuar'}
          </button>
        </div>
      </form>
    </div>
  );
}
