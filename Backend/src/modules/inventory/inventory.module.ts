import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DashboardModule } from '../dashboard/dashboard.module';
import { InventoryController } from './controllers/inventory.controller';
import { InventoryEnterpriseController } from './controllers/inventory-enterprise.controller';
import { InventoryService } from './services/inventory.service';
import { InventoryEnterpriseService } from './services/inventory-enterprise.service';

@Module({
  imports: [AuthModule, DashboardModule],
  controllers: [InventoryController, InventoryEnterpriseController],
  providers: [InventoryService, InventoryEnterpriseService],
  exports: [InventoryService, InventoryEnterpriseService],
})
export class InventoryModule {}
