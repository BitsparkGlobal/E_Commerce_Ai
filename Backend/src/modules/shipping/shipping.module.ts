import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DashboardModule } from '../dashboard/dashboard.module';
import { ShippingController } from './controllers/shipping.controller';
import { ShippingService } from './services/shipping.service';

@Module({
  imports: [AuthModule, DashboardModule],
  controllers: [ShippingController],
  providers: [ShippingService],
  exports: [ShippingService],
})
export class ShippingModule {}
