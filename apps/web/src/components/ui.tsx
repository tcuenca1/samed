import { useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Inbox,
  Info,
  X,
} from 'lucide-react';
import { describeError } from '../lib/errors';

export function Page({
  title,
  subtitle,
  actions,
  backTo,
  backLabel = 'Volver',
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  backTo?: string;
  backLabel?: string;
  children: ReactNode;
}) {
  return (
    <section className="page-section">
      <div className="page-header">
        <div className="page-header-left">
          {backTo && (
            <Link to={backTo} className="page-back">
              <ArrowLeft size={15} />
              <span>{backLabel}</span>
            </Link>
          )}
          <h1>{title}</h1>
          {subtitle && <p className="page-subtitle">{subtitle}</p>}
        </div>
        {actions && <div className="page-header-actions">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

export function Notice({
  kind = 'info',
  children,
}: {
  kind?: 'info' | 'ok' | 'error' | 'warn';
  children: ReactNode;
}) {
  const Icon =
    kind === 'ok'
      ? CheckCircle2
      : kind === 'error'
        ? AlertCircle
        : kind === 'warn'
          ? AlertTriangle
          : Info;
  return (
    <div className={`notice ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <Icon size={17} className="notice-icon" aria-hidden="true" />
      <div>{children}</div>
    </div>
  );
}

export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error && <small className="err">{error}</small>}
    </label>
  );
}

export type BadgeTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

function inferBadgeTone(label: string): BadgeTone {
  const upper = label.trim().toUpperCase();
  if (
    upper.includes('GRAVE') ||
    upper.includes('ATRASADA') ||
    upper.includes('RETRASADA') ||
    upper.includes('RECHAZADA') ||
    upper.includes('BLOQUEADO') ||
    upper.includes('DENEGADO') ||
    upper.includes('ERROR') ||
    upper.includes('FALLO') ||
    upper.includes('INACTIVO')
  ) {
    return 'danger';
  }
  if (
    upper.includes('MODERADA') ||
    upper.includes('OMITIDA') ||
    upper.includes('SUSPENDIDA') ||
    upper.includes('PROXIMA') ||
    upper.includes('BORRADOR') ||
    upper.includes('PENDIENTE')
  ) {
    return 'warning';
  }
  if (
    upper.includes('VALIDADA') ||
    upper.includes('DISPENSADA') ||
    upper.includes('ADMINISTRADA') ||
    upper.includes('EXITO') ||
    upper.includes('ACTIVO') ||
    upper.includes('RESUELTA')
  ) {
    return 'success';
  }
  if (
    upper.includes('EMITIDA') ||
    upper.includes('PROGRAMADA') ||
    upper.includes('MEDICO') ||
    upper.includes('ENFERMERIA') ||
    upper.includes('FARMACEUTICO') ||
    upper.includes('ADMINISTRADOR') ||
    upper.includes('AUDITOR')
  ) {
    return 'info';
  }
  return 'neutral';
}

export function Badge({
  children,
  tone,
  dot = false,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
}) {
  const resolved = tone ?? (typeof children === 'string' ? inferBadgeTone(children) : 'neutral');
  return (
    <span className={`badge badge--${resolved}`}>
      {dot && <span className="badge-dot" aria-hidden="true" />}
      {children}
    </span>
  );
}

export function Modal({
  open,
  title,
  onClose,
  size = 'md',
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  size?: 'sm' | 'md';
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`modal-panel ${size === 'sm' ? 'modal-panel--sm' : ''}`}>
        <div className="modal-header">
          <div className="modal-header-title">
            <h2>{title}</h2>
          </div>
          <button
            type="button"
            className="ghost btn-icon"
            onClick={onClose}
            aria-label="Cerrar ventana"
          >
            <X size={17} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export interface Col<T> {
  h: string;
  c: (r: T) => ReactNode;
  nowrap?: boolean;
}

/** Tabla que en pantallas angostas se muestra como tarjetas (RNF-009, sin scroll horizontal). */
export function Table<T>({
  rows,
  cols,
  empty = 'Sin resultados.',
}: {
  rows: T[];
  cols: Col<T>[];
  empty?: string;
}) {
  if (rows.length === 0) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon" aria-hidden="true">
          <Inbox size={20} />
        </div>
        <p>{empty}</p>
      </div>
    );
  }
  return (
    <div className="table-card">
      <div className="table-scroll">
        <table className="grid">
          <thead>
            <tr>
              {cols.map((c) => (
                <th key={c.h}>{c.h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {cols.map((c) => (
                  <td
                    key={c.h}
                    data-label={c.h}
                    className={c.nowrap ? 'cell-nowrap' : undefined}
                  >
                    {c.c(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({
    loading: true,
  });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: undefined }));
    fn()
      .then((data) => live && setState({ data, loading: false }))
      .catch((e) => live && setState({ loading: false, error: describeError(e) }));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { ...state, reload: () => setTick((t) => t + 1) };
}

/** Ejecuta una operación de escritura con estado de carga, error y confirmación. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [ok, setOk] = useState<string>();
  async function run<T>(fn: () => Promise<T>, okMsg?: string): Promise<T | undefined> {
    setBusy(true);
    setError(undefined);
    setOk(undefined);
    try {
      const r = await fn();
      if (okMsg) setOk(okMsg);
      return r;
    } catch (e) {
      setError(describeError(e));
      return undefined;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, ok, run, setError };
}

export function Status({ loading, error }: { loading: boolean; error?: string }) {
  if (loading) {
    return (
      <div className="skeleton-stack" role="status" aria-label="Cargando datos">
        <div className="skeleton-line" style={{ width: '36%' }} />
        <div className="skeleton-line" style={{ width: '92%' }} />
        <div className="skeleton-line" style={{ width: '78%' }} />
      </div>
    );
  }
  if (error) return <Notice kind="error">{error}</Notice>;
  return null;
}
