import { HttpModule } from '@nestjs/axios';
import { Global, Module } from '@nestjs/common';
import { AiServiceClient } from './ai-service.client';

@Global()
@Module({
  imports: [HttpModule],
  providers: [AiServiceClient],
  exports: [AiServiceClient],
})
export class IntegrationsModule {}
