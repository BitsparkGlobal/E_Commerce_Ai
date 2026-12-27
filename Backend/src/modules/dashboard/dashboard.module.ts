import { Module } from '@nestjs/common';
import { DashboardController } from './controllers/dashboard.controller';
import { DashboardGateway } from './gateways/dashboard.gateway';
import { DashboardCacheService } from './services/dashboard-cache.service';
import { DashboardExportService } from './services/dashboard-export.service';
import { DashboardService } from './services/dashboard.service';

@Module({
  controllers: [DashboardController],
  providers: [
    DashboardService,
    DashboardCacheService,
    DashboardExportService,
    DashboardGateway,
  ],
  exports: [DashboardService, DashboardGateway, DashboardCacheService],
})
export class DashboardModule {}
