import { Module } from '@nestjs/common';
import { AdministrationsController } from './administrations.controller';
import { CleanroomAdministerRepository } from './cleanroom/cleanroom-administer.repository';
import { CleanroomAdministerService } from './cleanroom/cleanroom-administer.service';
import { DosesAuxService } from './doses-aux.service';

@Module({
  controllers: [AdministrationsController],
  providers: [CleanroomAdministerRepository, CleanroomAdministerService, DosesAuxService],
  exports: [CleanroomAdministerService, DosesAuxService],
})
export class AdministrationsModule {}
