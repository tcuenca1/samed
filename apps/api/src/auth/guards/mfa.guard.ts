import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuditResult } from '@prisma/client';
import { AuditRepository } from '../../audit/audit.repository';
import { REQUIRE_MFA_KEY, RequestWithUser } from '../../common/auth/auth.types';
import { MfaService } from '../mfa.service';

@Injectable()
export class MfaGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly mfaService: MfaService,
    private readonly auditRepo: AuditRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requireMfa = this.reflector.getAllAndOverride<boolean>(REQUIRE_MFA_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requireMfa) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;
    if (!user) {
      return false;
    }

    if (this.mfaService.isStepUpValid(user.mfaVerifiedAt)) {
      return true;
    }

    await this.auditRepo.createIndependent({
      userId: user.id,
      action: 'MFA_STEPUP_REQUIRED',
      entityType: 'Endpoint',
      entityId: `${request.method ?? 'UNKNOWN'} ${request.originalUrl ?? request.url ?? ''}`.slice(0, 80),
      result: AuditResult.BLOQUEADO,
      reason: 'Operacion critica bloqueada por falta de verificacion MFA vigente (RFC-001, INV-008)',
    });

    throw new ForbiddenException({
      code: 'MFA_REQUIRED',
      message: 'Esta operacion critica requiere verificacion multifactor (MFA) vigente.',
    });
  }
}
