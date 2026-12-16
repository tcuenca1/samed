import { Controller, Get, Query } from '@nestjs/common';
import { Role } from '@prisma/client';
import { Roles } from '../common/auth/auth.types';
import { AlertsService } from './alerts.service';

@Controller('alerts')
export class AlertsController {
  constructor(private readonly service: AlertsService) {}

  @Roles(Role.ENFERMERIA, Role.FARMACEUTICO, Role.MEDICO)
  @Get()
  list(@Query('patientId') patientId?: string) {
    return this.service.listActive(patientId);
  }
}
