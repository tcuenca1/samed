import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req } from '@nestjs/common';
import { Role } from '@prisma/client';
import {
  CreateUserRequest,
  CreateUserRequestSchema,
  UpdateUserStatusRequest,
  UpdateUserStatusRequestSchema,
} from '@samed/shared';
import { RequestWithUser, RequireMfa, Roles } from '../common/auth/auth.types';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Roles(Role.ADMINISTRADOR)
  @Get()
  list() {
    return this.usersService.list();
  }

  @Roles(Role.ADMINISTRADOR)
  @RequireMfa()
  @Post()
  create(
    @Body(new ZodValidationPipe(CreateUserRequestSchema)) body: CreateUserRequest,
    @Req() req: RequestWithUser,
  ) {
    return this.usersService.create(body, req.user!.id);
  }

  @Roles(Role.ADMINISTRADOR)
  @RequireMfa()
  @Patch(':id/status')
  updateStatus(
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body(new ZodValidationPipe(UpdateUserStatusRequestSchema)) body: UpdateUserStatusRequest,
    @Req() req: RequestWithUser,
  ) {
    return this.usersService.updateStatus(id, body, req.user!.id);
  }
}
