import { useState, type FormEvent } from 'react';
import { Plus, Search } from 'lucide-react';
import { Field, Modal, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
import { useForm } from '../components/useForm';
import { api } from '../lib/api';
import { prepareMedication } from '../lib/forms';

/** Catálogo de medicamentos (RF-033). Alta solo para Farmacia. */
export function CatalogPage() {
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const list = useLoad(() => api.listMedications(term || undefined), [term]);
  const f = useForm({ code: '', name: '', activeIngredient: '', maxDailyDoseMg: '', unit: 'mg' });
  const a = useAction();

  async function create(e: FormEvent) {
    e.preventDefault();
    const p = prepareMedication(f.raw);
    if (!p.ok) {
      f.setErrs(p.errors);
      return;
    }
    f.setErrs({});
    if (await a.run(() => api.createMedication(p.data), 'Medicamento agregado al catálogo.')) {
      f.reset();
      setCreateOpen(false);
      list.reload();
    }
  }

  return (
    <Page
      title="Catálogo de medicamentos"
      subtitle="Principios activos y límites diarios máximos de dosificación."
      actions={
        <button type="button" onClick={() => setCreateOpen(true)}>
          <Plus size={16} />
          <span>Nuevo medicamento</span>
        </button>
      }
    >
      {a.error && <Notice kind="error">{a.error}</Notice>}
      {a.ok && <Notice kind="ok">{a.ok}</Notice>}

      <form
        className="toolbar"
        onSubmit={(e) => {
          e.preventDefault();
          setTerm(q.trim());
        }}
      >
        <Field label="Buscar medicamento o principio activo">
          <div className="input-wrap">
            <span className="input-icon" aria-hidden="true">
              <Search size={15} />
            </span>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre, código o principio activo" />
          </div>
        </Field>
        <button type="submit">
          <Search size={15} />
          <span>Buscar</span>
        </button>
      </form>

      <Status loading={list.loading} error={list.error} />

      <Table
        rows={list.data ?? []}
        empty="No se encontraron medicamentos."
        cols={[
          { h: 'Código', c: (m) => <code>{m.code}</code>, nowrap: true },
          { h: 'Nombre', c: (m) => <strong>{m.name}</strong> },
          { h: 'Principio activo', c: (m) => m.activeIngredient },
          { h: 'Dosis diaria máx.', c: (m) => <span className="tabular">{m.maxDailyDoseMg} {m.unit}</span>, nowrap: true },
        ]}
      />

      <Modal open={createOpen} title="Nuevo medicamento" onClose={() => setCreateOpen(false)}>
        <form className="form" onSubmit={create} noValidate>
          <div className="row">
            <Field label="Código" error={f.errs.code}>
              <input placeholder="ej. MED-PAR-500" {...f.bind('code')} />
            </Field>
            <Field label="Nombre" error={f.errs.name}>
              <input placeholder="Paracetamol 500 mg" {...f.bind('name')} />
            </Field>
            <Field label="Principio activo" error={f.errs.activeIngredient}>
              <input placeholder="paracetamol" {...f.bind('activeIngredient')} />
            </Field>
            <Field label="Dosis diaria máxima (mg)" error={f.errs.maxDailyDoseMg}>
              <input inputMode="decimal" placeholder="4000" {...f.bind('maxDailyDoseMg')} />
            </Field>
            <Field label="Unidad" error={f.errs.unit}>
              <input {...f.bind('unit')} />
            </Field>
          </div>
          <div className="form-actions">
            <button type="button" className="ghost" onClick={() => setCreateOpen(false)}>
              Cancelar
            </button>
            <button type="submit" disabled={a.busy}>
              {a.busy && <span className="spinner" aria-hidden="true" />}
              <span>Agregar medicamento</span>
            </button>
          </div>
        </form>
      </Modal>
    </Page>
  );
}
