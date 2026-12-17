import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req } from '@nestjs/common';
import { Role } from '@prisma/client';
import {
  CreateBatchRequest,
  CreateBatchRequestSchema,
  DispenseDoseRequest,
  DispenseDoseRequestSchema,
} from '@samed/shared';
import { RequestWithUser, RequireMfa, Roles } from '../common/auth/auth.types';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PharmacyService } from './pharmacy.service';

@Controller('pharmacy')
export class PharmacyController {
  constructor(private readonly service: PharmacyService) {}

  @Roles(Role.FARMACEUTICO)
  @Get('batches')
  listBatches(@Query('medicationId') medicationId?: string) {
    return this.service.listBatches(medicationId);
  }

  @Roles(Role.FARMACEUTICO)
  @Post('batches')
  createBatch(
    @Body(new ZodValidationPipe(CreateBatchRequestSchema)) body: CreateBatchRequest,
    @Req() req: RequestWithUser,
  ) {
    return this.service.createBatch(body, req.user!.id);
  }

  @Roles(Role.FARMACEUTICO)
  @RequireMfa()
  @Post('doses/:doseId/dispense')
  dispenseDose(
    @Param('doseId', new ParseUUIDPipe()) doseId: string,
    @Body(new ZodValidationPipe(DispenseDoseRequestSchema)) body: DispenseDoseRequest,
    @Req() req: RequestWithUser,
  ) {
    return this.service.dispenseDose(doseId, body ?? {}, req.user!.id);
  }
}
