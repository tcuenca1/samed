import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useLookups } from '../components/lookups';
import { Badge, Field, Page, Status, Table, useLoad } from '../components/ui';
import { api } from '../lib/api';
import { fmtDate } from '../lib/format';

/** Alertas de dosis retrasadas u omitidas (PN-05, RF-026, RF-027). Se actualiza cada 60 s. */
export function AlertsPage() {
  const lk = useLookups();
  const [type, setType] = useState('');
  const list = useLoad(() => api.alerts(type || undefined), [type]);
  useEffect(() => {
    const t = setInterval(list.reload, 60_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <Page
      title="Alertas clínicas"
      subtitle="Seguimiento en tiempo real de dosis próximas, retrasadas o sin dispensar (actualización cada 60 s)."
      actions={
        <button type="button" className="ghost" onClick={list.reload}>
          <RefreshCw size={15} />
          <span>Actualizar</span>
        </button>
      }
    >
      <div className="toolbar">
        <Field label="Tipo de alerta">
          <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="">Todas las alertas</option>
            <option value="DOSIS_RETRASADA">DOSIS_RETRASADA</option>
            <option value="DOSIS_OMITIDA">DOSIS_OMITIDA</option>
          </select>
        </Field>
      </div>

      <Status loading={list.loading} error={list.error} />

      <Table
        rows={list.data ?? []}
        empty="No hay alertas activas en este momento."
        cols={[
          { h: 'Tipo', c: (a) => <Badge dot>{a.type}</Badge>, nowrap: true },
          { h: 'Paciente', c: (a) => <strong>{lk.patientName(a.patientId)}</strong> },
          { h: 'Generada', c: (a) => <span className="tabular">{fmtDate(a.triggeredAt)}</span>, nowrap: true },
          {
            h: 'Farmacia notificada',
            c: (a) => (
              <Badge tone={a.notifyPharmacy ? 'warning' : 'neutral'}>
                {a.notifyPharmacy ? 'Notificada' : 'No'}
              </Badge>
            ),
            nowrap: true,
          },
          {
            h: 'Estado',
            c: (a) => (
              <Badge tone={a.isResolved ? 'success' : 'danger'} dot>
                {a.isResolved ? 'Resuelta' : 'Activa'}
              </Badge>
            ),
            nowrap: true,
          },
        ]}
      />
    </Page>
  );
}
