import { useEffect, useState } from 'react';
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
    <Page title="Alertas">
      <div className="toolbar">
        <Field label="Tipo">
          <select value={type} onChange={(e) => setType(e.target.value)}><option value="">Todos</option><option>DOSIS_RETRASADA</option><option>DOSIS_OMITIDA</option></select>
        </Field>
        <button type="button" className="ghost" onClick={list.reload}>Actualizar</button>
      </div>
      <Status loading={list.loading} error={list.error} />
      <Table rows={list.data ?? []} empty="No hay alertas." cols={[
        { h: 'Tipo', c: (a) => <Badge>{a.type}</Badge> },
        { h: 'Paciente', c: (a) => lk.patientName(a.patientId) },
        { h: 'Generada', c: (a) => fmtDate(a.triggeredAt) },
        { h: 'Farmacia notificada', c: (a) => (a.notifyPharmacy ? 'Sí' : 'No') },
        { h: 'Resuelta', c: (a) => (a.isResolved ? 'Sí' : 'No') },
      ]} />
    </Page>
  );
}
