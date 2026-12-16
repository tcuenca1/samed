import { ApiError } from './api';

/** Código con el que la API pide confirmar la revisión manual de interacciones (RF-029). */
export const INTERACTIONS_CODE = 'INTERACTIONS_UNAVAILABLE_CONFIRMATION_REQUIRED';

export function isInteractionsConfirmationRequired(e: unknown): boolean {
  return e instanceof ApiError && e.code === INTERACTIONS_CODE;
}

/** Convierte un error de la API en un mensaje claro para el usuario, sin detalles internos (RF-019). */
export function describeError(e: unknown, ctx: { login?: boolean } = {}): string {
  if (!(e instanceof ApiError)) return 'Ocurrió un error inesperado.';
  switch (e.status) {
    case 0: return e.message;
    case 423:
    case 429: return 'Cuenta bloqueada temporalmente por intentos fallidos. Espere e intente de nuevo más tarde.'; // RF-030
    case 401: return ctx.login ? 'Usuario o contraseña incorrectos.' : 'Su sesión expiró. Inicie sesión de nuevo.'; // RF-001, RF-036
    case 403: return e.message || 'No tiene permiso para esta operación.';
    case 404: return 'No se encontró el recurso solicitado.';
    default:
      if (e.status >= 500) return `Error del servidor.${e.errorId ? ` Identificador: ${e.errorId}.` : ''}`;
      return e.message || 'La operación no se pudo completar.';
  }
}
