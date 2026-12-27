import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { FastifyReply } from 'fastify';
import {
  type AuthenticatedUser,
  CurrentUser,
  Roles,
} from '../../auth/decorators/auth.decorators';
import { JwtAuthGuard, RolesGuard } from '../../auth/guards/auth.guards';
import {
  CreateFilterPresetDto,
  DashboardQueryDto,
  ExportDashboardDto,
  SaveDashboardLayoutDto,
} from '../dto/dashboard.dto';
import { DashboardService, DEFAULT_VISIBLE_WIDGETS } from '../services/dashboard.service';

@ApiTags('Admin Dashboard')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin/dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('overview')
  @ApiOperation({ summary: 'Combined dashboard overview with explicit availability states' })
  overview(@CurrentUser() user: AuthenticatedUser, @Query() query: DashboardQueryDto) {
    return this.dashboardService.getOverview(user, query);
  }

  @Get('kpis')
  kpis(@CurrentUser() user: AuthenticatedUser, @Query() query: DashboardQueryDto) {
    return this.dashboardService.getKpis(user, query);
  }

  @Get('revenue-trend')
  revenueTrend() {
    return this.dashboardService.unavailableSection(
      'M17 Financial Management',
      'Revenue trend requires Orders & Finance ledger records.',
    );
  }

  @Get('sales-by-category')
  salesByCategory() {
    return this.dashboardService.unavailableSection(
      'M02 Product Management',
      'Category sales require Catalog & Order records.',
    );
  }

  @Get('order-status')
  orderStatus() {
    return this.dashboardService.unavailableSection(
      'M07 Order Management',
      'Order lifecycle counts require Order records.',
    );
  }

  @Get('recent-orders')
  recentOrders() {
    return this.dashboardService.unavailableSection(
      'M07 Order Management',
      'No orders table is active yet.',
    );
  }

  @Get('top-products')
  topProducts() {
    return this.dashboardService.unavailableSection(
      'M02 Product Management',
      'Top products require Catalog & Order line items.',
    );
  }

  @Get('inventory-health')
  inventoryHealth() {
    return this.dashboardService.unavailableSection(
      'M05 Inventory Management',
      'Inventory health requires Stock & Warehouse records.',
    );
  }

  @Get('customers')
  customers(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.getCustomersSummary(user);
  }

  @Get('customer-growth')
  customerGrowth(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.getCustomersSummary(user);
  }

  @Get('sales-by-location')
  salesByLocation() {
    return this.dashboardService.unavailableSection('M08 Shipping', 'Location analytics require order addresses.');
  }

  @Get('sales-by-channel')
  salesByChannel() {
    return this.dashboardService.unavailableSection('M07/M26 Channels', 'Channel analytics require POS & Online orders.');
  }

  @Get('payment-methods')
  paymentMethods() {
    return this.dashboardService.unavailableSection('M18 Payments', 'Payment breakdown requires transaction records.');
  }

  @Get('returns')
  returns() {
    return this.dashboardService.unavailableSection('M09 Returns', 'Return analytics require RMA records.');
  }

  @Get('size-performance')
  sizePerformance() {
    return this.dashboardService.unavailableSection('M03 Variants', 'Size performance requires variant sales.');
  }

  @Get('color-performance')
  colorPerformance() {
    return this.dashboardService.unavailableSection('M03 Variants', 'Color performance requires variant sales.');
  }

  @Get('collections')
  collections() {
    return this.dashboardService.unavailableSection('M04 Collections', 'Collection performance requires catalog data.');
  }

  @Get('business-alerts')
  businessAlerts(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.getBusinessAlerts(user);
  }

  @Get('recent-activity')
  recentActivity(@CurrentUser() user: AuthenticatedUser, @Query() query: DashboardQueryDto) {
    return this.dashboardService.getRecentActivity(user, query.limit ?? 12);
  }

  @Get('widgets')
  widgets() {
    return { defaultWidgets: DEFAULT_VISIBLE_WIDGETS };
  }

  @Get('layout')
  getLayout(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.getLayout(user);
  }

  @Put('layout')
  saveLayout(@CurrentUser() user: AuthenticatedUser, @Body() dto: SaveDashboardLayoutDto) {
    return this.dashboardService.saveLayout(user, dto);
  }

  @Post('layout/reset')
  resetLayout(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.resetLayout(user);
  }

  @Get('filter-presets')
  getPresets(@CurrentUser() user: AuthenticatedUser) {
    return this.dashboardService.getFilterPresets(user);
  }

  @Post('filter-presets')
  createPreset(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateFilterPresetDto) {
    return this.dashboardService.createFilterPreset(user, dto);
  }

  @Delete('filter-presets/:id')
  deletePreset(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.dashboardService.deleteFilterPreset(user, id);
  }

  @Post('export')
  async exportDashboard(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ExportDashboardDto,
    @Res() reply: FastifyReply,
  ) {
    const file = await this.dashboardService.exportReport(user, dto.format, {
      startDate: dto.startDate,
      endDate: dto.endDate,
      storeId: dto.storeId,
    });
    reply
      .header('Content-Type', file.mimeType)
      .header('Content-Disposition', `attachment; filename="${file.filename}"`)
      .send(file.data);
  }
}
