import { ROLES_LIST } from '@samed/shared';
import { useState, type FormEvent } from 'react';
import { UserPlus } from 'lucide-react';
import { Badge, Field, Modal, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
import { useForm } from '../components/useForm';
import { api } from '../lib/api';
import { prepareUser } from '../lib/forms';
import { fmtDate } from '../lib/format';

/** Gestión de usuarios y roles (RF-004, RF-005). Solo ADMINISTRADOR. */
export function UsersPage() {
  const [role, setRole] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const list = useLoad(() => api.listUsers({ role: role || undefined }), [role]);
  const f = useForm({ username: '', password: '', fullName: '', role: 'MEDICO' });
  const a = useAction();

  async function create(e: FormEvent) {
    e.preventDefault();
    const p = prepareUser(f.raw);
    if (!p.ok) {
      f.setErrs(p.errors);
      return;
    }
    f.setErrs({});
    if (await a.run(() => api.createUser(p.data), 'Usuario creado correctamente.')) {
      f.reset();
      setCreateOpen(false);
      list.reload();
    }
  }

  return (
    <Page
      title="Usuarios y roles"
      subtitle="Administración de cuentas institucionales y permisos de acceso."
      actions={
        <button type="button" onClick={() => setCreateOpen(true)}>
          <UserPlus size={16} />
          <span>Nuevo usuario</span>
        </button>
      }
    >
      {a.error && <Notice kind="error">{a.error}</Notice>}
      {a.ok && <Notice kind="ok">{a.ok}</Notice>}

      <div className="toolbar">
        <Field label="Filtrar por rol">
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">Todos los roles</option>
            {ROLES_LIST.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </Field>
      </div>

      <Status loading={list.loading} error={list.error} />

      <Table
        rows={list.data ?? []}
        empty="No hay usuarios para este filtro."
        cols={[
          { h: 'Usuario', c: (u) => <span className="mono">{u.username}</span>, nowrap: true },
          { h: 'Nombre', c: (u) => <strong>{u.fullName}</strong> },
          { h: 'Rol', c: (u) => <Badge>{u.role}</Badge>, nowrap: true },
          {
            h: 'Estado',
            c: (u) => (
              <Badge tone={u.isActive ? 'success' : 'danger'} dot>
                {u.isActive ? 'Activo' : 'Inactivo'}
              </Badge>
            ),
            nowrap: true,
          },
          { h: 'Creado', c: (u) => <span className="tabular">{fmtDate(u.createdAt)}</span>, nowrap: true },
          {
            h: 'Acción',
            c: (u) => (
              <button
                type="button"
                className={u.isActive ? 'subtle-danger btn-sm' : 'ghost btn-sm'}
                disabled={a.busy}
                onClick={async () => {
                  await a.run(() => api.setUserStatus(u.id, !u.isActive));
                  list.reload();
                }}
              >
                {u.isActive ? 'Desactivar' : 'Activar'}
              </button>
            ),
            nowrap: true,
          },
        ]}
      />

      <Modal open={createOpen} title="Nuevo usuario institucional" onClose={() => setCreateOpen(false)}>
        <form className="form" onSubmit={create} noValidate>
          <div className="row">
            <Field label="Usuario" error={f.errs.username}>
              <input placeholder="ej. medico.guardia" {...f.bind('username')} />
            </Field>
            <Field label="Contraseña" error={f.errs.password}>
              <input type="password" autoComplete="new-password" {...f.bind('password')} />
            </Field>
            <Field label="Nombre completo" error={f.errs.fullName}>
              <input placeholder="Nombre y apellido" {...f.bind('fullName')} />
            </Field>
            <Field label="Rol" error={f.errs.role}>
              <select {...f.bind('role')}>
                {ROLES_LIST.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
            </Field>
          </div>
          <div className="form-actions">
            <button type="button" className="ghost" onClick={() => setCreateOpen(false)}>
              Cancelar
            </button>
            <button type="submit" disabled={a.busy}>
              {a.busy && <span className="spinner" aria-hidden="true" />}
              <span>Crear usuario</span>
            </button>
          </div>
        </form>
      </Modal>
    </Page>
  );
}
