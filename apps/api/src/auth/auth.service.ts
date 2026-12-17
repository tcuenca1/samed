import {
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuditResult } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHash, randomUUID } from 'crypto';
import * as jwt from 'jsonwebtoken';
import { LoginRequest } from '@samed/shared';
import { PrismaService } from '../prisma/prisma.service';
import { AuditRepository } from '../audit/audit.repository';
import { AuthenticatedUser } from '../common/auth/auth.types';

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MINUTES = 15;

export interface JwtPayload {
  sub: string;
  username: string;
  role: string;
  jti: string;
}

@Injectable()
export class AuthService {
  private readonly jwtSecret =
    process.env.JWT_SECRET ?? 'cambiar_jwt_secret_minimo_32_caracteres_en_local';
  private readonly jwtExpiresInSeconds = Number(process.env.JWT_EXPIRES_IN ?? 1800);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditRepo: AuditRepository,
  ) {}

  hashTokenId(jti: string): string {
    return createHash('sha256').update(jti).digest('hex');
  }

  async login(dto: LoginRequest) {
    const user = await this.prisma.user.findUnique({
      where: { username: dto.username },
    });

    if (!user) {
      await this.auditRepo.createIndependent({
        action: 'AUTH_LOGIN',
        entityType: 'User',
        entityId: dto.username,
        result: AuditResult.BLOQUEADO,
        reason: 'Credenciales invalidas',
      });
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Credenciales invalidas.',
      });
    }

    if (!user.isActive) {
      await this.auditRepo.createIndependent({
        userId: user.id,
        action: 'AUTH_LOGIN',
        entityType: 'User',
        entityId: user.id,
        result: AuditResult.BLOQUEADO,
        reason: 'Usuario desactivado (RF-005)',
      });
      throw new UnauthorizedException({
        code: 'USER_INACTIVE',
        message: 'Cuenta de usuario desactivada.',
      });
    }

    const now = new Date();
    if (user.lockedUntil && user.lockedUntil > now) {
      await this.auditRepo.createIndependent({
        userId: user.id,
        action: 'AUTH_LOGIN',
        entityType: 'User',
        entityId: user.id,
        result: AuditResult.BLOQUEADO,
        reason: 'Cuenta bloqueada temporalmente por intentos fallidos (RF-030)',
      });
      throw new HttpException(
        {
          code: 'ACCOUNT_LOCKED',
          message: 'Cuenta bloqueada temporalmente por multiples intentos fallidos. Intente en 15 minutos.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const passwordOk = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordOk) {
      const nextAttempts = user.failedLoginAttempts + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_ATTEMPTS;
      const lockedUntil = shouldLock
        ? new Date(now.getTime() + LOCKOUT_MINUTES * 60 * 1000)
        : null;

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: nextAttempts,
          lockedUntil,
        },
      });

      await this.auditRepo.createIndependent({
        userId: user.id,
        action: shouldLock ? 'AUTH_LOCKOUT' : 'AUTH_LOGIN',
        entityType: 'User',
        entityId: user.id,
        result: AuditResult.BLOQUEADO,
        reason: shouldLock
          ? 'Bloqueo 15 min tras 5 intentos fallidos (RF-030, RNF-104)'
          : `Intento fallido ${nextAttempts}/${MAX_FAILED_ATTEMPTS}`,
      });

      if (shouldLock) {
        throw new HttpException(
          {
            code: 'ACCOUNT_LOCKED',
            message: 'Cuenta bloqueada por 15 minutos tras 5 intentos fallidos.',
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: 'Credenciales invalidas.',
      });
    }

    const jti = randomUUID();
    const tokenHash = this.hashTokenId(jti);
    const expiresAt = new Date(now.getTime() + this.jwtExpiresInSeconds * 1000);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });

      await tx.refreshToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt,
        },
      });

      await this.auditRepo.createInTransaction(tx, {
        userId: user.id,
        action: 'AUTH_LOGIN',
        entityType: 'User',
        entityId: user.id,
        result: AuditResult.EXITO,
      });
    });

    const payload: JwtPayload = {
      sub: user.id,
      username: user.username,
      role: user.role,
      jti,
    };

    const accessToken = jwt.sign(payload, this.jwtSecret, {
      algorithm: 'HS256',
      expiresIn: this.jwtExpiresInSeconds,
    });

    return {
      accessToken,
      expiresInSeconds: this.jwtExpiresInSeconds,
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role,
        isActive: user.isActive,
        mfaEnabled: user.mfaEnabled,
        createdAt: user.createdAt.toISOString(),
      },
    };
  }

  async verifyAccessToken(token: string): Promise<AuthenticatedUser> {
    let payload: JwtPayload;
    try {
      payload = jwt.verify(token, this.jwtSecret, { algorithms: ['HS256'] }) as JwtPayload;
    } catch {
      throw new UnauthorizedException({
        code: 'INVALID_OR_EXPIRED_TOKEN',
        message: 'Token invalido o expirado.',
      });
    }

    const tokenHash = this.hashTokenId(payload.jti);
    const session = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date() ||
      !session.user.isActive
    ) {
      throw new UnauthorizedException({
        code: 'SESSION_REVOKED',
        message: 'Sesion revocada, expirada o usuario inactivo.',
      });
    }

    return {
      id: session.user.id,
      username: session.user.username,
      fullName: session.user.fullName,
      role: session.user.role,
      tokenId: payload.jti,
      mfaEnabled: session.user.mfaEnabled,
      mfaVerifiedAt: session.mfaVerifiedAt,
    };
  }

  async logout(user: AuthenticatedUser): Promise<{ message: string }> {
    const tokenHash = this.hashTokenId(user.tokenId);
    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    await this.auditRepo.createIndependent({
      userId: user.id,
      action: 'AUTH_LOGOUT',
      entityType: 'User',
      entityId: user.id,
      result: AuditResult.EXITO,
    });

    return { message: 'Sesion cerrada correctamente.' };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        isActive: true,
        mfaEnabled: true,
        createdAt: true,
      },
    });
    if (!user) {
      throw new UnauthorizedException({
        code: 'USER_NOT_FOUND',
        message: 'Usuario no encontrado.',
      });
    }
    return {
      ...user,
      createdAt: user.createdAt.toISOString(),
    };
  }
}
