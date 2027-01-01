import { PrescriptionStatus } from '@samed/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { History, Plus, Send, Ban } from 'lucide-react';
import { useLookups } from '../components/lookups';
import { Badge, Field, Modal, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
import { useForm } from '../components/useForm';
import { api } from '../lib/api';
import { describeError } from '../lib/errors';
import { preparePrescription, prepareSuspend } from '../lib/forms';
import type { Allergy } from '../lib/types';

/** Prescripción (PN-02, RF-008, RF-016). Solo MEDICO escribe. */
export function PrescriptionsPage() {
  const lk = useLookups();
  const [status, setStatus] = useState('');
  const list = useLoad(() => api.listPrescriptions({ status: status || undefined }), [status]);
  const f = useForm({
    patientId: '',
    medicationId: '',
    doseMg: '',
    route: 'VO',
    frequencyHours: '8',
    durationDays: '5',
  });
  const a = useAction();
  const [createOpen, setCreateOpen] = useState(false);
  const [allergies, setAllergies] = useState<Allergy[]>([]);
  const [allergyError, setAllergyError] = useState<string>();
  const [suspending, setSuspending] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string>();

  // Paso 1 de PN-02: revisar las alergias del paciente antes de prescribir.
  useEffect(() => {
    setAllergies([]);
    setAllergyError(undefined);
    if (!f.raw.patientId) return;
    api
      .listAllergies(f.raw.patientId)
      .then(setAllergies)
      .catch((e) => setAllergyError(describeError(e)));
  }, [f.raw.patientId]);

  async function create(e: FormEvent) {
    e.preventDefault();
    const p = preparePrescription(f.raw);
    if (!p.ok) {
      f.setErrs(p.errors);
      return;
    }
    f.setErrs({});
    if (
      await a.run(
        () => api.createPrescription(p.data),
        'Prescripción creada en Borrador. Emítala para enviarla a Farmacia.',
      )
    ) {
      f.reset();
      setCreateOpen(false);
      list.reload();
    }
  }

  async function suspend(id: string) {
    const p = prepareSuspend({ reason });
    if (!p.ok) {
      setReasonError(p.errors.reason);
      return;
    }
    setReasonError(undefined);
    if (await a.run(() => api.suspendPrescription(id, p.data.reason), 'Prescripción suspendida.')) {
      setSuspending(null);
      setReason('');
      list.reload();
    }
  }

  return (
    <Page
      title="Prescripciones"
      subtitle="Emita pautas médicas verificando alergias del paciente y realice seguimiento de estado."
      actions={
        <button type="button" onClick={() => setCreateOpen(true)}>
          <Plus size={16} />
          <span>Nueva prescripción</span>
        </button>
      }
    >
      <Status loading={lk.loading} error={lk.error} />
      {a.error && <Notice kind="error">{a.error}</Notice>}
      {a.ok && <Notice kind="ok">{a.ok}</Notice>}

      <div className="toolbar">
        <Field label="Filtrar por estado">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Todos los estados</option>
            {Object.values(PrescriptionStatus).map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
      </div>

      <Status loading={list.loading} error={list.error} />

      <Table
        rows={list.data ?? []}
        empty="No existen prescripciones registradas con este filtro."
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
                {p.status === 'BORRADOR' && (
                  <button
                    type="button"
                    className="btn-sm"
                    disabled={a.busy}
                    onClick={async () => {
                      await a.run(() => api.emitPrescription(p.id), 'Prescripción emitida.');
                      list.reload();
                    }}
                  >
                    <Send size={13} />
                    <span>Emitir</span>
                  </button>
                )}
                {p.status === 'VALIDADA' && (
                  <button
                    type="button"
                    className="subtle-danger btn-sm"
                    onClick={() => {
                      setSuspending(p.id);
                      setReason('');
                      setReasonError(undefined);
                    }}
                  >
                    <Ban size={13} />
                    <span>Suspender</span>
                  </button>
                )}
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
        open={createOpen}
        title="Nueva prescripción médica"
        onClose={() => setCreateOpen(false)}
      >
        <form className="form" onSubmit={create} noValidate>
          <div className="row">
            <Field label="Paciente" error={f.errs.patientId}>
              <select {...f.bind('patientId')}>
                <option value="">Seleccione…</option>
                {lk.patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.fullName}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Medicamento" error={f.errs.medicationId}>
              <select {...f.bind('medicationId')}>
                <option value="">Seleccione…</option>
                {lk.meds.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {allergyError && <Notice kind="error">{allergyError}</Notice>}
          {allergies.length > 0 && (
            <Notice kind="warn">
              Alergias registradas del paciente:{' '}
              <strong>{allergies.map((x) => x.activeIngredient).join(', ')}</strong>.
            </Notice>
          )}

          <div className="row">
            <Field label="Dosis (mg)" error={f.errs.doseMg}>
              <input inputMode="decimal" placeholder="500" {...f.bind('doseMg')} />
            </Field>
            <Field label="Vía" error={f.errs.route}>
              <input placeholder="VO / IV / IM" {...f.bind('route')} />
            </Field>
            <Field label="Frecuencia (h)" error={f.errs.frequencyHours}>
              <input inputMode="numeric" {...f.bind('frequencyHours')} />
            </Field>
            <Field label="Duración (días)" error={f.errs.durationDays}>
              <input inputMode="numeric" {...f.bind('durationDays')} />
            </Field>
          </div>

          <div className="form-actions">
            <button type="button" className="ghost" onClick={() => setCreateOpen(false)}>
              Cancelar
            </button>
            <button type="submit" disabled={a.busy}>
              {a.busy && <span className="spinner" aria-hidden="true" />}
              <span>Crear prescripción</span>
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(suspending)}
        title="Suspender prescripción"
        size="sm"
        onClose={() => setSuspending(null)}
      >
        <div className="form">
          <Field label="Motivo clínico de la suspensión" error={reasonError}>
            <input
              autoFocus
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Indique el motivo de suspensión"
              aria-invalid={Boolean(reasonError)}
            />
          </Field>
          <div className="form-actions">
            <button type="button" className="ghost" onClick={() => setSuspending(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="danger"
              disabled={a.busy}
              onClick={() => suspending && void suspend(suspending)}
            >
              {a.busy && <span className="spinner" aria-hidden="true" />}
              <span>Confirmar suspensión</span>
            </button>
          </div>
        </div>
      </Modal>
    </Page>
  );
}
