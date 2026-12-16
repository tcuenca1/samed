import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useLookups } from '../components/lookups';
import { Badge, Field, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
import { api } from '../lib/api';
import { isInteractionsConfirmationRequired } from '../lib/errors';
import { prepareReject } from '../lib/forms';
import type { Prescription } from '../lib/types';

/** Validación o rechazo de prescripciones emitidas (PN-03, RF-009, RF-010, RF-028, RF-029, RF-032). */
export function ValidationPage() {
  const lk = useLookups();
  const list = useLoad(() => api.listPrescriptions({ status: 'EMITIDA' }), []);
  const a = useAction();
  const [warning, setWarning] = useState<Record<string, string>>({});
  const [needConfirm, setNeedConfirm] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string>();

  async function validate(p: Prescription, confirmed: boolean) {
    const r = await a.run(() => api.validatePrescription(p.id, { manualInteractionReviewConfirmed: confirmed, manualReviewNotes: confirmed ? notes.trim() || undefined : undefined }));
    if (r) {
      if (r.interactionsWarning) setWarning((w) => ({ ...w, [p.id]: r.interactionsWarning! }));
      setNeedConfirm(null); setNotes(''); list.reload();
    }
  }

  // Si el servicio externo de interacciones falla, la API responde con un código que exige confirmación manual (RF-029).
  async function tryValidate(p: Prescription) {
    try {
      const r = await api.validatePrescription(p.id, { manualInteractionReviewConfirmed: false });
      if (r.interactionsWarning) setWarning((w) => ({ ...w, [p.id]: r.interactionsWarning! }));
      list.reload();
    } catch (e) {
      if (isInteractionsConfirmationRequired(e)) setNeedConfirm(p.id);
      else await a.run(() => Promise.reject(e));
    }
  }

  async function reject(id: string) {
    const p = prepareReject({ reason });
    if (!p.ok) { setReasonError(p.errors.reason); return; }
    setReasonError(undefined);
    if (await a.run(() => api.rejectPrescription(id, p.data.reason), 'Prescripción rechazada.')) { setRejecting(null); setReason(''); list.reload(); }
  }

  return (
    <Page title="Validación de prescripciones">
      <Status loading={list.loading || lk.loading} error={list.error ?? lk.error} />
      {a.error && <Notice kind="error">{a.error}</Notice>}
      {a.ok && <Notice kind="ok">{a.ok}</Notice>}
      {Object.entries(warning).map(([id, w]) => <Notice key={id} kind="warn">Advertencia de interacciones: {w}</Notice>)}
      <Table rows={list.data ?? []} empty="No hay prescripciones emitidas pendientes." cols={[
        { h: 'Paciente', c: (p) => lk.patientName(p.patientId) },
        { h: 'Medicamento', c: (p) => lk.medName(p.medicationId) },
        { h: 'Pauta', c: (p) => `${p.doseMg} mg · ${p.route} · cada ${p.frequencyHours} h × ${p.durationDays} d` },
        { h: 'Estado', c: (p) => <Badge>{p.status}</Badge> },
        { h: 'Acciones', c: (p) => (
          <div className="actions">
            <button type="button" disabled={a.busy} onClick={() => void tryValidate(p)}>Validar</button>
            <button type="button" className="ghost" onClick={() => { setRejecting(p.id); setReason(''); setReasonError(undefined); }}>Rechazar</button>
            <Link to={`/prescripciones/${p.id}/historial`}>Historial</Link>
            {needConfirm === p.id && (
              <div className="inline">
                <Notice kind="warn">No se pudo consultar el servicio de interacciones. Revise manualmente las interacciones y confirme para continuar.</Notice>
                <Field label="Notas de la revisión manual"><input value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
                <button type="button" disabled={a.busy} onClick={() => void validate(p, true)}>Confirmar revisión manual y validar</button>
                <button type="button" className="ghost" onClick={() => setNeedConfirm(null)}>Cancelar</button>
              </div>
            )}
            {rejecting === p.id && (
              <div className="inline">
                <Field label="Motivo del rechazo" error={reasonError}><input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
                <button type="button" disabled={a.busy} onClick={() => void reject(p.id)}>Confirmar rechazo</button>
                <button type="button" className="ghost" onClick={() => setRejecting(null)}>Cancelar</button>
              </div>
            )}
          </div>) },
      ]} />
    </Page>
  );
}
