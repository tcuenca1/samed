import { useState } from 'react';
import { useLookups } from '../components/lookups';
import { Badge, Field, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
import { api } from '../lib/api';
import { submitAdminister } from '../lib/administer';
import { prepareOmit, type Errors } from '../lib/forms';
import { fmtDate, toIso } from '../lib/format';
import type { ScheduledDose } from '../lib/types';

/** Dosis pendientes, administración con QR y omisión (PN-05, RF-014, RF-015, RF-024). */
export function DosesPage() {
  const lk = useLookups(true);
  const [patientId, setPatientId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const list = useLoad(() => api.pendingDoses({ patientId: patientId || undefined, from: toIso(from), to: toIso(to) }), [patientId, from, to]);
  const a = useAction();
  const [open, setOpen] = useState<{ id: string; mode: 'administer' | 'omit' } | null>(null);
  const [qr, setQr] = useState('');
  const [notes, setNotes] = useState('');
  const [emergency, setEmergency] = useState(false);
  const [emergencyReason, setEmergencyReason] = useState('');
  const [reason, setReason] = useState('');
  const [errs, setErrs] = useState<Errors>({});
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string }>();

  function openFor(d: ScheduledDose, mode: 'administer' | 'omit') {
    setOpen({ id: d.id, mode }); setQr(''); setNotes(''); setEmergency(false); setEmergencyReason(''); setReason(''); setErrs({}); setMessage(undefined);
  }

  async function administer(d: ScheduledDose) {
    // Sin QR válido no se llama a la API (RF-018). El servidor aplica las reglas RN-001 a RN-006.
    const r = await submitAdminister(d.id, { scannedQrCode: qr, notes, emergency, emergencyReason });
    if (r.kind === 'invalid') { setErrs(r.errors); return; }
    if (r.kind === 'error') { setErrs({}); setMessage({ kind: 'error', text: r.message }); return; }
    setMessage({ kind: 'ok', text: 'Administración registrada.' }); setOpen(null); list.reload();
  }

  async function omit(d: ScheduledDose) {
    const p = prepareOmit({ reason });
    if (!p.ok) { setErrs(p.errors); return; }
    setErrs({});
    if (await a.run(() => api.omitDose(d.id, p.data), 'Dosis omitida con motivo registrado.')) { setOpen(null); list.reload(); }
  }

  return (
    <Page title="Dosis pendientes">
      <div className="toolbar">
        <Field label="Paciente">
          <select value={patientId} onChange={(e) => setPatientId(e.target.value)}><option value="">Todos</option>{lk.patients.map((p) => <option key={p.id} value={p.id}>{p.fullName}</option>)}</select>
        </Field>
        <Field label="Desde"><input type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="Hasta"><input type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      </div>
      <Status loading={list.loading || lk.loading} error={list.error ?? lk.error} />
      {message && <Notice kind={message.kind}>{message.text}</Notice>}
      {a.error && <Notice kind="error">{a.error}</Notice>}
      {a.ok && <Notice kind="ok">{a.ok}</Notice>}
      <Table rows={list.data ?? []} empty="No hay dosis pendientes." cols={[
        { h: 'Paciente', c: (d) => lk.patientName(d.patientId) },
        { h: 'Medicamento', c: (d) => { const m = lk.prescription(d.prescriptionId)?.medicationId; return m ? lk.medName(m) : '—'; } },
        { h: 'Dosis', c: (d) => `${d.doseMg} mg` },
        { h: 'Programada', c: (d) => fmtDate(d.scheduledAt) },
        { h: 'Estado', c: (d) => <Badge>{d.status}</Badge> },
        { h: 'Acciones', c: (d) => (
          <div className="actions">
            <button type="button" onClick={() => openFor(d, 'administer')}>{d.status === 'DISPENSADA' ? 'Administrar' : 'Administrar (emergencia)'}</button>
            <button type="button" className="ghost" onClick={() => openFor(d, 'omit')}>Omitir</button>
            {open?.id === d.id && open.mode === 'administer' && (
              <div className="inline">
                <p className="muted">Escanee el QR de la pulsera del paciente.</p>
                <Field label="Código QR escaneado" error={errs.scannedQrCode}><input autoFocus value={qr} onChange={(e) => setQr(e.target.value)} /></Field>
                <Field label="Notas (opcional)" error={errs.notes}><input value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
                <label><input type="checkbox" checked={emergency} onChange={(e) => setEmergency(e.target.checked)} /> Emergencia (RF-034): administrar sin validación ni dispensación previas</label>
                {emergency && <Field label="Motivo clínico de emergencia (mínimo 10 caracteres)" error={errs.emergencyReason}><input value={emergencyReason} onChange={(e) => setEmergencyReason(e.target.value)} /></Field>}
                <button type="button" onClick={() => void administer(d)}>Confirmar administración</button>
                <button type="button" className="ghost" onClick={() => setOpen(null)}>Cancelar</button>
              </div>
            )}
            {open?.id === d.id && open.mode === 'omit' && (
              <div className="inline">
                <Field label="Motivo de la omisión" error={errs.reason}><input value={reason} onChange={(e) => setReason(e.target.value)} /></Field>
                <button type="button" disabled={a.busy} onClick={() => void omit(d)}>Confirmar omisión</button>
                <button type="button" className="ghost" onClick={() => setOpen(null)}>Cancelar</button>
              </div>
            )}
          </div>) },
      ]} />
    </Page>
  );
}
