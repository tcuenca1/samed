import { useState, type FormEvent } from 'react';
import { Field, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
import { useForm } from '../components/useForm';
import { api } from '../lib/api';
import { prepareMedication } from '../lib/forms';

/** Catálogo de medicamentos (RF-033). Alta solo para Farmacia. */
export function CatalogPage() {
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const list = useLoad(() => api.listMedications(term || undefined), [term]);
  const f = useForm({ code: '', name: '', activeIngredient: '', maxDailyDoseMg: '', unit: 'mg' });
  const a = useAction();

  async function create(e: FormEvent) {
    e.preventDefault();
    const p = prepareMedication(f.raw);
    if (!p.ok) { f.setErrs(p.errors); return; }
    f.setErrs({});
    if (await a.run(() => api.createMedication(p.data), 'Medicamento agregado al catálogo.')) { f.reset(); list.reload(); }
  }

  return (
    <Page title="Catálogo de medicamentos">
      <form className="card form" onSubmit={create} noValidate>
        <h2>Nuevo medicamento</h2>
        <div className="row">
          <Field label="Código" error={f.errs.code}><input {...f.bind('code')} /></Field>
          <Field label="Nombre" error={f.errs.name}><input {...f.bind('name')} /></Field>
          <Field label="Principio activo" error={f.errs.activeIngredient}><input {...f.bind('activeIngredient')} /></Field>
          <Field label="Dosis diaria máxima (mg)" error={f.errs.maxDailyDoseMg}><input inputMode="decimal" {...f.bind('maxDailyDoseMg')} /></Field>
          <Field label="Unidad" error={f.errs.unit}><input {...f.bind('unit')} /></Field>
        </div>
        <button type="submit" disabled={a.busy}>Agregar</button>
        {a.error && <Notice kind="error">{a.error}</Notice>}
        {a.ok && <Notice kind="ok">{a.ok}</Notice>}
      </form>
      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); setTerm(q.trim()); }}>
        <Field label="Buscar"><input value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <button type="submit">Buscar</button>
      </form>
      <Status loading={list.loading} error={list.error} />
      <Table rows={list.data ?? []} cols={[
        { h: 'Código', c: (m) => m.code },
        { h: 'Nombre', c: (m) => m.name },
        { h: 'Principio activo', c: (m) => m.activeIngredient },
        { h: 'Dosis diaria máx.', c: (m) => `${m.maxDailyDoseMg} ${m.unit}` },
      ]} />
    </Page>
  );
}
