import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  type AuthenticatedUser,
  CurrentUser,
  Roles,
} from '../../auth/decorators/auth.decorators';
import { JwtAuthGuard, RolesGuard } from '../../auth/guards/auth.guards';
import { DiscountCalculator, type DiscountMode } from '../calculators/inventory-pricing.calculator';
import { InventoryService } from '../services/inventory.service';

@ApiTags('Inventory Engine, Reservations & Scheduled Sales')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin')
export class InventoryController {
  constructor(private readonly inv: InventoryService) {}

  @Get('inventory')
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.inv.listInventory(user);
  }

  @Get('inventory/summary')
  summary(@CurrentUser() user: AuthenticatedUser) {
    return this.inv.getSummary(user);
  }

  @Get('inventory/movements')
  movements(@CurrentUser() user: AuthenticatedUser) {
    return this.inv.listMovements(user);
  }

  @Get('inventory/alerts')
  alerts(@CurrentUser() user: AuthenticatedUser) {
    return this.inv.listAlerts(user);
  }

  @Get('inventory/warehouses')
  warehouses(@CurrentUser() user: AuthenticatedUser) {
    return this.inv.listWarehouses(user);
  }

  @Post('inventory/warehouses')
  createWarehouse(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { name: string; code: string; city?: string; isDefault?: boolean },
  ) {
    return this.inv.createWarehouse(user, body);
  }

  @Post('inventory/opening-stock')
  postOpening(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      warehouseId: string;
      idempotencyKey?: string;
      allocations: Array<{
        variantId: string;
        quantity: number;
        lowStockThreshold?: number;
        criticalThreshold?: number;
      }>;
    },
  ) {
    return this.inv.postOpeningStock(user, body);
  }

  @Post('inventory/adjustments')
  adjust(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { variantId: string; warehouseId: string; delta: number; reason: string },
  ) {
    return this.inv.adjustStock(user, body);
  }

  @Post('inventory/reservations')
  reserve(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      variantId: string;
      warehouseId: string;
      quantity: number;
      referenceId?: string;
      idempotencyKey?: string;
      ttlMinutes?: number;
    },
  ) {
    return this.inv.reserveStock(user, body);
  }

  @Post('inventory/reservations/:id/release')
  release(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.inv.releaseReservation(user, id);
  }

  @Post('inventory/reservations/:id/dispatch')
  dispatch(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.inv.dispatchReservation(user, id);
  }

  @Post('inventory/returns/receive')
  receiveReturn(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { variantId: string; warehouseId: string; quantity: number; reason?: string },
  ) {
    return this.inv.receiveReturnToQuarantine(user, body);
  }

  @Post('inventory/returns/release')
  releaseReturn(
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { variantId: string; warehouseId: string; quantity: number },
  ) {
    return this.inv.releaseQuarantineForResale(user, body);
  }

  // ---- Scheduled Sales & 3-Mode Discount Calculator ----
  @Post('catalog/sales/calculate')
  calcDiscount(
    @Body()
    body: {
      regularPrice: number;
      costPrice?: number;
      discountType: DiscountMode;
      discountValue: number;
    },
  ) {
    return DiscountCalculator.calculate(body);
  }

  @Post('catalog/sales')
  scheduleSale(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      productId: string;
      variantId?: string;
      colorCode?: string;
      name: string;
      regularPrice: number;
      costPrice?: number;
      discountType: DiscountMode;
      discountValue: number;
      startAt: string;
      endAt?: string;
      timezone?: string;
    },
  ) {
    return this.inv.scheduleSale(user, body);
  }

  @Get('catalog/sales')
  listSales(@CurrentUser() user: AuthenticatedUser) {
    return this.inv.listSales(user);
  }

  @Get('catalog/sales/resolve')
  resolvePrice(
    @CurrentUser() user: AuthenticatedUser,
    @Query('productId') productId: string,
    @Query('variantId') variantId: string,
    @Query('colorCode') colorCode?: string,
    @Query('at') at?: string,
  ) {
    return this.inv.resolvePrice(user, { productId, variantId, colorCode, at });
  }
}
