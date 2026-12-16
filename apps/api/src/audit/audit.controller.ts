import { Controller, Get, Query } from '@nestjs/common';
import { AuditResult, Role } from '@prisma/client';
import { Roles } from '../common/auth/auth.types';
import { AuditRepository } from './audit.repository';

@Controller('audit')
export class AuditController {
  constructor(private readonly auditRepo: AuditRepository) {}

  @Roles(Role.AUDITOR)
  @Get()
  async list(
    @Query('userId') userId?: string,
    @Query('patientId') patientId?: string,
    @Query('action') action?: string,
    @Query('result') result?: AuditResult,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.auditRepo.findFiltered({
      userId,
      patientId,
      action,
      result,
      from: from ? new Date(from) : undefined,
      to: to ? new Date(to) : undefined,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }
}
