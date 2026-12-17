import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuditResult } from '@prisma/client';
import { createHash } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditRepository } from '../audit/audit.repository';
import { AuthenticatedUser } from '../common/auth/auth.types';
import {
  buildOtpAuthUri,
  generateBackupCodes,
  generateBase32Secret,
  hashBackupCode,
  verifyTotp,
} from './totp.util';

const MAX_MFA_FAILED_ATTEMPTS = 5;
const MFA_LOCKOUT_MINUTES = 15;

@Injectable()
export class MfaService {
  private readonly stepUpTtlSeconds = Number(process.env.MFA_STEPUP_TTL_SECONDS ?? 900);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auditRepo: AuditRepository,
  ) {}

  getStepUpTtlSeconds(): number {
    return this.stepUpTtlSeconds;
  }

  private hashTokenId(jti: string): string {
    return createHash('sha256').update(jti).digest('hex');
  }

  isStepUpValid(mfaVerifiedAt: Date | null, now = new Date()): boolean {
    if (!mfaVerifiedAt) return false;
    return now.getTime() - mfaVerifiedAt.getTime() <= this.stepUpTtlSeconds * 1000;
  }

  getVerifiedUntil(mfaVerifiedAt: Date | null): string | null {
    if (!mfaVerifiedAt) return null;
    const until = new Date(mfaVerifiedAt.getTime() + this.stepUpTtlSeconds * 1000);
    return until > new Date() ? until.toISOString() : null;
  }

  async status(user: AuthenticatedUser) {
    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: {
        mfaEnabled: true,
        mfaBackupCodesHash: true,
        mfaLockedUntil: true,
      },
    });
    const mfaVerifiedUntil = this.getVerifiedUntil(user.mfaVerifiedAt);
    return {
      mfaEnabled: dbUser?.mfaEnabled ?? false,
      stepUpActive: mfaVerifiedUntil !== null,
      mfaVerifiedUntil,
      stepUpTtlSeconds: this.stepUpTtlSeconds,
      backupCodesRemaining: dbUser?.mfaBackupCodesHash.length ?? 0,
      lockedUntil:
        dbUser?.mfaLockedUntil && dbUser.mfaLockedUntil > new Date()
          ? dbUser.mfaLockedUntil.toISOString()
          : null,
    };
  }

  async enroll(user: AuthenticatedUser) {
    const secret = generateBase32Secret();
    const backupCodes = generateBackupCodes(5);
    const backupCodesHash = backupCodes.map(hashBackupCode);

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        mfaSecret: secret,
        mfaBackupCodesHash: backupCodesHash,
        mfaEnabled: false,
        mfaFailedAttempts: 0,
        mfaLockedUntil: null,
      },
    });

    await this.auditRepo.createIndependent({
      userId: user.id,
      action: 'AUTH_MFA_ENROLL',
      entityType: 'User',
      entityId: user.id,
      result: AuditResult.EXITO,
      reason: 'Inicio de enrolamiento MFA TOTP (RFC-001)',
    });

    return {
      secret,
      otpauthUri: buildOtpAuthUri(user.username, secret),
      backupCodes,
    };
  }

  async confirm(user: AuthenticatedUser, code: string) {
    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.id },
    });
    if (!dbUser || !dbUser.mfaSecret) {
      throw new BadRequestException({
        code: 'MFA_NOT_ENROLLED',
        message: 'Debe iniciar el enrolamiento MFA antes de confirmar.',
      });
    }

    if (!verifyTotp(dbUser.mfaSecret, code)) {
      await this.auditRepo.createIndependent({
        userId: user.id,
        action: 'AUTH_MFA_CONFIRM',
        entityType: 'User',
        entityId: user.id,
        result: AuditResult.BLOQUEADO,
        reason: 'Codigo TOTP invalido al confirmar enrolamiento MFA',
      });
      throw new UnauthorizedException({
        code: 'MFA_INVALID_CODE',
        message: 'Codigo TOTP invalido.',
      });
    }

    const now = new Date();
    const tokenHash = this.hashTokenId(user.tokenId);
    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { mfaEnabled: true, mfaFailedAttempts: 0, mfaLockedUntil: null },
      });
      await tx.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { mfaVerifiedAt: now },
      });
      await this.auditRepo.createInTransaction(tx, {
        userId: user.id,
        action: 'AUTH_MFA_CONFIRM',
        entityType: 'User',
        entityId: user.id,
        result: AuditResult.EXITO,
        reason: 'Enrolamiento MFA confirmado y sesion elevada (RFC-001)',
      });
    });

    return {
      mfaEnabled: true,
      mfaVerifiedUntil: new Date(now.getTime() + this.stepUpTtlSeconds * 1000).toISOString(),
    };
  }

  async verifyStepUp(user: AuthenticatedUser, code: string) {
    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.id },
    });
    if (!dbUser || !dbUser.mfaEnabled || !dbUser.mfaSecret) {
      throw new BadRequestException({
        code: 'MFA_NOT_ENABLED',
        message: 'El usuario no tiene MFA habilitado. Complete el enrolamiento primero.',
      });
    }

    const now = new Date();
    if (dbUser.mfaLockedUntil && dbUser.mfaLockedUntil > now) {
      await this.auditRepo.createIndependent({
        userId: user.id,
        action: 'AUTH_MFA_LOCKOUT',
        entityType: 'User',
        entityId: user.id,
        result: AuditResult.BLOQUEADO,
        reason: 'Verificacion MFA bloqueada temporalmente por intentos fallidos (RFC-001)',
      });
      throw new HttpException(
        {
          code: 'MFA_LOCKED',
          message: 'Verificacion MFA bloqueada temporalmente por multiples intentos fallidos.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const isTotpValid = verifyTotp(dbUser.mfaSecret, code, now.getTime());
    let usedBackupHash: string | null = null;
    if (!isTotpValid) {
      const candidateHash = hashBackupCode(code);
      if (dbUser.mfaBackupCodesHash.includes(candidateHash)) {
        usedBackupHash = candidateHash;
      }
    }

    if (!isTotpValid && !usedBackupHash) {
      const nextAttempts = dbUser.mfaFailedAttempts + 1;
      const shouldLock = nextAttempts >= MAX_MFA_FAILED_ATTEMPTS;
      const mfaLockedUntil = shouldLock
        ? new Date(now.getTime() + MFA_LOCKOUT_MINUTES * 60 * 1000)
        : null;

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          mfaFailedAttempts: nextAttempts,
          mfaLockedUntil,
        },
      });

      await this.auditRepo.createIndependent({
        userId: user.id,
        action: shouldLock ? 'AUTH_MFA_LOCKOUT' : 'AUTH_MFA_VERIFY',
        entityType: 'User',
        entityId: user.id,
        result: AuditResult.BLOQUEADO,
        reason: shouldLock
          ? 'Bloqueo MFA 15 min tras 5 intentos fallidos (RFC-001, CTL-018)'
          : `Intento MFA fallido ${nextAttempts}/${MAX_MFA_FAILED_ATTEMPTS}`,
      });

      if (shouldLock) {
        throw new HttpException(
          {
            code: 'MFA_LOCKED',
            message: 'Verificacion MFA bloqueada por 15 minutos tras 5 intentos fallidos.',
          },
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      throw new UnauthorizedException({
        code: 'MFA_INVALID_CODE',
        message: 'Codigo MFA invalido.',
      });
    }

    const remainingBackupHashes = usedBackupHash
      ? dbUser.mfaBackupCodesHash.filter((h) => h !== usedBackupHash)
      : dbUser.mfaBackupCodesHash;
    const tokenHash = this.hashTokenId(user.tokenId);

    await this.prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: {
          mfaFailedAttempts: 0,
          mfaLockedUntil: null,
          ...(usedBackupHash ? { mfaBackupCodesHash: remainingBackupHashes } : {}),
        },
      });
      await tx.refreshToken.updateMany({
        where: { tokenHash, revokedAt: null },
        data: { mfaVerifiedAt: now },
      });
      await this.auditRepo.createInTransaction(tx, {
        userId: user.id,
        action: 'AUTH_MFA_VERIFY',
        entityType: 'User',
        entityId: user.id,
        result: AuditResult.EXITO,
        reason: usedBackupHash
          ? 'Step-up MFA verificado con codigo de respaldo de un solo uso (RFC-001)'
          : 'Step-up MFA verificado con TOTP RFC 6238 (RFC-001)',
      });
    });

    return {
      stepUpActive: true,
      method: usedBackupHash ? 'BACKUP_CODE' : 'TOTP',
      mfaVerifiedUntil: new Date(now.getTime() + this.stepUpTtlSeconds * 1000).toISOString(),
      backupCodesRemaining: remainingBackupHashes.length,
    };
  }
}
