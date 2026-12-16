import { Injectable } from '@nestjs/common';
import { AuditLog, AuditResult, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateAuditEventInput {
  userId?: string | null;
  patientId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  result: AuditResult;
  reason?: string | null;
  metadata?: Prisma.InputJsonValue;
}

export interface AuditFilterQuery {
  userId?: string;
  patientId?: string;
  action?: string;
  result?: AuditResult;
  from?: Date;
  to?: Date;
  page?: number;
  limit?: number;
}

/**
 * Repositorio de auditoría estrictamente append-only (CTL-011, RN-006).
 * No expone métodos update ni delete.
 */
@Injectable()
export class AuditRepository {
  constructor(private readonly prisma: PrismaService) {}

  async createInTransaction(
    tx: Prisma.TransactionClient,
    event: CreateAuditEventInput,
  ): Promise<AuditLog> {
    return tx.auditLog.create({
      data: {
        userId: event.userId ?? null,
        patientId: event.patientId ?? null,
        action: event.action,
        entityType: event.entityType,
        entityId: event.entityId,
        result: event.result,
        reason: event.reason ?? null,
        metadata: event.metadata,
      },
    });
  }

  async createIndependent(event: CreateAuditEventInput): Promise<AuditLog> {
    return this.prisma.auditLog.create({
      data: {
        userId: event.userId ?? null,
        patientId: event.patientId ?? null,
        action: event.action,
        entityType: event.entityType,
        entityId: event.entityId,
        result: event.result,
        reason: event.reason ?? null,
        metadata: event.metadata,
      },
    });
  }

  async findFiltered(query: AuditFilterQuery): Promise<{
    items: AuditLog[];
    page: number;
    limit: number;
    total: number;
  }> {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 20));
    const where: Prisma.AuditLogWhereInput = {};

    if (query.userId) where.userId = query.userId;
    if (query.patientId) where.patientId = query.patientId;
    if (query.action) where.action = query.action;
    if (query.result) where.result = query.result;
    if (query.from || query.to) {
      where.occurredAt = {};
      if (query.from) where.occurredAt.gte = query.from;
      if (query.to) where.occurredAt.lte = query.to;
    }

    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: { occurredAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { items, page, limit, total };
  }
}
