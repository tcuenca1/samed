import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock3 } from 'lucide-react';
import { Field, Page, Status, useLoad } from '../components/ui';
import { api } from '../lib/api';
import { daysAgo, today } from '../lib/format';

/** Tablero de dosis administradas, omitidas y retrasadas (RF-025). */
export function DashboardPage() {
  const [from, setFrom] = useState(daysAgo(7));
  const [to, setTo] = useState(today());
  const r = useLoad(
    () => api.dashboard({ from: `${from}T00:00:00.000Z`, to: `${to}T23:59:59.999Z` }),
    [from, to],
  );
  const d = r.data;
  const total = d ? d.administeredCount + d.omittedCount + d.delayedCount : 0;
  const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);

  return (
    <Page
      title="Tablero de cumplimiento"
      subtitle="Indicadores consolidados de administración de dosis en el período seleccionado."
    >
      <div className="toolbar">
        <Field label="Desde">
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="Hasta">
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>

      <Status loading={r.loading} error={r.error} />

      {d && (
        <>
          <div className="tiles">
            <div className="tile tile--success">
              <div className="tile-top">
                <span className="tile-label">Administradas</span>
                <span className="tile-icon" aria-hidden="true">
                  <CheckCircle2 size={18} />
                </span>
              </div>
              <strong>{d.administeredCount}</strong>
              <span className="tile-foot">
                {total > 0 ? `${pct(d.administeredCount)} % del total registrado` : 'Sin dosis en el rango'}
              </span>
            </div>

            <div className="tile tile--warning">
              <div className="tile-top">
                <span className="tile-label">Omitidas</span>
                <span className="tile-icon" aria-hidden="true">
                  <AlertTriangle size={18} />
                </span>
              </div>
              <strong>{d.omittedCount}</strong>
              <span className="tile-foot">
                {total > 0 ? `${pct(d.omittedCount)} % con motivo registrado` : 'Sin omisiones en el rango'}
              </span>
            </div>

            <div className="tile tile--danger">
              <div className="tile-top">
                <span className="tile-label">Retrasadas</span>
                <span className="tile-icon" aria-hidden="true">
                  <Clock3 size={18} />
                </span>
              </div>
              <strong>{d.delayedCount}</strong>
              <span className="tile-foot">
                {total > 0 ? `${pct(d.delayedCount)} % fuera de ventana` : 'Sin retrasos en el rango'}
              </span>
            </div>
          </div>

          <div className="card kpi-bar-card">
            <div className="tile-top">
              <h2>Distribución del período</h2>
              <span className="muted tabular">{total} eventos evaluados</span>
            </div>
            <div className="kpi-bar-track" aria-label="Distribución de dosis">
              {total > 0 && (
                <>
                  <div
                    className="kpi-bar-seg--success"
                    style={{ width: `${(d.administeredCount / total) * 100}%` }}
                  />
                  <div
                    className="kpi-bar-seg--warning"
                    style={{ width: `${(d.omittedCount / total) * 100}%` }}
                  />
                  <div
                    className="kpi-bar-seg--danger"
                    style={{ width: `${(d.delayedCount / total) * 100}%` }}
                  />
                </>
              )}
            </div>
            <div className="kpi-legend">
              <span className="kpi-legend-item">
                <span className="badge-dot" style={{ color: 'var(--success-solid)' }} />
                Administradas ({d.administeredCount})
              </span>
              <span className="kpi-legend-item">
                <span className="badge-dot" style={{ color: 'var(--warning-solid)' }} />
                Omitidas ({d.omittedCount})
              </span>
              <span className="kpi-legend-item">
                <span className="badge-dot" style={{ color: 'var(--danger-solid)' }} />
                Retrasadas ({d.delayedCount})
              </span>
            </div>
          </div>
        </>
      )}
    </Page>
  );
}
