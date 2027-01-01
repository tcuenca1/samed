import { useParams } from 'react-router-dom';
import { Badge, Notice, Page, Status, Table, useLoad } from '../components/ui';
import { api } from '../lib/api';
import { fmtDate } from '../lib/format';

/** Historial de una prescripción y sus dosis (RF-017). */
export function HistoryPage() {
  const { id = '' } = useParams();
  const h = useLoad(() => api.prescriptionHistory(id), [id]);
  const d = h.data;
  return (
    <Page
      title="Historial de prescripción"
      subtitle="Línea de tiempo de dosis programadas y eventos clínicos auditados."
      backTo="/prescripciones"
      backLabel="Volver"
    >
      <Status loading={h.loading} error={h.error} />
      {d && (
        <>
          <div className="meta-strip">
            <div className="meta-item">
              <span className="meta-item-label">Estado actual</span>
              <span className="meta-item-value">
                <Badge dot>{d.prescription.status}</Badge>
              </span>
            </div>
            <div className="meta-item">
              <span className="meta-item-label">Pauta</span>
              <span className="meta-item-value tabular">
                {d.prescription.doseMg} mg · {d.prescription.route} · cada {d.prescription.frequencyHours} h ×{' '}
                {d.prescription.durationDays} d
              </span>
            </div>
          </div>

          {d.prescription.rejectionReason && (
            <Notice kind="error">Motivo de rechazo: {d.prescription.rejectionReason}</Notice>
          )}
          {d.prescription.suspensionReason && (
            <Notice kind="warn">Motivo de suspensión: {d.prescription.suspensionReason}</Notice>
          )}

          <div className="section-heading">
            <h2>Dosis generadas</h2>
          </div>
          <Table
            rows={d.doses}
            empty="Sin dosis generadas."
            cols={[
              { h: 'Programada', c: (x) => <span className="tabular">{fmtDate(x.scheduledAt)}</span>, nowrap: true },
              { h: 'Estado', c: (x) => <Badge dot>{x.status}</Badge>, nowrap: true },
              { h: 'Dispensada', c: (x) => <span className="tabular">{fmtDate(x.dispensedAt)}</span>, nowrap: true },
              {
                h: 'Omitida',
                c: (x) => (x.omittedAt ? `${fmtDate(x.omittedAt)} — ${x.omissionReason ?? ''}` : '—'),
              },
            ]}
          />

          <div className="section-heading">
            <h2>Eventos registrados</h2>
          </div>
          <Table
            rows={d.events}
            empty="Sin eventos."
            cols={[
              { h: 'Fecha', c: (x) => <span className="tabular">{fmtDate(x.occurredAt)}</span>, nowrap: true },
              { h: 'Acción', c: (x) => <span className="mono">{x.action}</span>, nowrap: true },
              { h: 'Resultado', c: (x) => <Badge dot>{x.result}</Badge>, nowrap: true },
              { h: 'Detalle', c: (x) => x.reason ?? '—' },
            ]}
          />
        </>
      )}
    </Page>
  );
}
