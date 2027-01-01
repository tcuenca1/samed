import { tienePermiso } from '@samed/shared';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { History, Plus } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { Badge, Field, Modal, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
import { useForm } from '../components/useForm';
import { api } from '../lib/api';
import { prepareAllergy } from '../lib/forms';
import { fmtDate } from '../lib/format';

/** Ficha clínica y alergias (PN-01, RF-007). El Médico registra; los demás roles clínicos consultan. */
export function PatientDetailPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const canWrite = tienePermiso(user!.role, 'allergies:write');
  const patient = useLoad(() => api.getPatient(id), [id]);
  const rx = useLoad(() => api.listPrescriptions({ patientId: id }), [id]);
  const f = useForm({ activeIngredient: '', severity: '', notes: '' });
  const a = useAction();
  const [allergyOpen, setAllergyOpen] = useState(false);

  async function add(e: FormEvent) {
    e.preventDefault();
    const p = prepareAllergy(f.raw);
    if (!p.ok) {
      f.setErrs(p.errors);
      return;
    }
    f.setErrs({});
    if (await a.run(() => api.createAllergy(id, p.data), 'Alergia registrada.')) {
      f.reset();
      setAllergyOpen(false);
      patient.reload();
    }
  }

  const d = patient.data;
  return (
    <Page
      title={d ? d.fullName : 'Ficha de paciente'}
      subtitle="Antecedentes de alergias y prescripciones activas del paciente."
      backTo="/pacientes"
      backLabel="Volver a Pacientes"
      actions={
        canWrite ? (
          <button type="button" onClick={() => setAllergyOpen(true)}>
            <Plus size={16} />
            <span>Registrar alergia</span>
          </button>
        ) : undefined
      }
    >
      <Status loading={patient.loading} error={patient.error} />
      {a.error && <Notice kind="error">{a.error}</Notice>}
      {a.ok && <Notice kind="ok">{a.ok}</Notice>}

      {d && (
        <>
          <div className="meta-strip">
            <div className="meta-item">
              <span className="meta-item-label">Documento</span>
              <span className="meta-item-value mono">{d.documentNumber}</span>
            </div>
            <div className="meta-item">
              <span className="meta-item-label">Nacimiento</span>
              <span className="meta-item-value tabular">{d.birthDate}</span>
            </div>
            <div className="meta-item">
              <span className="meta-item-label">Ubicación</span>
              <span className="meta-item-value">
                {[d.ward, d.bed].filter(Boolean).join(' · ') || 'Sin sala asignada'}
              </span>
            </div>
            <div className="meta-item">
              <span className="meta-item-label">Alergias</span>
              <span className="meta-item-value">
                {d.allergies.length > 0 ? (
                  <Badge tone="danger" dot>
                    {d.allergies.length} registrada(s)
                  </Badge>
                ) : (
                  <Badge tone="success">Sin alergias conocidas</Badge>
                )}
              </span>
            </div>
          </div>

          <div className="section-heading">
            <h2>Alergias</h2>
          </div>

          {d.allergies.length === 0 && d.noKnownAllergies ? (
            <Notice kind="ok">Sin alergias conocidas registradas para este paciente.</Notice>
          ) : (
            <Table
              rows={d.allergies}
              empty="Sin alergias registradas."
              cols={[
                { h: 'Principio activo', c: (x) => <strong>{x.activeIngredient}</strong> },
                {
                  h: 'Gravedad',
                  c: (x) => (x.severity ? <Badge dot>{x.severity}</Badge> : <span className="muted">—</span>),
                  nowrap: true,
                },
                { h: 'Notas', c: (x) => x.notes ?? '—' },
                { h: 'Registrada', c: (x) => <span className="tabular">{fmtDate(x.createdAt)}</span>, nowrap: true },
              ]}
            />
          )}
        </>
      )}

      <div className="section-heading">
        <h2>Prescripciones</h2>
      </div>
      <Status loading={rx.loading} error={rx.error} />
      <Table
        rows={rx.data ?? []}
        empty="Este paciente aún no registra prescripciones."
        cols={[
          { h: 'Estado', c: (p) => <Badge dot>{p.status}</Badge>, nowrap: true },
          {
            h: 'Pauta',
            c: (p) => (
              <span className="tabular">
                {p.doseMg} mg · {p.route} · cada {p.frequencyHours} h × {p.durationDays} d
              </span>
            ),
          },
          {
            h: 'Historial',
            c: (p) => (
              <Link to={`/prescripciones/${p.id}/historial`} className="btn-link-pill">
                <History size={13} />
                <span>Ver historial</span>
              </Link>
            ),
            nowrap: true,
          },
        ]}
      />

      <Modal open={allergyOpen} title="Registrar alergia clínica" size="sm" onClose={() => setAllergyOpen(false)}>
        <form className="form" onSubmit={add} noValidate>
          <Field label="Principio activo" error={f.errs.activeIngredient}>
            <input autoFocus placeholder="ej. penicilina" {...f.bind('activeIngredient')} />
          </Field>
          <Field label="Gravedad" error={f.errs.severity}>
            <select {...f.bind('severity')}>
              <option value="">Sin indicar</option>
              <option>LEVE</option>
              <option>MODERADA</option>
              <option>GRAVE</option>
            </select>
          </Field>
          <Field label="Notas clínicas" error={f.errs.notes}>
            <input placeholder="Reacción observada (opcional)" {...f.bind('notes')} />
          </Field>
          <div className="form-actions">
            <button type="button" className="ghost" onClick={() => setAllergyOpen(false)}>
              Cancelar
            </button>
            <button type="submit" disabled={a.busy}>
              {a.busy && <span className="spinner" aria-hidden="true" />}
              <span>Registrar alergia</span>
            </button>
          </div>
        </form>
      </Modal>
    </Page>
  );
}
