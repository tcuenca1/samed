import { Module } from '@nestjs/common';
import { InteractionsClientService } from './interactions-client.service';

@Module({
  providers: [InteractionsClientService],
  exports: [InteractionsClientService],
})
export class InteractionsClientModule {}
