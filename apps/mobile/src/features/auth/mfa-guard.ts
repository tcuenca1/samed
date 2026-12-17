export const DEFAULT_MFA_STEPUP_TTL_MS = 15 * 60 * 1000;

export class MfaStepUpGuard {
  private verifiedUntilMs: number | null = null;

  constructor(private readonly ttlMs = DEFAULT_MFA_STEPUP_TTL_MS) {}

  isStepUpActive(nowMs = Date.now()): boolean {
    return this.verifiedUntilMs !== null && nowMs < this.verifiedUntilMs;
  }

  recordStepUp(verifiedUntilIso?: string, nowMs = Date.now()): void {
    if (verifiedUntilIso) {
      const parsed = Date.parse(verifiedUntilIso);
      if (!Number.isNaN(parsed)) {
        this.verifiedUntilMs = parsed;
        return;
      }
    }
    this.verifiedUntilMs = nowMs + this.ttlMs;
  }

  clear(): void {
    this.verifiedUntilMs = null;
  }

  static isMfaCodeFormatValid(code: string): boolean {
    return /^(\d{6}|[A-Za-z0-9]{4}-[A-Za-z0-9]{4})$/.test(code.trim());
  }

  static isMfaRequiredError(statusCode: number, code: string): boolean {
    return statusCode === 403 && code === 'MFA_REQUIRED';
  }
}
