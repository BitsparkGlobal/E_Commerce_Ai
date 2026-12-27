import { Module } from '@nestjs/common';
import { DashboardModule } from '../dashboard/dashboard.module';
import { ReturnsController } from './controllers/returns.controller';
import { ReturnsService } from './services/returns.service';

@Module({
  imports: [DashboardModule],
  controllers: [ReturnsController],
  providers: [ReturnsService],
  exports: [ReturnsService],
})
export class ReturnsModule {}
