import { ExecutionContext, ForbiddenException, HttpStatus, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { AuthService } from '../../src/auth/auth.service';
import { RolesGuard } from '../../src/auth/guards/roles.guard';
import { JwtAuthGuard } from '../../src/auth/guards/jwt-auth.guard';

function createMockPrisma(initialUser: Record<string, unknown>) {
  const userState = { ...initialUser };
  const sessions = new Map<string, { userId: string; tokenHash: string; expiresAt: Date; revokedAt: Date | null }>();

  const txClient = {
    user: {
      update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        Object.assign(userState, data);
        return userState;
      }),
    },
    refreshToken: {
      create: jest.fn(async ({ data }: { data: { userId: string; tokenHash: string; expiresAt: Date } }) => {
        const rec = { ...data, revokedAt: null };
        sessions.set(data.tokenHash, rec);
        return rec;
      }),
    },
    auditLog: {
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => ({ id: 'aud-1', ...data })),
    },
  };

  return {
    userState,
    sessions,
    prisma: {
      user: {
        findUnique: jest.fn(async ({ where }: { where: { username?: string; id?: string } }) => {
          if (where.username && where.username === userState.username) return { ...userState };
          if (where.id && where.id === userState.id) return { ...userState };
          return null;
        }),
        update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          Object.assign(userState, data);
          return { ...userState };
        }),
      },
      refreshToken: {
        findUnique: jest.fn(async ({ where }: { where: { tokenHash: string } }) => {
          const rec = sessions.get(where.tokenHash);
          if (!rec) return null;
          return { ...rec, user: { ...userState } };
        }),
        updateMany: jest.fn(async ({ where, data }: { where: { tokenHash: string }; data: { revokedAt: Date } }) => {
          const rec = sessions.get(where.tokenHash);
          if (rec) rec.revokedAt = data.revokedAt;
          return { count: rec ? 1 : 0 };
        }),
      },
      $transaction: jest.fn(async (cb: (tx: typeof txClient) => Promise<unknown>) => cb(txClient)),
    },
  };
}

