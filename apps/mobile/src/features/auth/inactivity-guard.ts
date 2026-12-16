/**
 * Guardia de inactividad en dispositivo compartido (RF-031, RNF-111):
 * Cierra sesion automaticamente tras 5 minutos (300 000 ms) sin interaccion.
 */
export const INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000;

export class InactivityGuard {
  private lastActivityMs: number;

  constructor(
    private readonly timeoutMs: number = INACTIVITY_TIMEOUT_MS,
    nowMs: number = Date.now(),
  ) {
    this.lastActivityMs = nowMs;
  }

  recordActivity(nowMs: number = Date.now()): void {
    this.lastActivityMs = nowMs;
  }

  isExpired(nowMs: number = Date.now()): boolean {
    return nowMs - this.lastActivityMs >= this.timeoutMs;
  }

  remainingMs(nowMs: number = Date.now()): number {
    return Math.max(0, this.timeoutMs - (nowMs - this.lastActivityMs));
  }
}
