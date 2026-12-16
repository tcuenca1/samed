import { useState, type FormEvent } from 'react';
import { useLookups } from '../components/lookups';
import { Field, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
import { useForm } from '../components/useForm';
import { api } from '../lib/api';
import { prepareBatch } from '../lib/forms';

/** Lotes de farmacia (PN-03, RF-012). */
export function BatchesPage() {
  const lk = useLookups();
  const [med, setMed] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const list = useLoad(() => api.listBatches({ medicationId: med || undefined, onlyAvailable }), [med, onlyAvailable]);
  const f = useForm({ medicationId: '', lotNumber: '', quantityInitial: '', expirationDate: '' });
  const a = useAction();

  async function create(e: FormEvent) {
    e.preventDefault();
    const p = prepareBatch(f.raw);
    if (!p.ok) { f.setErrs(p.errors); return; }
    f.setErrs({});
    if (await a.run(() => api.createBatch(p.data), 'Lote registrado.')) { f.reset(); list.reload(); }
  }

  return (
    <Page title="Lotes">
      <form className="card form" onSubmit={create} noValidate>
        <h2>Registrar lote</h2>
        <div className="row">
          <Field label="Medicamento" error={f.errs.medicationId}>
            <select {...f.bind('medicationId')}><option value="">Seleccione…</option>{lk.meds.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
          </Field>
          <Field label="Número de lote" error={f.errs.lotNumber}><input {...f.bind('lotNumber')} /></Field>
          <Field label="Cantidad inicial" error={f.errs.quantityInitial}><input inputMode="numeric" {...f.bind('quantityInitial')} /></Field>
          <Field label="Vencimiento" error={f.errs.expirationDate}><input type="date" {...f.bind('expirationDate')} /></Field>
        </div>
        <button type="submit" disabled={a.busy}>Registrar</button>
        {a.error && <Notice kind="error">{a.error}</Notice>}
        {a.ok && <Notice kind="ok">{a.ok}</Notice>}
      </form>
      <div className="toolbar">
        <Field label="Medicamento">
          <select value={med} onChange={(e) => setMed(e.target.value)}><option value="">Todos</option>{lk.meds.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</select>
        </Field>
        <label className="check"><input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} /> Solo disponibles</label>
      </div>
      <Status loading={list.loading} error={list.error} />
      <Table rows={list.data ?? []} cols={[
        { h: 'Medicamento', c: (b) => lk.medName(b.medicationId) },
        { h: 'Lote', c: (b) => b.lotNumber },
        { h: 'Disponible', c: (b) => `${b.quantityAvailable} / ${b.quantityInitial}` },
        { h: 'Vence', c: (b) => b.expirationDate },
      ]} />
    </Page>
  );
}