describe('Seguridad Auth y RBAC en servidor (TC-201..208)', () => {
  let passwordHash: string;

  beforeAll(async () => {
    passwordHash = await bcrypt.hash('Samed2026!', 10);
  });

  it('TC-201/202: login valido emite JWT 30 min (1800 s) y rechaza contrasena invalida (401)', async () => {
    const mock = createMockPrisma({
      id: 'u-enf-1',
      username: 'enfermeria.samed',
      fullName: 'Lic. Ana Sintetica',
      role: Role.ENFERMERIA,
      passwordHash,
      isActive: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      createdAt: new Date(),
    });
    const auditRepo = {
      createIndependent: jest.fn(async () => ({})),
      createInTransaction: jest.fn(async () => ({})),
    };
    const authService = new AuthService(mock.prisma as never, auditRepo as never);

    await expect(
      authService.login({ username: 'enfermeria.samed', password: 'WrongPassword1!' }),
    ).rejects.toThrow(UnauthorizedException);

    const res = await authService.login({ username: 'enfermeria.samed', password: 'Samed2026!' });
    expect(res.expiresInSeconds).toBe(1800);
    expect(res.accessToken).toBeTruthy();
    expect(res.user.role).toBe(Role.ENFERMERIA);
  });

  it('TC-203: bloquea cuenta 15 min con HTTP 429 tras 5 intentos fallidos consecutivos (RF-030, RNF-104)', async () => {
    const mock = createMockPrisma({
      id: 'u-med-1',
      username: 'medico.samed',
      fullName: 'Dra. Elena',
      role: Role.MEDICO,
      passwordHash,
      isActive: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      createdAt: new Date(),
    });
    const auditRepo = {
      createIndependent: jest.fn(async () => ({})),
      createInTransaction: jest.fn(async () => ({})),
    };
    const authService = new AuthService(mock.prisma as never, auditRepo as never);

    for (let i = 0; i < 4; i++) {
      await expect(
        authService.login({ username: 'medico.samed', password: 'BadPassword9!' }),
      ).rejects.toThrow(UnauthorizedException);
    }

    try {
      await authService.login({ username: 'medico.samed', password: 'BadPassword9!' });
      fail('Debio lanzar 429 en el quinto fallo');
    } catch (err: unknown) {
      const httpErr = err as { getStatus: () => number };
      expect(httpErr.getStatus()).toBe(HttpStatus.TOO_MANY_REQUESTS);
    }

    expect(mock.userState.lockedUntil).toBeInstanceOf(Date);
    expect(auditRepo.createIndependent).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'AUTH_LOCKOUT', result: 'BLOQUEADO' }),
    );
  });

  it('TC-204: revocacion inmediata de token en logout impide reutilizar JWT (RF-002)', async () => {
    const mock = createMockPrisma({
      id: 'u-far-1',
      username: 'farmacia.samed',
      fullName: 'QF. Carlos',
      role: Role.FARMACEUTICO,
      passwordHash,
      isActive: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      createdAt: new Date(),
    });
    const auditRepo = {
      createIndependent: jest.fn(async () => ({})),
      createInTransaction: jest.fn(async () => ({})),
    };
    const authService = new AuthService(mock.prisma as never, auditRepo as never);

    const { accessToken } = await authService.login({
      username: 'farmacia.samed',
      password: 'Samed2026!',
    });

    const verified = await authService.verifyAccessToken(accessToken);
    await authService.logout(verified);

    await expect(authService.verifyAccessToken(accessToken)).rejects.toThrow(UnauthorizedException);
  });

  it('TC-205: usuario desactivado no puede usar sesion existente (RF-005)', async () => {
    const mock = createMockPrisma({
      id: 'u-enf-2',
      username: 'enfermeria2',
      fullName: 'Enf. Dos',
      role: Role.ENFERMERIA,
      passwordHash,
      isActive: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      createdAt: new Date(),
    });
    const auditRepo = {
      createIndependent: jest.fn(async () => ({})),
      createInTransaction: jest.fn(async () => ({})),
    };
    const authService = new AuthService(mock.prisma as never, auditRepo as never);

    const { accessToken } = await authService.login({
      username: 'enfermeria2',
      password: 'Samed2026!',
    });
    mock.userState.isActive = false;

    await expect(authService.verifyAccessToken(accessToken)).rejects.toThrow(UnauthorizedException);
  });

  it('TC-206: JwtAuthGuard rechaza peticion sin cabecera Bearer con 401', async () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) } as unknown as Reflector;
    const guard = new JwtAuthGuard(reflector, {} as AuthService);
    const ctx = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('TC-207/208: RolesGuard bloquea con 403 a ADMINISTRADOR en datos clinicos (RNF-108) y a roles no permitidos con auditoria (RF-035)', async () => {
    const auditRepo = { createIndependent: jest.fn(async () => ({})) };
    const reflector = {
      getAllAndOverride: jest.fn((key: string) => {
        if (key === 'samed_is_public') return false;
        return [Role.MEDICO, Role.FARMACEUTICO, Role.ENFERMERIA];
      }),
    } as unknown as Reflector;

    const guard = new RolesGuard(reflector, auditRepo as never);
    const ctxAdmin = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'GET',
          originalUrl: '/patients/p-1/allergies',
          user: { id: 'u-adm-1', role: Role.ADMINISTRADOR, username: 'admin.samed' },
        }),
      }),
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(ctxAdmin)).rejects.toThrow(ForbiddenException);
    expect(auditRepo.createIndependent).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'ACCESS_DENIED_RBAC',
        result: 'BLOQUEADO',
        userId: 'u-adm-1',
      }),
    );

    const ctxMedico = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'GET',
          originalUrl: '/patients/p-1/allergies',
          user: { id: 'u-med-1', role: Role.MEDICO, username: 'medico.samed' },
        }),
      }),
    } as unknown as ExecutionContext;

    await expect(guard.canActivate(ctxMedico)).resolves.toBe(true);
  });
});
