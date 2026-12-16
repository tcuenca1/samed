import { normalizeActiveIngredient, AdministerDoseRequestSchema } from '@samed/shared';
import { InteractionsClientService } from '../src/interactions-client/interactions-client.service';

describe('Core API & Shared (CI-601, CI-604)', () => {
  it('normaliza principios activos sin tildes ni mayusculas (RN-002, CHK-CR2-02)', () => {
    expect(normalizeActiveIngredient('  Amoxicilína  ')).toBe('amoxicilina');
    expect(normalizeActiveIngredient('ÁCIDO   ACETILSALICÍLICO')).toBe('acido acetilsalicilico');
  });

  it('rechaza campos no declarados en AdministerDoseRequestSchema (CTL-008)', () => {
    const parsed = AdministerDoseRequestSchema.safeParse({
      scannedQrCode: 'SAMED-PAT-0001',
      doseMg: 9999,
    });
    expect(parsed.success).toBe(false);
  });

  it('degrada controladamente cuando el servicio externo de interacciones no responde (RF-029)', async () => {
    process.env.INTERACTIONS_SERVICE_URL = 'http://127.0.0.1:59999';
    process.env.INTERACTIONS_TIMEOUT_MS = '300';
    const client = new InteractionsClientService();
    const res = await client.checkInteractions(['warfarina', 'ibuprofeno']);
    expect(res.available).toBe(false);
    expect(res.warning).toBe('interacciones no verificadas');
  });
});
