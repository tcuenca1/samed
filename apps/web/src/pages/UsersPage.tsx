import { ROLES_LIST } from '@samed/shared';
import { useState, type FormEvent } from 'react';
import { Badge, Field, Notice, Page, Status, Table, useAction, useLoad } from '../components/ui';
import { useForm } from '../components/useForm';
import { api } from '../lib/api';
import { prepareUser } from '../lib/forms';
import { fmtDate } from '../lib/format';

/** Gestión de usuarios y roles (RF-004, RF-005). Solo ADMINISTRADOR. */
export function UsersPage() {
  const [role, setRole] = useState('');
  const list = useLoad(() => api.listUsers({ role: role || undefined }), [role]);
  const f = useForm({ username: '', password: '', fullName: '', role: 'MEDICO' });
  const a = useAction();

  async function create(e: FormEvent) {
    e.preventDefault();
    const p = prepareUser(f.raw);
    if (!p.ok) { f.setErrs(p.errors); return; }
    f.setErrs({});
    if (await a.run(() => api.createUser(p.data), 'Usuario creado.')) { f.reset(); list.reload(); }
  }

  return (
    <Page title="Usuarios">
      <form className="card form" onSubmit={create} noValidate>
        <h2>Nuevo usuario</h2>
        <div className="row">
          <Field label="Usuario" error={f.errs.username}><input {...f.bind('username')} /></Field>
          <Field label="Contraseña" error={f.errs.password}><input type="password" autoComplete="new-password" {...f.bind('password')} /></Field>
          <Field label="Nombre completo" error={f.errs.fullName}><input {...f.bind('fullName')} /></Field>
          <Field label="Rol" error={f.errs.role}>
            <select {...f.bind('role')}>{ROLES_LIST.map((r) => <option key={r}>{r}</option>)}</select>
          </Field>
        </div>
        <button type="submit" disabled={a.busy}>Crear usuario</button>
        {a.error && <Notice kind="error">{a.error}</Notice>}
        {a.ok && <Notice kind="ok">{a.ok}</Notice>}
      </form>
      <div className="toolbar">
        <Field label="Filtrar por rol">
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="">Todos</option>
            {ROLES_LIST.map((r) => <option key={r}>{r}</option>)}
          </select>
        </Field>
      </div>
      <Status loading={list.loading} error={list.error} />
      <Table rows={list.data ?? []} cols={[
        { h: 'Usuario', c: (u) => u.username },
        { h: 'Nombre', c: (u) => u.fullName },
        { h: 'Rol', c: (u) => <Badge>{u.role}</Badge> },
        { h: 'Estado', c: (u) => (u.isActive ? 'Activo' : 'Inactivo') },
        { h: 'Creado', c: (u) => fmtDate(u.createdAt) },
        { h: 'Acción', c: (u) => (
          <button type="button" className="ghost" disabled={a.busy}
            onClick={async () => { await a.run(() => api.setUserStatus(u.id, !u.isActive)); list.reload(); }}>
            {u.isActive ? 'Desactivar' : 'Activar'}
          </button>) },
      ]} />
    </Page>
  );
}
