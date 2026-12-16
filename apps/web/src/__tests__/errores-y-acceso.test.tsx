import { renderToStaticMarkup } from 'react-dom/server';
import { Route, Routes } from 'react-router-dom';
import { StaticRouter } from 'react-router-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { AuthContext, type AuthValue } from '../auth/AuthContext';
import { Protected, RequirePermiso } from '../components/Guards';
import { ApiError } from '../lib/api';
import { submitAdminister } from '../lib/administer';
import { describeError, INTERACTIONS_CODE, isInteractionsConfirmationRequired } from '../lib/errors';
import { decide } from '../lib/guard';
import { navFor } from '../lib/nav';
import type { Role } from '@samed/shared';
import type { User } from '../lib/types';

const paths = (r: Role) => navFor(r).map((i) => i.to);

function auth(user: User | null): AuthValue {
  return { user, notice: null, login: async () => {}, logout: async () => {} };
}
const user = (role: Role): User => ({ id: 'u1', username: 'x', fullName: 'Prueba', role, isActive: true, createdAt: '2026-01-01T00:00:00Z' });

function render(value: AuthValue, initial: string) {
  return renderToStaticMarkup(
    <AuthContext.Provider value={value}>
      <StaticRouter location={initial}>
        <Routes>
          <Route path="/login" element={<p>PANTALLA-LOGIN</p>} />
          <Route element={<Protected />}>
            <Route path="/lotes" element={<RequirePermiso permiso="pharmacy:batches"><p>CONTENIDO-LOTES</p></RequirePermiso>} />
          </Route>
        </Routes>
      </StaticRouter>
    </AuthContext.Provider>,
  );
}

describe('Errores de la API', () => {
  it('TC-011 mapea bloqueo (429/423) y sesión expirada (401)', () => {
    expect(describeError(new ApiError(429, 'ACCOUNT_LOCKED', 'x'), { login: true })).toContain('bloqueada');
    expect(describeError(new ApiError(423, 'ACCOUNT_LOCKED', 'x'), { login: true })).toContain('bloqueada');
    expect(describeError(new ApiError(401, 'INVALID_CREDENTIALS', 'x'), { login: true })).toBe('Usuario o contraseña incorrectos.');
    expect(describeError(new ApiError(401, 'INVALID_OR_EXPIRED_TOKEN', 'x'))).toContain('sesión expiró');
  });

  it('TC-012 detecta cuando la API exige confirmación manual de interacciones', () => {
    expect(isInteractionsConfirmationRequired(new ApiError(422, INTERACTIONS_CODE, 'x'))).toBe(true);
    expect(isInteractionsConfirmationRequired(new ApiError(422, 'OTRO', 'x'))).toBe(false);
    expect(isInteractionsConfirmationRequired(new Error('x'))).toBe(false);
  });
});

describe('Menús por rol (RF-003, solo UI)', () => {
  it('TC-013 MEDICO ve pacientes y prescripciones, no validación ni auditoría', () => {
    const p = paths('MEDICO');
    expect(p).toEqual(expect.arrayContaining(['/pacientes', '/prescripciones']));
    expect(p).not.toContain('/validacion');
    expect(p).not.toContain('/auditoria');
  });

  it('TC-014 FARMACEUTICO ve validación, catálogo, lotes y dispensación', () => {
    expect(paths('FARMACEUTICO')).toEqual(expect.arrayContaining(['/validacion', '/catalogo', '/lotes', '/dispensacion', '/alertas']));
    expect(paths('FARMACEUTICO')).not.toContain('/prescripciones');
  });

  it('TC-015 ENFERMERIA ve dosis y alertas, no validación ni lotes', () => {
    const p = paths('ENFERMERIA');
    expect(p).toEqual(expect.arrayContaining(['/dosis', '/alertas']));
    expect(p).not.toContain('/validacion');
    expect(p).not.toContain('/lotes');
  });

  it('TC-016 ADMINISTRADOR ve usuarios y admisión, sin vistas clínicas (RNF-002)', () => {
    const p = paths('ADMINISTRADOR');
    expect(p).toEqual(expect.arrayContaining(['/usuarios', '/pacientes']));
    for (const clinica of ['/prescripciones', '/validacion', '/dosis', '/dispensacion', '/alertas']) expect(p).not.toContain(clinica);
  });

  it('TC-017 AUDITOR solo ve auditoría y tablero', () => {
    expect(paths('AUDITOR')).toEqual(['/auditoria', '/tablero']);
  });
});

describe('Guardas de ruta', () => {
  it('TC-018 sin sesión redirige al inicio de sesión', () => {
    // En render de servidor <Navigate> no ejecuta la redirección: se verifica la decisión y que no se muestre contenido protegido.
    expect(decide(null, 'pharmacy:batches')).toBe('login');
    const html = render(auth(null), '/lotes');
    expect(html).not.toContain('CONTENIDO-LOTES');
    expect(html).not.toContain('Acceso denegado');
  });

  it('TC-019 con un rol sin permiso muestra "Acceso denegado"', () => {
    const html = render(auth(user('ENFERMERIA')), '/lotes');
    expect(html).toContain('Acceso denegado');
    expect(html).not.toContain('CONTENIDO-LOTES');
    expect(render(auth(user('FARMACEUTICO')), '/lotes')).toContain('CONTENIDO-LOTES');
  });
});

describe('Administración de dosis', () => {
  it('TC-020 con QR vacío no llama a la API y devuelve el error de campo', async () => {
    const call = vi.fn();
    const r = await submitAdminister('dose-1', { scannedQrCode: '', notes: '' }, call);
    expect(call).not.toHaveBeenCalled();
    expect(r.kind).toBe('invalid');
    const ok = await submitAdminister('dose-1', { scannedQrCode: 'QR-PAC-0001', notes: '' }, call.mockResolvedValue({ id: 'a1' }));
    expect(ok.kind).toBe('ok');
    expect(call).toHaveBeenCalledOnce();
  });
});
