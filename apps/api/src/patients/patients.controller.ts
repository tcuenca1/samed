import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { Role } from '@prisma/client';
import {
  CreateAllergyRequest,
  CreateAllergyRequestSchema,
  CreatePatientRequest,
  CreatePatientRequestSchema,
} from '@samed/shared';
import { RequestWithUser, Roles } from '../common/auth/auth.types';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PatientsService } from './patients.service';

@Controller('patients')
export class PatientsController {
  constructor(private readonly patientsService: PatientsService) {}

  @Roles(Role.ADMINISTRADOR, Role.MEDICO, Role.FARMACEUTICO, Role.ENFERMERIA)
  @Get()
  search(@Query('q') q?: string) {
    return this.patientsService.search(q);
  }

  @Roles(Role.ADMINISTRADOR)
  @Post()
  create(
    @Body(new ZodValidationPipe(CreatePatientRequestSchema)) body: CreatePatientRequest,
    @Req() req: RequestWithUser,
  ) {
    return this.patientsService.create(body, req.user!.id);
  }

  @Roles(Role.ADMINISTRADOR, Role.MEDICO, Role.FARMACEUTICO, Role.ENFERMERIA)
  @Get(':id')
  findById(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: RequestWithUser) {
    return this.patientsService.findById(id, req.user!.role);
  }

  @Roles(Role.MEDICO, Role.FARMACEUTICO, Role.ENFERMERIA)
  @Get(':id/allergies')
  listAllergies(@Param('id', new ParseUUIDPipe()) id: string) {
    return this.patientsService.listAllergies(id);
  }

  @Roles(Role.MEDICO)
  @Post(':id/allergies')
  addAllergy(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(CreateAllergyRequestSchema)) body: CreateAllergyRequest,
    @Req() req: RequestWithUser,
  ) {
    return this.patientsService.addAllergy(id, body, req.user!.id);
  }
}
