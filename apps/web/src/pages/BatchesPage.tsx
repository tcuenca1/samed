import { useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { useLookups } from '../components/lookups';
import { Badge, Field, Modal, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
import { useForm } from '../components/useForm';
import { api } from '../lib/api';
import { prepareBatch } from '../lib/forms';

/** Lotes de farmacia (PN-03, RF-012). */
export function BatchesPage() {
  const lk = useLookups();
  const [med, setMed] = useState('');
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const list = useLoad(() => api.listBatches({ medicationId: med || undefined, onlyAvailable }), [med, onlyAvailable]);
  const f = useForm({ medicationId: '', lotNumber: '', quantityInitial: '', expirationDate: '' });
  const a = useAction();

  async function create(e: FormEvent) {
    e.preventDefault();
    const p = prepareBatch(f.raw);
    if (!p.ok) {
      f.setErrs(p.errors);
      return;
    }
    f.setErrs({});
    if (await a.run(() => api.createBatch(p.data), 'Lote registrado.')) {
      f.reset();
      setCreateOpen(false);
      list.reload();
    }
  }

  return (
    <Page
      title="Lotes de farmacia"
      subtitle="Control de stock disponible y fechas de caducidad por lote."
      actions={
        <button type="button" onClick={() => setCreateOpen(true)}>
          <Plus size={16} />
          <span>Registrar lote</span>
        </button>
      }
    >
      {a.error && <Notice kind="error">{a.error}</Notice>}
      {a.ok && <Notice kind="ok">{a.ok}</Notice>}

      <div className="toolbar">
        <Field label="Medicamento">
          <select value={med} onChange={(e) => setMed(e.target.value)}>
            <option value="">Todos los medicamentos</option>
            {lk.meds.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </Field>
        <label className="check" style={{ paddingBottom: '0.55rem' }}>
          <input
            type="checkbox"
            checked={onlyAvailable}
            onChange={(e) => setOnlyAvailable(e.target.checked)}
          />
          <span>Solo disponibles</span>
        </label>
      </div>

      <Status loading={list.loading} error={list.error} />

      <Table
        rows={list.data ?? []}
        empty="No hay lotes registrados para este filtro."
        cols={[
          { h: 'Medicamento', c: (b) => <strong>{lk.medName(b.medicationId)}</strong> },
          { h: 'Lote', c: (b) => <code>{b.lotNumber}</code>, nowrap: true },
          {
            h: 'Disponible',
            c: (b) => (
              <Badge tone={b.quantityAvailable > 0 ? 'success' : 'danger'}>
                <span className="tabular">
                  {b.quantityAvailable} / {b.quantityInitial}
                </span>
              </Badge>
            ),
            nowrap: true,
          },
          { h: 'Vence', c: (b) => <span className="tabular">{b.expirationDate}</span>, nowrap: true },
        ]}
      />

      <Modal open={createOpen} title="Registrar nuevo lote" onClose={() => setCreateOpen(false)}>
        <form className="form" onSubmit={create} noValidate>
          <div className="row">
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
            <Field label="Número de lote" error={f.errs.lotNumber}>
              <input placeholder="ej. LOT-2027-01" {...f.bind('lotNumber')} />
            </Field>
            <Field label="Cantidad inicial" error={f.errs.quantityInitial}>
              <input inputMode="numeric" placeholder="100" {...f.bind('quantityInitial')} />
            </Field>
            <Field label="Vencimiento" error={f.errs.expirationDate}>
              <input type="date" {...f.bind('expirationDate')} />
            </Field>
          </div>
          <div className="form-actions">
            <button type="button" className="ghost" onClick={() => setCreateOpen(false)}>
              Cancelar
            </button>
            <button type="submit" disabled={a.busy}>
              {a.busy && <span className="spinner" aria-hidden="true" />}
              <span>Registrar lote</span>
            </button>
          </div>
        </form>
      </Modal>
    </Page>
  );
}
