import { useState } from 'react';
import { Ban, QrCode, Syringe } from 'lucide-react';
import { useLookups } from '../components/lookups';
import { Badge, Field, Modal, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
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
  const list = useLoad(
    () => api.pendingDoses({ patientId: patientId || undefined, from: toIso(from), to: toIso(to) }),
    [patientId, from, to],
  );
  const a = useAction();
  const [open, setOpen] = useState<{ dose: ScheduledDose; mode: 'administer' | 'omit' } | null>(null);
  const [qr, setQr] = useState('');
  const [notes, setNotes] = useState('');
  const [emergency, setEmergency] = useState(false);
  const [emergencyReason, setEmergencyReason] = useState('');
  const [reason, setReason] = useState('');
  const [errs, setErrs] = useState<Errors>({});
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string }>();

  function openFor(dose: ScheduledDose, mode: 'administer' | 'omit') {
    setOpen({ dose, mode });
    setQr('');
    setNotes('');
    setEmergency(dose.status !== 'DISPENSADA');
    setEmergencyReason('');
    setReason('');
    setErrs({});
    setMessage(undefined);
  }

  async function administer(d: ScheduledDose) {
    // Sin QR válido no se llama a la API (RF-018). El servidor aplica las reglas RN-001 a RN-006.
    const r = await submitAdminister(d.id, { scannedQrCode: qr, notes, emergency, emergencyReason });
    if (r.kind === 'invalid') {
      setErrs(r.errors);
      return;
    }
    if (r.kind === 'error') {
      setErrs({});
      setMessage({ kind: 'error', text: r.message });
      return;
    }
    setMessage({ kind: 'ok', text: 'Administración registrada y auditada correctamente.' });
    setOpen(null);
    list.reload();
  }

  async function omit(d: ScheduledDose) {
    const p = prepareOmit({ reason });
    if (!p.ok) {
      setErrs(p.errors);
      return;
    }
    setErrs({});
    if (await a.run(() => api.omitDose(d.id, p.data), 'Dosis omitida con motivo registrado.')) {
      setOpen(null);
      list.reload();
    }
  }

  const medNameFor = (d: ScheduledDose) => {
    const m = lk.prescription(d.prescriptionId)?.medicationId;
    return m ? lk.medName(m) : '—';
  };

  return (
    <Page
      title="Dosis pendientes"
      subtitle="Confirme la administración con lectura QR de pulsera o registre una omisión justificada."
    >
      <div className="toolbar">
        <Field label="Paciente">
          <select value={patientId} onChange={(e) => setPatientId(e.target.value)}>
            <option value="">Todos los pacientes</option>
            {lk.patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.fullName}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Desde">
          <input type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} />
        </Field>
        <Field label="Hasta">
          <input type="datetime-local" value={to} onChange={(e) => setTo(e.target.value)} />
        </Field>
      </div>

      <Status loading={list.loading || lk.loading} error={list.error ?? lk.error} />
      {message && <Notice kind={message.kind}>{message.text}</Notice>}
      {a.error && <Notice kind="error">{a.error}</Notice>}
      {a.ok && <Notice kind="ok">{a.ok}</Notice>}

      <Table
        rows={list.data ?? []}
        empty="No hay dosis pendientes para los filtros seleccionados."
        cols={[
          { h: 'Paciente', c: (d) => <strong>{lk.patientName(d.patientId)}</strong> },
          { h: 'Medicamento', c: (d) => medNameFor(d) },
          { h: 'Dosis', c: (d) => <span className="tabular">{d.doseMg} mg</span>, nowrap: true },
          { h: 'Programada', c: (d) => <span className="tabular">{fmtDate(d.scheduledAt)}</span>, nowrap: true },
          { h: 'Estado', c: (d) => <Badge dot>{d.status}</Badge>, nowrap: true },
          {
            h: 'Acciones',
            c: (d) => (
              <div className="actions">
                <button
                  type="button"
                  className="btn-sm"
                  onClick={() => openFor(d, 'administer')}
                >
                  <Syringe size={14} />
                  <span>{d.status === 'DISPENSADA' ? 'Administrar' : 'Emergencia'}</span>
                </button>
                <button
                  type="button"
                  className="ghost btn-sm"
                  onClick={() => openFor(d, 'omit')}
                >
                  <Ban size={14} />
                  <span>Omitir</span>
                </button>
              </div>
            ),
          },
        ]}
      />

      <Modal
        open={Boolean(open && open.mode === 'administer')}
        title="Confirmar administración de dosis"
        onClose={() => setOpen(null)}
      >
        {open && open.mode === 'administer' && (
          <div className="form">
            <div className="meta-strip">
              <div className="meta-item">
                <span className="meta-item-label">Paciente</span>
                <span className="meta-item-value">{lk.patientName(open.dose.patientId)}</span>
              </div>
              <div className="meta-item">
                <span className="meta-item-label">Medicamento</span>
                <span className="meta-item-value">{medNameFor(open.dose)}</span>
              </div>
              <div className="meta-item">
                <span className="meta-item-label">Dosis</span>
                <span className="meta-item-value tabular">{open.dose.doseMg} mg</span>
              </div>
            </div>

            {message?.kind === 'error' && <Notice kind="error">{message.text}</Notice>}

            <Field label="Código QR de pulsera del paciente" error={errs.scannedQrCode}>
              <div className="input-wrap">
                <span className="input-icon" aria-hidden="true">
                  <QrCode size={16} />
                </span>
                <input
                  autoFocus
                  value={qr}
                  onChange={(e) => setQr(e.target.value)}
                  placeholder="Escanee o ingrese el código QR (ej. SAMED-PAT-0001)"
                  aria-invalid={Boolean(errs.scannedQrCode)}
                />
              </div>
            </Field>

            <Field label="Observaciones clínicas (opcional)" error={errs.notes}>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ej. Tolerancia adecuada, vía permeable"
              />
            </Field>

            <label className="check">
              <input
                type="checkbox"
                checked={emergency}
                onChange={(e) => setEmergency(e.target.checked)}
              />
              <span>
                Modo emergencia clínica: administrar sin validación ni dispensación previas
              </span>
            </label>

            {emergency && (
              <Field
                label="Motivo clínico de emergencia (mínimo 10 caracteres)"
                error={errs.emergencyReason}
              >
                <input
                  value={emergencyReason}
                  onChange={(e) => setEmergencyReason(e.target.value)}
                  placeholder="Describa la urgencia clínica que justifica la administración"
                  aria-invalid={Boolean(errs.emergencyReason)}
                />
              </Field>
            )}

            <div className="form-actions">
              <button type="button" className="ghost" onClick={() => setOpen(null)}>
                Cancelar
              </button>
              <button type="button" onClick={() => void administer(open.dose)}>
                <Syringe size={15} />
                <span>Confirmar administración</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(open && open.mode === 'omit')}
        title="Registrar omisión de dosis"
        size="sm"
        onClose={() => setOpen(null)}
      >
        {open && open.mode === 'omit' && (
          <div className="form">
            <p className="muted">
              Paciente: <strong>{lk.patientName(open.dose.patientId)}</strong> ·{' '}
              {medNameFor(open.dose)} ({open.dose.doseMg} mg)
            </p>
            <Field label="Motivo clínico de la omisión" error={errs.reason}>
              <input
                autoFocus
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Ej. Paciente en ayuno prequirúrgico"
                aria-invalid={Boolean(errs.reason)}
              />
            </Field>
            <div className="form-actions">
              <button type="button" className="ghost" onClick={() => setOpen(null)}>
                Cancelar
              </button>
              <button type="button" className="danger" disabled={a.busy} onClick={() => void omit(open.dose)}>
                {a.busy && <span className="spinner" aria-hidden="true" />}
                <span>Confirmar omisión</span>
              </button>
            </div>
          </div>
        )}
      </Modal>
    </Page>
  );
}
