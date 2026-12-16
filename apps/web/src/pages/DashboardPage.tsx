import { useState } from 'react';
import { Field, Page, Status, useLoad } from '../components/ui';
import { api } from '../lib/api';
import { daysAgo, today } from '../lib/format';

/** Tablero de dosis administradas, omitidas y retrasadas (RF-025). */
export function DashboardPage() {
  const [from, setFrom] = useState(daysAgo(7));
  const [to, setTo] = useState(today());
  const r = useLoad(() => api.dashboard({ from: `${from}T00:00:00.000Z`, to: `${to}T23:59:59.999Z` }), [from, to]);
  const d = r.data;
  return (
    <Page title="Tablero">
      <div className="toolbar">
        <Field label="Desde"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="Hasta"><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <Status loading={r.loading} error={r.error} />
      {d && (
        <div className="tiles">
          <div className="tile"><strong>{d.administeredCount}</strong><span>Administradas</span></div>
          <div className="tile"><strong>{d.omittedCount}</strong><span>Omitidas</span></div>
          <div className="tile"><strong>{d.delayedCount}</strong><span>Retrasadas</span></div>
        </div>
      )}
    </Page>
  );
}
