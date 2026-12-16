import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuditResult, Role } from '@prisma/client';
import { IS_PUBLIC_KEY, RequestWithUser, ROLES_KEY } from '../../common/auth/auth.types';
import { AuditRepository } from '../../audit/audit.repository';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auditRepo: AuditRepository,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const requiredRoles = this.reflector.getAllAndOverride<Role[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<RequestWithUser>();
    const user = request.user;

    if (!user || !requiredRoles.includes(user.role)) {
      await this.auditRepo.createIndependent({
        userId: user?.id ?? null,
        action: 'ACCESS_DENIED_RBAC',
        entityType: 'Endpoint',
        entityId: `${request.method ?? 'HTTP'} ${request.originalUrl ?? request.url ?? '/'}`,
        result: AuditResult.BLOQUEADO,
        reason: `Rol ${user?.role ?? 'ANONIMO'} no autorizado (RF-003, RF-035)`,
        metadata: { requiredRoles },
      });

      throw new ForbiddenException({
        code: 'FORBIDDEN_ROLE',
        message: 'No cuenta con permisos suficientes para esta operacion.',
      });
    }

    return true;
  }
}
