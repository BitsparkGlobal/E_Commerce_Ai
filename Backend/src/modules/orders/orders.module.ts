import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DashboardModule } from '../dashboard/dashboard.module';
import { OrdersController } from './controllers/orders.controller';
import { StorefrontController } from './controllers/storefront.controller';
import { OrdersService } from './services/orders.service';
import { StorefrontService } from './services/storefront.service';

@Module({
  imports: [AuthModule, DashboardModule],
  controllers: [OrdersController, StorefrontController],
  providers: [OrdersService, StorefrontService],
  exports: [OrdersService, StorefrontService],
})
export class OrdersModule {}
