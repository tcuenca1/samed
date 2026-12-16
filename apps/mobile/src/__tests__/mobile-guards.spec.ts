import { OfflineGuard } from '../features/doses/offline-guard';
import { INACTIVITY_TIMEOUT_MS, InactivityGuard } from '../features/auth/inactivity-guard';

describe('Guardias moviles SAMed (RNF-015, RF-031, RNF-111)', () => {
  it('bloquea confirmacion PN-05 sin conexion y exige refresco al reconectar (RNF-015, CHK-CR3-07)', () => {
    const guard = new OfflineGuard();
    guard.updateSnapshot(
      [
        {
          id: 'd-1',
          prescriptionId: 'rx-1',
          patientId: 'p-1',
          status: 'DISPENSADA',
          doseMg: 500,
          scheduledAt: '2026-12-15T12:00:00Z',
        },
      ],
      [],
      '2026-12-15T11:55:00Z',
    );
    expect(guard.canConfirmAdministration().allowed).toBe(true);

    // Pérdida de red -> bloqueado y conserva caché solo lectura
    guard.setConnectivity(false);
    expect(guard.canConfirmAdministration().allowed).toBe(false);
    expect(guard.getSnapshot().doses).toHaveLength(1);
    expect(guard.getSnapshot().lastSyncedAt).toBe('2026-12-15T11:55:00Z');

    // Reconexión -> exige refresco antes de confirmar
    guard.setConnectivity(true);
    expect(guard.canConfirmAdministration().allowed).toBe(false);

    // Tras refresco -> vuelve a permitir confirmar
    guard.updateSnapshot([], [], '2026-12-15T12:01:00Z');
    expect(guard.canConfirmAdministration().allowed).toBe(true);
  });

  it('expira sesion exactamente a los 5 minutos de inactividad (RF-031, RNF-111)', () => {
    const t0 = 1_700_000_000_000;
    const guard = new InactivityGuard(INACTIVITY_TIMEOUT_MS, t0);
    expect(guard.isExpired(t0 + 299_999)).toBe(false);
    expect(guard.isExpired(t0 + 300_000)).toBe(true);

    guard.recordActivity(t0 + 200_000);
    expect(guard.isExpired(t0 + 499_999)).toBe(false);
    expect(guard.isExpired(t0 + 500_000)).toBe(true);
  });
});
