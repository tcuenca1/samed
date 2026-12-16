import type { AlertItem, PendingDoseItem } from '../../services/api';

export interface OfflineSnapshot {
  doses: PendingDoseItem[];
  alerts: AlertItem[];
  lastSyncedAt: string | null;
}

/**
 * Contrato cliente offline (RNF-015, CTL-015, CHK-CR3-07):
 * - Sin conexion: cache estrictamente solo lectura con marca lastSyncedAt.
 * - Bloquea confirmacion de administracion PN-05 cuando isOnline === false.
 * - Al reconectar exige refresco de GET /doses/pending antes de confirmar.
 */
export class OfflineGuard {
  private isOnline = true;
  private requiresRefreshAfterReconnect = false;
  private snapshot: OfflineSnapshot = {
    doses: [],
    alerts: [],
    lastSyncedAt: null,
  };

  setConnectivity(online: boolean): void {
    if (!this.isOnline && online) {
      this.requiresRefreshAfterReconnect = true;
    }
    this.isOnline = online;
  }

  updateSnapshot(doses: PendingDoseItem[], alerts: AlertItem[], syncedAtIso?: string): void {
    this.snapshot = {
      doses: [...doses],
      alerts: [...alerts],
      lastSyncedAt: syncedAtIso ?? new Date().toISOString(),
    };
    this.requiresRefreshAfterReconnect = false;
  }

  getSnapshot(): OfflineSnapshot {
    return {
      doses: [...this.snapshot.doses],
      alerts: [...this.snapshot.alerts],
      lastSyncedAt: this.snapshot.lastSyncedAt,
    };
  }

  canConfirmAdministration(): { allowed: boolean; reason?: string } {
    if (!this.isOnline) {
      return {
        allowed: false,
        reason: 'Sin conexion: la confirmacion de dosis PN-05 esta bloqueada (RNF-015).',
      };
    }
    if (this.requiresRefreshAfterReconnect) {
      return {
        allowed: false,
        reason: 'Conexion restablecida: actualice las dosis pendientes antes de confirmar.',
      };
    }
    return { allowed: true };
  }

  getIsOnline(): boolean {
    return this.isOnline;
  }
}
