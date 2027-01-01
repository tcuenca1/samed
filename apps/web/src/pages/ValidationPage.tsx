import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, History, XCircle } from 'lucide-react';
import { useLookups } from '../components/lookups';
import { Badge, Field, Modal, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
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
  const [needConfirm, setNeedConfirm] = useState<Prescription | null>(null);
  const [notes, setNotes] = useState('');
  const [rejecting, setRejecting] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string>();

  async function validate(p: Prescription, confirmed: boolean) {
    const r = await a.run(() =>
      api.validatePrescription(p.id, {
        manualInteractionReviewConfirmed: confirmed,
        manualReviewNotes: confirmed ? notes.trim() || undefined : undefined,
      }),
    );
    if (r) {
      if (r.interactionsWarning) setWarning((w) => ({ ...w, [p.id]: r.interactionsWarning! }));
      setNeedConfirm(null);
      setNotes('');
      list.reload();
    }
  }

  async function tryValidate(p: Prescription) {
    try {
      const r = await api.validatePrescription(p.id, { manualInteractionReviewConfirmed: false });
      if (r.interactionsWarning) setWarning((w) => ({ ...w, [p.id]: r.interactionsWarning! }));
      list.reload();
    } catch (e) {
      if (isInteractionsConfirmationRequired(e)) setNeedConfirm(p);
      else await a.run(() => Promise.reject(e));
    }
  }

  async function reject(id: string) {
    const p = prepareReject({ reason });
    if (!p.ok) {
      setReasonError(p.errors.reason);
      return;
    }
    setReasonError(undefined);
    if (await a.run(() => api.rejectPrescription(id, p.data.reason), 'Prescripción rechazada.')) {
      setRejecting(null);
      setReason('');
      list.reload();
    }
  }

  return (
    <Page
      title="Validación farmacéutica"
      subtitle="Revise interacciones, valide pautas emitidas o registre un rechazo fundamentado."
    >
      <Status loading={list.loading || lk.loading} error={list.error ?? lk.error} />
      {a.error && <Notice kind="error">{a.error}</Notice>}
      {a.ok && <Notice kind="ok">{a.ok}</Notice>}
      {Object.entries(warning).map(([id, w]) => (
        <Notice key={id} kind="warn">
          Advertencia de interacciones: {w}
        </Notice>
      ))}

      <Table
        rows={list.data ?? []}
        empty="No hay prescripciones emitidas pendientes de validación."
        cols={[
          { h: 'Paciente', c: (p) => <strong>{lk.patientName(p.patientId)}</strong> },
          { h: 'Medicamento', c: (p) => lk.medName(p.medicationId) },
          {
            h: 'Pauta',
            c: (p) => (
              <span className="tabular">
                {p.doseMg} mg · {p.route} · cada {p.frequencyHours} h × {p.durationDays} d
              </span>
            ),
          },
          { h: 'Estado', c: (p) => <Badge dot>{p.status}</Badge>, nowrap: true },
          {
            h: 'Acciones',
            c: (p) => (
              <div className="actions">
                <button
                  type="button"
                  className="btn-sm"
                  disabled={a.busy}
                  onClick={() => void tryValidate(p)}
                >
                  <Check size={14} />
                  <span>Validar</span>
                </button>
                <button
                  type="button"
                  className="subtle-danger btn-sm"
                  onClick={() => {
                    setRejecting(p.id);
                    setReason('');
                    setReasonError(undefined);
                  }}
                >
                  <XCircle size={14} />
                  <span>Rechazar</span>
                </button>
                <Link to={`/prescripciones/${p.id}/historial`} className="btn-link-pill">
                  <History size={13} />
                  <span>Historial</span>
                </Link>
              </div>
            ),
          },
        ]}
      />

      <Modal
        open={Boolean(needConfirm)}
        title="Confirmación manual de interacciones"
        size="sm"
        onClose={() => setNeedConfirm(null)}
      >
        {needConfirm && (
          <div className="form">
            <Notice kind="warn">
              No se pudo consultar el servicio externo de interacciones. Revise manualmente las
              interacciones antes de validar.
            </Notice>
            <Field label="Notas de revisión manual">
              <input
                autoFocus
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Resumen de verificación clínica"
              />
            </Field>
            <div className="form-actions">
              <button type="button" className="ghost" onClick={() => setNeedConfirm(null)}>
                Cancelar
              </button>
              <button type="button" disabled={a.busy} onClick={() => void validate(needConfirm, true)}>
                Confirmar y validar
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(rejecting)}
        title="Rechazar prescripción"
        size="sm"
        onClose={() => setRejecting(null)}
      >
        <div className="form">
          <Field label="Motivo del rechazo" error={reasonError}>
            <input
              autoFocus
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Indique la razón farmacéutica del rechazo"
              aria-invalid={Boolean(reasonError)}
            />
          </Field>
          <div className="form-actions">
            <button type="button" className="ghost" onClick={() => setRejecting(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="danger"
              disabled={a.busy}
              onClick={() => rejecting && void reject(rejecting)}
            >
              Confirmar rechazo
            </button>
          </div>
        </div>
      </Modal>
    </Page>
  );
}
