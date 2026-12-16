import { useState } from 'react';
import { Badge, Field, Page, Status, Table, useLoad } from '../components/ui';
import { api } from '../lib/api';
import { fmtDate, toIso } from '../lib/format';

/** Consulta de auditoría de solo lectura, con filtros y paginación (PN-06, RF-022). */
export function AuditPage() {
  const [f, setF] = useState({ userId: '', patientId: '', action: '', from: '', to: '' });
  const [page, setPage] = useState(1);
  const limit = 20;
  const list = useLoad(() => api.audit({
    userId: f.userId.trim() || undefined, patientId: f.patientId.trim() || undefined, action: f.action.trim() || undefined,
    from: toIso(f.from), to: toIso(f.to), page, limit,
  }), [f, page]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setPage(1); setF((x) => ({ ...x, [k]: e.target.value })); };
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / limit));

  return (
    <Page title="Auditoría">
      <div className="toolbar">
        <Field label="Usuario (id)"><input value={f.userId} onChange={set('userId')} /></Field>
        <Field label="Paciente (id)"><input value={f.patientId} onChange={set('patientId')} /></Field>
        <Field label="Acción"><input value={f.action} onChange={set('action')} /></Field>
        <Field label="Desde"><input type="datetime-local" value={f.from} onChange={set('from')} /></Field>
        <Field label="Hasta"><input type="datetime-local" value={f.to} onChange={set('to')} /></Field>
      </div>
      <Status loading={list.loading} error={list.error} />
      <Table rows={list.data?.items ?? []} empty="Sin registros para los filtros indicados." cols={[
        { h: 'Fecha', c: (x) => fmtDate(x.occurredAt) },
        { h: 'Usuario', c: (x) => x.userId.slice(0, 8) },
        { h: 'Acción', c: (x) => x.action },
        { h: 'Entidad', c: (x) => `${x.entityType} ${x.entityId.slice(0, 8)}` },
        { h: 'Resultado', c: (x) => <Badge>{x.result}</Badge> },
        { h: 'Motivo', c: (x) => x.reason ?? '—' },
      ]} />
      <div className="toolbar">
        <button type="button" className="ghost" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Anterior</button>
        <span>Página {page} de {pages} · {total} registros</span>
        <button type="button" className="ghost" disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Siguiente</button>
      </div>
    </Page>
  );
}
