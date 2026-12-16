import { tienePermiso } from '@samed/shared';
import type { FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Badge, Field, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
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

  async function add(e: FormEvent) {
    e.preventDefault();
    const p = prepareAllergy(f.raw);
    if (!p.ok) { f.setErrs(p.errors); return; }
    f.setErrs({});
    if (await a.run(() => api.createAllergy(id, p.data), 'Alergia registrada.')) { f.reset(); patient.reload(); }
  }

  const d = patient.data;
  return (
    <Page title={d ? d.fullName : 'Paciente'}>
      <Status loading={patient.loading} error={patient.error} />
      {d && (
        <>
          <p>Documento {d.documentNumber} · Nacimiento {d.birthDate} · {[d.ward, d.bed].filter(Boolean).join(' / ') || 'sin sala asignada'}</p>
          <h2>Alergias</h2>
          {d.noKnownAllergies && d.allergies.length === 0 && <Notice kind="ok">Sin alergias conocidas.</Notice>}
          <Table rows={d.allergies} empty="Sin alergias registradas." cols={[
            { h: 'Principio activo', c: (x) => x.activeIngredient },
            { h: 'Gravedad', c: (x) => (x.severity ? <Badge>{x.severity}</Badge> : '—') },
            { h: 'Notas', c: (x) => x.notes ?? '—' },
            { h: 'Registrada', c: (x) => fmtDate(x.createdAt) },
          ]} />
          {canWrite && (
            <form className="card form" onSubmit={add} noValidate>
              <h3>Registrar alergia</h3>
              <div className="row">
                <Field label="Principio activo" error={f.errs.activeIngredient}><input {...f.bind('activeIngredient')} /></Field>
                <Field label="Gravedad" error={f.errs.severity}>
                  <select {...f.bind('severity')}><option value="">Sin indicar</option><option>LEVE</option><option>MODERADA</option><option>GRAVE</option></select>
                </Field>
                <Field label="Notas" error={f.errs.notes}><input {...f.bind('notes')} /></Field>
              </div>
              <button type="submit" disabled={a.busy}>Registrar</button>
              {a.error && <Notice kind="error">{a.error}</Notice>}
              {a.ok && <Notice kind="ok">{a.ok}</Notice>}
            </form>
          )}
        </>
      )}
      <h2>Prescripciones</h2>
      <Status loading={rx.loading} error={rx.error} />
      <Table rows={rx.data ?? []} empty="Sin prescripciones." cols={[
        { h: 'Estado', c: (p) => <Badge>{p.status}</Badge> },
        { h: 'Dosis', c: (p) => `${p.doseMg} mg · ${p.route} · cada ${p.frequencyHours} h × ${p.durationDays} d` },
        { h: 'Historial', c: (p) => <Link to={`/prescripciones/${p.id}/historial`}>Ver</Link> },
      ]} />
    </Page>
  );
}
