import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { PrescriptionStatus, Role } from '@prisma/client';
import {
  CreatePrescriptionRequest,
  CreatePrescriptionRequestSchema,
  RejectPrescriptionRequest,
  RejectPrescriptionRequestSchema,
  SuspendPrescriptionRequest,
  SuspendPrescriptionRequestSchema,
  ValidatePrescriptionRequest,
  ValidatePrescriptionRequestSchema,
} from '@samed/shared';
import { RequestWithUser, RequireMfa, Roles } from '../common/auth/auth.types';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PrescriptionsService } from './prescriptions.service';

@Controller('prescriptions')
export class PrescriptionsController {
  constructor(private readonly service: PrescriptionsService) {}

  @Roles(Role.MEDICO, Role.FARMACEUTICO, Role.ENFERMERIA, Role.AUDITOR)
  @Get()
  list(@Query('patientId') patientId?: string, @Query('status') status?: PrescriptionStatus) {
    return this.service.list(patientId, status);
  }

  @Roles(Role.MEDICO)
  @Post()
  create(
    @Body(new ZodValidationPipe(CreatePrescriptionRequestSchema)) body: CreatePrescriptionRequest,
    @Req() req: RequestWithUser,
  ) {
    return this.service.create(body, req.user!.id);
  }

  @Roles(Role.MEDICO, Role.FARMACEUTICO, Role.ENFERMERIA, Role.AUDITOR)
  @Get(':id')
  findById(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.findById(id);
  }

  @Roles(Role.MEDICO)
  @Post(':id/emit')
  emit(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: RequestWithUser) {
    return this.service.emit(id, req.user!.id);
  }

  @Roles(Role.FARMACEUTICO)
  @RequireMfa()
  @Post(':id/validate')
  validate(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(ValidatePrescriptionRequestSchema)) body: ValidatePrescriptionRequest,
    @Req() req: RequestWithUser,
  ) {
    return this.service.validate(id, body, req.user!.id);
  }

  @Roles(Role.FARMACEUTICO)
  @Post(':id/reject')
  reject(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(RejectPrescriptionRequestSchema)) body: RejectPrescriptionRequest,
    @Req() req: RequestWithUser,
  ) {
    return this.service.reject(id, body, req.user!.id);
  }

  @Roles(Role.MEDICO)
  @RequireMfa()
  @Post(':id/suspend')
  suspend(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(SuspendPrescriptionRequestSchema)) body: SuspendPrescriptionRequest,
    @Req() req: RequestWithUser,
  ) {
    return this.service.suspend(id, body, req.user!.id);
  }

  @Roles(Role.MEDICO, Role.FARMACEUTICO, Role.ENFERMERIA, Role.AUDITOR)
  @Get(':id/history')
  history(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.service.history(id);
  }
}
