import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { api, ApiError, setMfaRequiredHandler, setToken } from '../lib/api';
import { MfaStepUpModal } from '../components/MfaStepUpModal';

describe('Step-up MFA transparente en App Web (RFC-001, RF-037)', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    setToken('jwt-v1-compatible');
    setMfaRequiredHandler(null);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    setToken(null);
    setMfaRequiredHandler(null);
  });

  it('reintenta automaticamente una operacion critica tras 403 MFA_REQUIRED sin cerrar sesion', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ code: 'MFA_REQUIRED', message: 'Requiere MFA vigente.' }),
          { status: 403, headers: { 'Content-Type': 'application/json' } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ id: 'adm-1', scheduledDoseId: 'dose-1', doseMg: 500 }),
          { status: 201, headers: { 'Content-Type': 'application/json' } },
        ),
      );
    globalThis.fetch = fetchMock as typeof fetch;

    const handler = vi.fn().mockResolvedValue(true);
    setMfaRequiredHandler(handler);

    const res = await api.administerDose('dose-1', { scannedQrCode: 'SAMED-PAT-0002' });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(res.id).toBe('adm-1');
  });

  it('propaga ApiError 403 MFA_REQUIRED cuando el usuario cancela el modal step-up', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      new Response(
        JSON.stringify({ code: 'MFA_REQUIRED', message: 'Requiere MFA vigente.' }),
        { status: 403, headers: { 'Content-Type': 'application/json' } },
      ),
    );
    globalThis.fetch = fetchMock as typeof fetch;

    const handler = vi.fn().mockResolvedValue(false);
    setMfaRequiredHandler(handler);

    await expect(
      api.administerDose('dose-1', { scannedQrCode: 'SAMED-PAT-0002' }),
    ).rejects.toMatchObject({ status: 403, code: 'MFA_REQUIRED' } satisfies Partial<ApiError>);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('renderiza MfaStepUpModal accesible cuando esta abierto y vacio cuando esta cerrado', () => {
    const closedHtml = renderToStaticMarkup(
      <MfaStepUpModal open={false} onSuccess={() => undefined} onCancel={() => undefined} />,
    );
    expect(closedHtml).toBe('');

    const openHtml = renderToStaticMarkup(
      <MfaStepUpModal open={true} onSuccess={() => undefined} onCancel={() => undefined} />,
    );
    expect(openHtml).toContain('role="dialog"');
    expect(openHtml).toContain('Verificación MFA requerida (RFC-001)');
    expect(openHtml).toContain('123456 o ABCD-1234');
  });
});
