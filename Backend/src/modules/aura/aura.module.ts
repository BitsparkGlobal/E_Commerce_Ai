import { Module } from '@nestjs/common';
import { AuraApprovalService } from './aura-approval.service';
import { AuraController } from './aura.controller';
import { AuraService } from './aura.service';
import { AuraToolRegistryService } from './aura-tool-registry.service';

@Module({
  controllers: [AuraController],
  providers: [AuraService, AuraToolRegistryService, AuraApprovalService],
  exports: [AuraService, AuraToolRegistryService, AuraApprovalService],
})
export class AuraModule {}
