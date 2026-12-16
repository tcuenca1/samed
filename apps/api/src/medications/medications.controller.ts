import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { Role } from '@prisma/client';
import { CreateMedicationRequest, CreateMedicationRequestSchema } from '@samed/shared';
import { RequestWithUser, Roles } from '../common/auth/auth.types';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { MedicationsService } from './medications.service';

@Controller('medications')
export class MedicationsController {
  constructor(private readonly medicationsService: MedicationsService) {}

  @Roles(Role.MEDICO, Role.FARMACEUTICO, Role.ENFERMERIA)
  @Get()
  list() {
    return this.medicationsService.list();
  }

  @Roles(Role.FARMACEUTICO)
  @Post()
  create(
    @Body(new ZodValidationPipe(CreateMedicationRequestSchema)) body: CreateMedicationRequest,
    @Req() req: RequestWithUser,
  ) {
    return this.medicationsService.create(body, req.user!.id);
  }
}
