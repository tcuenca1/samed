import { ExecutionContext, ForbiddenException, HttpException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuditResult, Role } from '@prisma/client';
import { MfaGuard } from '../../src/auth/guards/mfa.guard';
import { MfaService } from '../../src/auth/mfa.service';
import {
  buildOtpAuthUri,
  deriveSeedBackupCodes,
  deriveSeedMfaSecret,
  generateTotp,
  hashBackupCode,
  verifyTotp,
} from '../../src/auth/totp.util';
import { AuthenticatedUser, REQUIRE_MFA_KEY } from '../../src/common/auth/auth.types';
import { AdministrationsController } from '../../src/administrations/administrations.controller';
import { PrescriptionsController } from '../../src/prescriptions/prescriptions.controller';
import { PharmacyController } from '../../src/pharmacy/pharmacy.controller';
import { UsersController } from '../../src/users/users.controller';

function makeExecutionContext(
  handler: Function,
  user: AuthenticatedUser,
  method = 'POST',
  url = '/doses/123/administer',
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => class DummyController {},
    switchToHttp: () => ({
      getRequest: () => ({ user, method, originalUrl: url, url }),
    }),
  } as unknown as ExecutionContext;
}

describe('RFC-001 MFA Step-Up en Operaciones Críticas (TC-215..TC-224)', () => {
  const baseUser: AuthenticatedUser = {
    id: 'user-enf-1',
    username: 'enfermeria.samed',
    fullName: 'Lic. Ana Sintetica',
    role: Role.ENFERMERIA,
    tokenId: 'jti-legacy-v100-session',
    mfaEnabled: true,
    mfaVerifiedAt: null,
  };

  function createMockDeps(overrides: Partial<{
    mfaEnabled: boolean;
    mfaSecret: string | null;
    mfaBackupCodesHash: string[];
    mfaFailedAttempts: number;
    mfaLockedUntil: Date | null;
  }> = {}) {
    const secret = overrides.mfaSecret !== undefined ? overrides.mfaSecret : deriveSeedMfaSecret('enfermeria.samed');
    const backupCodes = deriveSeedBackupCodes('enfermeria.samed');
    const state = {
      id: baseUser.id,
      username: baseUser.username,
      mfaEnabled: overrides.mfaEnabled ?? true,
      mfaSecret: secret,
      mfaBackupCodesHash: overrides.mfaBackupCodesHash ?? backupCodes.map(hashBackupCode),
      mfaFailedAttempts: overrides.mfaFailedAttempts ?? 0,
      mfaLockedUntil: overrides.mfaLockedUntil ?? null,
      sessionMfaVerifiedAt: null as Date | null,
      audits: [] as Array<Record<string, unknown>>,
    };

    const prisma: Record<string, unknown> = {
      user: {
        findUnique: jest.fn(async () => ({ ...state })),
        update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          Object.assign(state, data);
          return { ...state };
        }),
      },
      refreshToken: {
        updateMany: jest.fn(async ({ data }: { data: { mfaVerifiedAt?: Date } }) => {
          if (data.mfaVerifiedAt) state.sessionMfaVerifiedAt = data.mfaVerifiedAt;
          return { count: 1 };
        }),
      },
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>): Promise<unknown> => fn(prisma)),
    };

    const auditRepo = {
      createIndependent: jest.fn(async (entry: Record<string, unknown>) => {
        state.audits.push(entry);
        return entry;
      }),
      createInTransaction: jest.fn(async (_tx: unknown, entry: Record<string, unknown>) => {
        state.audits.push(entry);
        return entry;
      }),
    };

    const mfaService = new MfaService(prisma as never, auditRepo as never);
    const reflector = new Reflector();
    const mfaGuard = new MfaGuard(reflector, mfaService, auditRepo as never);

    return { state, backupCodes, prisma, auditRepo, mfaService, mfaGuard };
  }

  it('TC-215: TOTP RFC 6238 local genera y valida códigos de 6 dígitos con ventana ±1 y 0 dependencias externas', () => {
    const secret = deriveSeedMfaSecret('enfermeria.samed');
    const t = 1_765_900_000_000;
    const currentCode = generateTotp(secret, t, 0);
    const prevCode = generateTotp(secret, t, -1);
    const nextCode = generateTotp(secret, t, 1);
    const staleCode = generateTotp(secret, t, -3);

    expect(currentCode).toMatch(/^\d{6}$/);
    expect(verifyTotp(secret, currentCode, t)).toBe(true);
    expect(verifyTotp(secret, prevCode, t)).toBe(true);
    expect(verifyTotp(secret, nextCode, t)).toBe(true);
    expect(verifyTotp(secret, staleCode, t)).toBe(false);
    expect(buildOtpAuthUri('enfermeria.samed', secret)).toContain('otpauth://totp/SAMed%3Aenfermeria.samed');
  });

  it('TC-216: Sesiones existentes v1.0.0 (mfaVerifiedAt=null) siguen operando en rutas no críticas y reciben 403 MFA_REQUIRED en críticas sin revocar sesión', async () => {
    const { mfaGuard, state } = createMockDeps();

    // Ruta no crítica: GET /doses/pending -> permitida sin step-up
    const nonCriticalCtx = makeExecutionContext(
      AdministrationsController.prototype.listPending,
      baseUser,
      'GET',
      '/doses/pending',
    );
    await expect(mfaGuard.canActivate(nonCriticalCtx)).resolves.toBe(true);

    // Ruta crítica: POST /doses/:doseId/administer -> 403 MFA_REQUIRED auditado
    const criticalCtx = makeExecutionContext(
      AdministrationsController.prototype.administer,
      baseUser,
      'POST',
      '/doses/d1/administer',
    );
    await expect(mfaGuard.canActivate(criticalCtx)).rejects.toThrow(ForbiddenException);
    expect(state.audits).toHaveLength(1);
    expect(state.audits[0].action).toBe('MFA_STEPUP_REQUIRED');
    expect(state.audits[0].result).toBe(AuditResult.BLOQUEADO);
  });

  it('TC-217: Las 5 operaciones críticas transversales (6 endpoints) están decoradas con @RequireMfa()', () => {
    const reflector = new Reflector();
    const criticalHandlers = [
      AdministrationsController.prototype.administer,
      PrescriptionsController.prototype.validate,
      PrescriptionsController.prototype.suspend,
      PharmacyController.prototype.dispenseDose,
      UsersController.prototype.create,
      UsersController.prototype.updateStatus,
    ];
    for (const handler of criticalHandlers) {
      expect(reflector.get<boolean>(REQUIRE_MFA_KEY, handler)).toBe(true);
    }

    // Rutas de lectura no deben exigir MFA (compatibilidad sesiones + disponibilidad)
    expect(reflector.get<boolean>(REQUIRE_MFA_KEY, AdministrationsController.prototype.listPending)).toBeUndefined();
    expect(reflector.get<boolean>(REQUIRE_MFA_KEY, PrescriptionsController.prototype.list)).toBeUndefined();
    expect(reflector.get<boolean>(REQUIRE_MFA_KEY, UsersController.prototype.list)).toBeUndefined();
  });

  it('TC-218: Step-up con TOTP válido eleva la misma sesión 15 min y permite operaciones críticas (STD y emergencia RF-034)', async () => {
    const { mfaService, mfaGuard, state } = createMockDeps();
    const code = generateTotp(state.mfaSecret!);

    const res = await mfaService.verifyStepUp(baseUser, code);
    expect(res.stepUpActive).toBe(true);
    expect(res.method).toBe('TOTP');
    expect(state.sessionMfaVerifiedAt).toBeInstanceOf(Date);
    expect(state.audits[0].action).toBe('AUTH_MFA_VERIFY');
    expect(state.audits[0].result).toBe(AuditResult.EXITO);

    const elevatedUser: AuthenticatedUser = {
      ...baseUser,
      mfaVerifiedAt: state.sessionMfaVerifiedAt,
    };
    const criticalCtx = makeExecutionContext(
      AdministrationsController.prototype.administer,
      elevatedUser,
    );
    await expect(mfaGuard.canActivate(criticalCtx)).resolves.toBe(true);
  });

  it('TC-219 y TC-220: Código de respaldo de un solo uso eleva la sesión y se invalida inmediatamente al reutilizarse', async () => {
    const { mfaService, backupCodes, state } = createMockDeps();
    const firstBackup = backupCodes[0];

    const res = await mfaService.verifyStepUp(baseUser, firstBackup);
    expect(res.stepUpActive).toBe(true);
    expect(res.method).toBe('BACKUP_CODE');
    expect(res.backupCodesRemaining).toBe(4);
    expect(state.mfaBackupCodesHash).toHaveLength(4);

    // Reutilizar el mismo código de respaldo debe ser rechazado
    await expect(mfaService.verifyStepUp(baseUser, firstBackup)).rejects.toThrow(UnauthorizedException);
  });

  it('TC-221 y TC-222: 5 intentos MFA fallidos bloquean la verificación por 15 min (429 MFA_LOCKED) con auditoría', async () => {
    const { mfaService, state } = createMockDeps();

    for (let i = 1; i <= 4; i++) {
      await expect(mfaService.verifyStepUp(baseUser, '000000')).rejects.toThrow(UnauthorizedException);
    }
    expect(state.mfaFailedAttempts).toBe(4);
    expect(state.mfaLockedUntil).toBeNull();

    // 5to intento -> 429 MFA_LOCKED
    await expect(mfaService.verifyStepUp(baseUser, '000000')).rejects.toThrow(HttpException);
    expect(state.mfaFailedAttempts).toBe(5);
    expect(state.mfaLockedUntil).toBeInstanceOf(Date);
    expect(state.audits[state.audits.length - 1].action).toBe('AUTH_MFA_LOCKOUT');
  });

  it('TC-223: Expiración de ventana step-up (> 15 min) vuelve a exigir MFA sin revocar la sesión', async () => {
    const { mfaGuard } = createMockDeps();
    const expiredStepUpUser: AuthenticatedUser = {
      ...baseUser,
      mfaVerifiedAt: new Date(Date.now() - 16 * 60 * 1000),
    };
    const criticalCtx = makeExecutionContext(
      PharmacyController.prototype.dispenseDose,
      expiredStepUpUser,
      'POST',
      '/pharmacy/doses/d1/dispense',
    );
    await expect(mfaGuard.canActivate(criticalCtx)).rejects.toThrow(ForbiddenException);
  });

  it('TC-224: Flujo enroll + confirm habilita MFA y eleva la sesión actual', async () => {
    const { mfaService, state } = createMockDeps({ mfaEnabled: false, mfaSecret: null, mfaBackupCodesHash: [] });
    const enrolled = await mfaService.enroll(baseUser);
    expect(enrolled.secret.length).toBeGreaterThanOrEqual(16);
    expect(enrolled.backupCodes).toHaveLength(5);

    const validTotp = generateTotp(enrolled.secret);
    const confirmed = await mfaService.confirm(baseUser, validTotp);
    expect(confirmed.mfaEnabled).toBe(true);
    expect(state.mfaEnabled).toBe(true);
    expect(state.sessionMfaVerifiedAt).toBeInstanceOf(Date);
  });
});
