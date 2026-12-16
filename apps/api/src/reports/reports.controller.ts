import { Controller, Get, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../common/auth/auth.types';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  @Roles(Role.AUDITOR, Role.ADMINISTRADOR)
  @Get('dashboard')
  dashboard(@Query('from') from?: string, @Query('to') to?: string) {
    return this.service.dashboard(
      from ? new Date(from) : undefined,
      to ? new Date(to) : undefined,
    );
  }
}
