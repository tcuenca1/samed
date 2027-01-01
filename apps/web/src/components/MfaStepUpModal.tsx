import { useState, type FormEvent } from 'react';
import { KeyRound, ShieldCheck, X } from 'lucide-react';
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
      className="modal-backdrop"
    >
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="modal-panel modal-panel--sm"
      >
        <div className="modal-header">
          <div className="modal-header-title">
            <ShieldCheck size={20} color="#0E5A8A" aria-hidden="true" />
            <h2 id="mfa-stepup-title">Verificación MFA requerida (RFC-001)</h2>
          </div>
          <button
            type="button"
            className="ghost btn-icon"
            onClick={onCancel}
            disabled={busy}
            aria-label="Cerrar verificación MFA"
          >
            <X size={17} />
          </button>
        </div>

        <div className="modal-body">
          <p className="muted">
            Esta operación crítica exige confirmar su segundo factor (TOTP de 6 dígitos o código de
            respaldo). Su sesión actual se mantiene activa.
          </p>

          <label className="field">
            <span>Código TOTP o de respaldo</span>
            <div className="input-wrap">
              <span className="input-icon" aria-hidden="true">
                <KeyRound size={16} />
              </span>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="123456 o ABCD-1234"
                autoFocus
                autoComplete="one-time-code"
                disabled={busy}
                aria-invalid={Boolean(error)}
              />
            </div>
          </label>

          {error && (
            <div role="alert" className="notice error">
              <span>{error}</span>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="ghost" onClick={onCancel} disabled={busy}>
            Cancelar
          </button>
          <button type="submit" disabled={busy}>
            {busy && <span className="spinner" aria-hidden="true" />}
            <span>{busy ? 'Verificando…' : 'Verificar y continuar'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
