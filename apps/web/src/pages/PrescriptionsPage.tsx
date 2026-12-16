import { PrescriptionStatus } from '@samed/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useLookups } from '../components/lookups';
import { Badge, Field, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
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
  const f = useForm({ patientId: '', medicationId: '', doseMg: '', route: 'VO', frequencyHours: '8', durationDays: '5' });
  const a = useAction();
  const [allergies, setAllergies] = useState<Allergy[]>([]);
  const [allergyError, setAllergyError] = useState<string>();
  const [suspending, setSuspending] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [reasonError, setReasonError] = useState<string>();

  // Paso 1 de PN-02: revisar las alergias del paciente antes de prescribir.
  useEffect(() => {
    setAllergies([]); setAllergyError(undefined);
    if (!f.raw.patientId) return;
    api.listAllergies(f.raw.patientId).then(setAllergies).catch((e) => setAllergyError(describeError(e)));
  }, [f.raw.patientId]);

  async function create(e: FormEvent) {
    e.preventDefault();
    const p = preparePrescription(f.raw);
    if (!p.ok) { f.setErrs(p.errors); return; }
    f.setErrs({});
    if (await a.run(() => api.createPrescription(p.data), 'Prescripción creada en Borrador. Emítala para enviarla a Farmacia.')) { f.reset(); list.reload(); }
  }

  async function suspend(id: string) {
    const p = prepareSuspend({ reason });
    if (!p.ok) { setReasonError(p.errors.reason); return; }
    setReasonError(undefined);
    if (await a.run(() => api.suspendPrescription(id, p.data.reason), 'Prescripción suspendida.')) { setSuspending(null); setReason(''); list.reload(); }
  }

  return (
    <Page title="Prescripciones">
      <Status loading={lk.loading} error={lk.error} />
      <form className="card form" onSubmit={create} noValidate>
        <h2>Nueva prescripción</h2>
        <div className="row">
          <Field label="Paciente" error={f.errs.patientId}>
            <select {...f.bind('patientId')}><option value="">Seleccione…</option>{lk.patients.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}</select>
          </Field>
          <Field label="Medicamento" error={f.errs.medicationId}>
            <select {...f.bind('medicationId')}><option value="">Seleccione…</option>{lk.meds.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
          </Field>
          <Field label="Dosis (mg)" error={f.errs.doseMg}><input inputMode="decimal" {...f.bind('doseMg')} /></Field>
          <Field label="Vía" error={f.errs.route}><input {...f.bind('route')} /></Field>
          <Field label="Frecuencia (h)" error={f.errs.frequencyHours}><input inputMode="numeric" {...f.bind('frequencyHours')} /></Field>
          <Field label="Duración (días)" error={f.errs.durationDays}><input inputMode="numeric" {...f.bind('durationDays')} /></Field>
        </div>
        {allergyError && <Notice kind="error">{allergyError}</Notice>}
        {allergies.length > 0 && <Notice kind="warn">Alergias registradas: {allergies.map((x) => x.activeIngredient).join(', ')}.</Notice>}
        <button type="submit" disabled={a.busy}>Crear prescripción</button>
        {a.error && <Notice kind="error">{a.error}</Notice>}
        {a.ok && <Notice kind="ok">{a.ok}</Notice>}
      </form>

      <div className="toolbar">
        <Field label="Estado">
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Todos</option>{Object.values(PrescriptionStatus).map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
      </div>
      <Status loading={list.loading} error={list.error} />
      <Table rows={list.data ?? []} cols={[
        { h: 'Paciente', c: (p) => lk.patientName(p.patientId) },
        { h: 'Medicamento', c: (p) => lk.medName(p.medicationId) },
        { h: 'Pauta', c: (p) => `${p.doseMg} mg · ${p.route} · cada ${p.frequencyHours} h × ${p.durationDays} d` },
        { h: 'Estado', c: (p) => <Badge>{p.status}</Badge> },
        { h: 'Acciones', c: (p) => (
          <div className="actions">
            {p.status === 'BORRADOR' && <button type="button" disabled={a.busy} onClick={async () => { await a.run(() => api.emitPrescription(p.id), 'Prescripción emitida.'); list.reload(); }}>Emitir</button>}
            {p.status === 'VALIDADA' && <button type="button" className="ghost" onClick={() => { setSuspending(p.id); setReason(''); setReasonError(undefined); }}>Suspender</button>}
            <Link to={`/prescripciones/${p.id}/historial`}>Historial</Link>
            {suspending === p.id && (
              <div className="inline">
                <Field label="Motivo de la suspensión" error={reasonError}><input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
                <button type="button" disabled={a.busy} onClick={() => void suspend(p.id)}>Confirmar</button>
                <button type="button" className="ghost" onClick={() => setSuspending(null)}>Cancelar</button>
              </div>
            )}
          </div>) },
      ]} />
    </Page>
  );
}
