import { useEffect, useState, type ReactNode } from 'react';
import { describeError } from '../lib/errors';

export function Page({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h1>{title}</h1>
      {children}
    </section>
  );
}

export function Notice({ kind = 'info', children }: { kind?: 'info' | 'ok' | 'error' | 'warn'; children: ReactNode }) {
  return <div className={`notice ${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>;
}

export function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {error && <small className="err">{error}</small>}
    </label>
  );
}

export function Badge({ children }: { children: ReactNode }) {
  return <span className="badge">{children}</span>;
}

export interface Col<T> { h: string; c: (r: T) => ReactNode }

/** Tabla que en pantallas angostas se muestra como tarjetas (RNF-009, sin scroll horizontal). */
export function Table<T>({ rows, cols, empty = 'Sin resultados.' }: { rows: T[]; cols: Col<T>[]; empty?: string }) {
  if (rows.length === 0) return <p className="muted">{empty}</p>;
  return (
    <table className="grid">
      <thead><tr>{cols.map((c) => <th key={c.h}>{c.h}</th>)}</tr></thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>{cols.map((c) => <td key={c.h} data-label={c.h}>{c.c(r)}</td>)}</tr>
        ))}
      </tbody>
    </table>
  );
}

export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [state, setState] = useState<{ data?: T; error?: string; loading: boolean }>({ loading: true });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setState((s) => ({ ...s, loading: true, error: undefined }));
    fn().then((data) => live && setState({ data, loading: false }))
      .catch((e) => live && setState({ loading: false, error: describeError(e) }));
    return () => { live = false; };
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
    setBusy(true); setError(undefined); setOk(undefined);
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
  if (loading) return <p className="muted">Cargando…</p>;
  if (error) return <Notice kind="error">{error}</Notice>;
  return null;
}
