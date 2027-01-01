import { useState } from 'react';
import { PackageCheck } from 'lucide-react';
import { useLookups } from '../components/lookups';
import { Badge, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
import { api } from '../lib/api';
import { fmtDate } from '../lib/format';
import type { ScheduledDose } from '../lib/types';

/** Dispensación de dosis programadas con un lote (PN-03, RF-013). Se sugiere el lote que vence primero. */
export function DispensePage() {
  const lk = useLookups(true);
  const doses = useLoad(() => api.pendingDoses(), []);
  const batches = useLoad(() => api.listBatches({ onlyAvailable: true }), []);
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const a = useAction();

  const programmed = (doses.data ?? []).filter((d) => d.status === 'PROGRAMADA');
  const medOf = (d: ScheduledDose) => lk.prescription(d.prescriptionId)?.medicationId;
  const options = (d: ScheduledDose) =>
    (batches.data ?? [])
      .filter((b) => b.medicationId === medOf(d))
      .sort((x, y) => x.expirationDate.localeCompare(y.expirationDate));

  async function dispense(d: ScheduledDose) {
    const batchId = chosen[d.id] ?? options(d)[0]?.id;
    if (!batchId) return;
    if (await a.run(() => api.dispenseDose(d.id, batchId), 'Dosis dispensada.')) {
      doses.reload();
      batches.reload();
    }
  }

  return (
    <Page
      title="Dispensación farmacéutica"
      subtitle="Asigne el lote con vencimiento más próximo (FEFO) a cada dosis programada."
    >
      <Status loading={doses.loading || batches.loading || lk.loading} error={doses.error ?? batches.error ?? lk.error} />
      {a.error && <Notice kind="error">{a.error}</Notice>}
      {a.ok && <Notice kind="ok">{a.ok}</Notice>}

      <Table
        rows={programmed}
        empty="No hay dosis programadas pendientes por dispensar."
        cols={[
          { h: 'Paciente', c: (d) => <strong>{lk.patientName(d.patientId)}</strong> },
          {
            h: 'Medicamento',
            c: (d) => {
              const m = medOf(d);
              return m ? lk.medName(m) : '—';
            },
          },
          { h: 'Dosis', c: (d) => <span className="tabular">{d.doseMg} mg</span>, nowrap: true },
          { h: 'Programada', c: (d) => <span className="tabular">{fmtDate(d.scheduledAt)}</span>, nowrap: true },
          { h: 'Estado', c: (d) => <Badge dot>{d.status}</Badge>, nowrap: true },
          {
            h: 'Lote sugerido',
            c: (d) => {
              const o = options(d);
              if (o.length === 0) return <Badge tone="danger">Sin stock</Badge>;
              return (
                <select
                  aria-label="Lote"
                  value={chosen[d.id] ?? o[0].id}
                  onChange={(e) => setChosen((c) => ({ ...c, [d.id]: e.target.value }))}
                >
                  {o.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.lotNumber} · vence {b.expirationDate} · {b.quantityAvailable} disp.
                    </option>
                  ))}
                </select>
              );
            },
          },
          {
            h: 'Acción',
            c: (d) => (
              <button
                type="button"
                className="btn-sm"
                disabled={a.busy || options(d).length === 0}
                onClick={() => void dispense(d)}
              >
                <PackageCheck size={14} />
                <span>Dispensar</span>
              </button>
            ),
            nowrap: true,
          },
        ]}
      />
    </Page>
  );
}
