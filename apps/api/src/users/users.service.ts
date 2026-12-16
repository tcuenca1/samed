import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { AuditResult, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { CreateUserRequest, UpdateUserStatusRequest } from '@samed/shared';
import { PrismaService } from '../prisma/prisma.service';
import { AuditRepository } from '../audit/audit.repository';

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditRepo: AuditRepository,
  ) {}

  async list() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async create(dto: CreateUserRequest, actorId: string) {
    const existing = await this.prisma.user.findUnique({
      where: { username: dto.username },
    });
    if (existing) {
      throw new ConflictException({
        code: 'USERNAME_ALREADY_EXISTS',
        message: 'El nombre de usuario ya existe.',
      });
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const created = await this.prisma.user.create({
      data: {
        username: dto.username,
        passwordHash,
        fullName: dto.fullName,
        role: dto.role as Role,
        isActive: true,
      },
      select: {
        id: true,
        username: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    await this.auditRepo.createIndependent({
      userId: actorId,
      action: 'USER_CREATE',
      entityType: 'User',
      entityId: created.id,
      result: AuditResult.EXITO,
      metadata: { role: created.role },
    });

    return created;
  }

  async updateStatus(id: string, dto: UpdateUserStatusRequest, actorId: string) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException({
        code: 'USER_NOT_FOUND',
        message: 'Usuario no encontrado.',
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id },
        data: { isActive: dto.isActive },
        select: {
          id: true,
          username: true,
          fullName: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      // Revocación inmediata de sesiones activas al desactivar usuario (RF-005)
      if (!dto.isActive) {
        await tx.refreshToken.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      await this.auditRepo.createInTransaction(tx, {
        userId: actorId,
        action: dto.isActive ? 'USER_ACTIVATE' : 'USER_DEACTIVATE',
        entityType: 'User',
        entityId: id,
        result: AuditResult.EXITO,
      });

      return user;
    });

    return updated;
  }
}
