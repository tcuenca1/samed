import { useParams } from 'react-router-dom';
import { Badge, Page, Status, Table, useLoad } from '../components/ui';
import { api } from '../lib/api';
import { fmtDate } from '../lib/format';

/** Historial de una prescripción y sus dosis (RF-017). */
export function HistoryPage() {
  const { id = '' } = useParams();
  const h = useLoad(() => api.prescriptionHistory(id), [id]);
  const d = h.data;
  return (
    <Page title="Historial de la prescripción">
      <Status loading={h.loading} error={h.error} />
      {d && (
        <>
          <p><Badge>{d.prescription.status}</Badge> {d.prescription.doseMg} mg · {d.prescription.route} · cada {d.prescription.frequencyHours} h × {d.prescription.durationDays} d</p>
          {d.prescription.rejectionReason && <p>Motivo de rechazo: {d.prescription.rejectionReason}</p>}
          {d.prescription.suspensionReason && <p>Motivo de suspensión: {d.prescription.suspensionReason}</p>}
          <h2>Dosis</h2>
          <Table rows={d.doses} empty="Sin dosis generadas." cols={[
            { h: 'Programada', c: (x) => fmtDate(x.scheduledAt) },
            { h: 'Estado', c: (x) => <Badge>{x.status}</Badge> },
            { h: 'Dispensada', c: (x) => fmtDate(x.dispensedAt) },
            { h: 'Omitida', c: (x) => (x.omittedAt ? `${fmtDate(x.omittedAt)} — ${x.omissionReason ?? ''}` : '—') },
          ]} />
          <h2>Eventos</h2>
          <Table rows={d.events} empty="Sin eventos." cols={[
            { h: 'Fecha', c: (x) => fmtDate(x.occurredAt) },
            { h: 'Acción', c: (x) => x.action },
            { h: 'Resultado', c: (x) => <Badge>{x.result}</Badge> },
            { h: 'Detalle', c: (x) => x.reason ?? '—' },
          ]} />
        </>
      )}
    </Page>
  );
}
