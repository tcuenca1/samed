import { useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { Badge, Field, Page, Status, Table, useLoad } from '../components/ui';
import { api } from '../lib/api';
import { fmtDate, toIso } from '../lib/format';

const EMPTY_FILTERS = { userId: '', patientId: '', action: '', from: '', to: '' };

/** Consulta de auditoría de solo lectura, con filtros y paginación (PN-06, RF-022). */
export function AuditPage() {
  const [f, setF] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const limit = 20;
  const list = useLoad(
    () =>
      api.audit({
        userId: f.userId.trim() || undefined,
        patientId: f.patientId.trim() || undefined,
        action: f.action.trim() || undefined,
        from: toIso(f.from),
        to: toIso(f.to),
        page,
        limit,
      }),
    [f, page],
  );
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => {
    setPage(1);
    setF((x) => ({ ...x, [k]: e.target.value }));
  };
  const hasFilters = Object.values(f).some(Boolean);
  const total = list.data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / limit));

  return (
    <Page
      title="Registro de auditoría"
      subtitle="Bitácora inmutable de accesos, validaciones y eventos críticos del sistema."
      actions={
        hasFilters ? (
          <button
            type="button"
            className="ghost btn-sm"
            onClick={() => {
              setPage(1);
              setF(EMPTY_FILTERS);
            }}
          >
            <RotateCcw size={14} />
            <span>Limpiar filtros</span>
          </button>
        ) : undefined
      }
    >
      <div className="toolbar">
        <Field label="Usuario (ID)">
          <input value={f.userId} onChange={set('userId')} placeholder="UUID de usuario" />
        </Field>
        <Field label="Paciente (ID)">
          <input value={f.patientId} onChange={set('patientId')} placeholder="UUID de paciente" />
        </Field>
        <Field label="Acción">
          <input value={f.action} onChange={set('action')} placeholder="ej. LOGIN, ADMINISTER" />
        </Field>
        <Field label="Desde">
          <input type="datetime-local" value={f.from} onChange={set('from')} />
        </Field>
        <Field label="Hasta">
          <input type="datetime-local" value={f.to} onChange={set('to')} />
        </Field>
      </div>

      <Status loading={list.loading} error={list.error} />

      <Table
        rows={list.data?.items ?? []}
        empty="Sin registros de auditoría para los filtros indicados."
        cols={[
          { h: 'Fecha', c: (x) => <span className="tabular">{fmtDate(x.occurredAt)}</span>, nowrap: true },
          { h: 'Usuario', c: (x) => <code>{x.userId.slice(0, 8)}</code>, nowrap: true },
          { h: 'Acción', c: (x) => <span className="mono">{x.action}</span>, nowrap: true },
          {
            h: 'Entidad',
            c: (x) => (
              <span className="mono">
                {x.entityType} {x.entityId.slice(0, 8)}
              </span>
            ),
            nowrap: true,
          },
          { h: 'Resultado', c: (x) => <Badge dot>{x.result}</Badge>, nowrap: true },
          { h: 'Detalle', c: (x) => x.reason ?? '—' },
        ]}
      />

      <div className="pagination">
        <span className="tabular">
          Página <strong>{page}</strong> de <strong>{pages}</strong> · {total} registros
        </span>
        <div className="actions">
          <button
            type="button"
            className="ghost btn-sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            <ChevronLeft size={15} />
            <span>Anterior</span>
          </button>
          <button
            type="button"
            className="ghost btn-sm"
            disabled={page >= pages}
            onClick={() => setPage((p) => p + 1)}
          >
            <span>Siguiente</span>
            <ChevronRight size={15} />
          </button>
        </div>
      </div>
    </Page>
  );
}
