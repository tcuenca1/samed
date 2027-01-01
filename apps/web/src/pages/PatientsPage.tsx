import { tienePermiso } from '@samed/shared';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Search, UserPlus } from 'lucide-react';
import { useAuth } from '../auth/AuthContext';
import { Badge, Field, Modal, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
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
  const [admitOpen, setAdmitOpen] = useState(false);
  const list = useLoad(() => api.listPatients(term || undefined), [term]);
  const f = useForm({ documentNumber: '', fullName: '', birthDate: '', ward: '', bed: '' });
  const a = useAction();

  async function admit(e: FormEvent) {
    e.preventDefault();
    const p = preparePatient(f.raw);
    if (!p.ok) {
      f.setErrs(p.errors);
      return;
    }
    f.setErrs({});
    const created = await a.run(() => api.createPatient(p.data), 'Paciente admitido y pulsera QR generada.');
    if (created) {
      f.reset();
      setAdmitOpen(false);
      list.reload();
    }
  }

  return (
    <Page
      title="Pacientes"
      subtitle="Directorio hospitalario, ubicación por sala/cama y acceso a ficha clínica."
      actions={
        canAdmit ? (
          <button type="button" onClick={() => setAdmitOpen(true)}>
            <UserPlus size={16} />
            <span>Admitir paciente</span>
          </button>
        ) : undefined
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
        <Field label="Buscar por nombre o documento">
          <div className="input-wrap">
            <span className="input-icon" aria-hidden="true">
              <Search size={15} />
            </span>
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Nombre completo o identificador"
            />
          </div>
        </Field>
        <button type="submit">
          <Search size={15} />
          <span>Buscar</span>
        </button>
        {term && (
          <button
            type="button"
            className="ghost"
            onClick={() => {
              setQ('');
              setTerm('');
            }}
          >
            Limpiar
          </button>
        )}
      </form>

      <Status loading={list.loading} error={list.error} />

      <Table
        rows={list.data ?? []}
        empty="No hay pacientes que coincidan con la búsqueda."
        cols={[
          { h: 'Documento', c: (p) => <span className="mono">{p.documentNumber}</span>, nowrap: true },
          {
            h: 'Nombre',
            c: (p) =>
              canOpen ? (
                <Link to={`/pacientes/${p.id}`}>
                  <strong>{p.fullName}</strong>
                </Link>
              ) : (
                <strong>{p.fullName}</strong>
              ),
          },
          { h: 'Nacimiento', c: (p) => <span className="tabular">{p.birthDate}</span>, nowrap: true },
          {
            h: 'Sala / cama',
            c: (p) =>
              p.ward || p.bed ? (
                <Badge tone="neutral">{[p.ward, p.bed].filter(Boolean).join(' · ')}</Badge>
              ) : (
                <span className="muted">—</span>
              ),
            nowrap: true,
          },
          ...(canAdmit
            ? [{ h: 'QR pulsera', c: (p: { qrCode: string }) => <code>{p.qrCode}</code>, nowrap: true }]
            : []),
        ]}
      />

      <Modal open={admitOpen} title="Admisión de paciente" onClose={() => setAdmitOpen(false)}>
        <form className="form" onSubmit={admit} noValidate>
          <p className="muted">
            Al registrar la admisión, el sistema genera automáticamente el código QR de la pulsera.
          </p>
          <div className="row">
            <Field label="Documento" error={f.errs.documentNumber}>
              <input placeholder="ej. SYN-0010" {...f.bind('documentNumber')} />
            </Field>
            <Field label="Nombre completo" error={f.errs.fullName}>
              <input placeholder="Nombres y apellidos" {...f.bind('fullName')} />
            </Field>
            <Field label="Fecha de nacimiento" error={f.errs.birthDate}>
              <input type="date" {...f.bind('birthDate')} />
            </Field>
            <Field label="Sala" error={f.errs.ward}>
              <input placeholder="ej. Medicina Interna" {...f.bind('ward')} />
            </Field>
            <Field label="Cama" error={f.errs.bed}>
              <input placeholder="ej. C-104" {...f.bind('bed')} />
            </Field>
          </div>
          {a.error && <Notice kind="error">{a.error}</Notice>}
          <div className="form-actions">
            <button type="button" className="ghost" onClick={() => setAdmitOpen(false)}>
              Cancelar
            </button>
            <button type="submit" disabled={a.busy}>
              {a.busy && <span className="spinner" aria-hidden="true" />}
              <span>Admitir paciente</span>
            </button>
          </div>
        </form>
      </Modal>
    </Page>
  );
}
