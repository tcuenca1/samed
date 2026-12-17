import { Body, Controller, Get, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { DoseStatus, Role } from '@prisma/client';
import {
  AdministerDoseRequest,
  AdministerDoseRequestSchema,
  OmitDoseRequest,
  OmitDoseRequestSchema,
} from '@samed/shared';
import { RequestWithUser, RequireMfa, Roles } from '../common/auth/auth.types';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CleanroomAdministerService } from './cleanroom/cleanroom-administer.service';
import { DosesAuxService } from './doses-aux.service';

@Controller('doses')
export class AdministrationsController {
  constructor(
    private readonly cleanroomService: CleanroomAdministerService,
    private readonly auxService: DosesAuxService,
  ) {}

  @Roles(Role.ENFERMERIA, Role.FARMACEUTICO, Role.MEDICO)
  @Get('pending')
  listPending(@Query('patientId') patientId?: string, @Query('status') status?: DoseStatus) {
    return this.auxService.listPending(patientId, status);
  }

  @Roles(Role.ENFERMERIA)
  @RequireMfa()
  @Post(':doseId/administer')
  @HttpCode(HttpStatus.CREATED)
  administer(
    @Param('doseId', new ParseUUIDPipe()) doseId: string,
    @Body(new ZodValidationPipe(AdministerDoseRequestSchema)) body: AdministerDoseRequest,
    @Req() req: RequestWithUser,
  ) {
    return this.cleanroomService.administerDose(doseId, body, req.user!.id);
  }

  @Roles(Role.ENFERMERIA)
  @Post(':doseId/omit')
  @HttpCode(HttpStatus.OK)
  omit(
    @Param('doseId', new ParseUUIDPipe()) doseId: string,
    @Body(new ZodValidationPipe(OmitDoseRequestSchema)) body: OmitDoseRequest,
    @Req() req: RequestWithUser,
  ) {
    return this.auxService.omitDose(doseId, body, req.user!.id);
  }
}
