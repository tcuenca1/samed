import { tienePermiso } from '@samed/shared';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Field, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
import { useForm } from '../components/useForm';
import { api } from '../lib/api';
import { preparePatient } from '../lib/forms';

/** Admisión y búsqueda de pacientes (PN-01, RF-006, RF-023). El Administrador no ve datos clínicos (RNF-002). */
export function PatientsPage() {
  const { user } = useAuth();
  const role = user!.role;
  const canAdmit = tienePermiso(role, 'patients:admit');
  const canOpen = tienePermiso(role, 'patients:clinical');
  const [q, setQ] = useState('');
  const [term, setTerm] = useState('');
  const list = useLoad(() => api.listPatients(term || undefined), [term]);
  const f = useForm({ documentNumber: '', fullName: '', birthDate: '', ward: '', bed: '' });
  const a = useAction();

  async function admit(e: FormEvent) {
    e.preventDefault();
    const p = preparePatient(f.raw);
    if (!p.ok) { f.setErrs(p.errors); return; }
    f.setErrs({});
    const created = await a.run(() => api.createPatient(p.data));
    if (created) { f.reset(); list.reload(); }
  }

  return (
    <Page title="Pacientes">
      {canAdmit && (
        <form className="card form" onSubmit={admit} noValidate>
          <h2>Admisión</h2>
          <p className="muted">Datos sintéticos. Al admitir, el sistema genera el código QR de la pulsera.</p>
          <div className="row">
            <Field label="Documento" error={f.errs.documentNumber}><input {...f.bind('documentNumber')} /></Field>
            <Field label="Nombre completo" error={f.errs.fullName}><input {...f.bind('fullName')} /></Field>
            <Field label="Fecha de nacimiento" error={f.errs.birthDate}><input type="date" {...f.bind('birthDate')} /></Field>
            <Field label="Sala" error={f.errs.ward}><input {...f.bind('ward')} /></Field>
            <Field label="Cama" error={f.errs.bed}><input {...f.bind('bed')} /></Field>
          </div>
          <button type="submit" disabled={a.busy}>Admitir paciente</button>
          {a.error && <Notice kind="error">{a.error}</Notice>}
        </form>
      )}
      <form className="toolbar" onSubmit={(e) => { e.preventDefault(); setTerm(q.trim()); }}>
        <Field label="Buscar por nombre o identificador"><input value={q} onChange={(e) => setQ(e.target.value)} /></Field>
        <button type="submit">Buscar</button>
      </form>
      <Status loading={list.loading} error={list.error} />
      <Table rows={list.data ?? []} empty="No hay pacientes que coincidan." cols={[
        { h: 'Documento', c: (p) => p.documentNumber },
        { h: 'Nombre', c: (p) => canOpen ? <Link to={`/pacientes/${p.id}`}>{p.fullName}</Link> : p.fullName },
        { h: 'Nacimiento', c: (p) => p.birthDate },
        { h: 'Sala / cama', c: (p) => [p.ward, p.bed].filter(Boolean).join(' / ') || '—' },
        // Solo Administración imprime la pulsera; Enfermería debe escanearla, no verla (RN-005).
        ...(canAdmit ? [{ h: 'QR pulsera', c: (p: { qrCode: string }) => <code>{p.qrCode}</code> }] : []),
      ]} />
    </Page>
  );
}
