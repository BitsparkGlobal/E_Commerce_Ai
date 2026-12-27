import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  type AuthenticatedUser,
  CurrentUser,
  Roles,
} from '../../auth/decorators/auth.decorators';
import { JwtAuthGuard, RolesGuard } from '../../auth/guards/auth.guards';
import type { SelectionStrategy } from '../algorithms/shipping-algorithms';
import { ShippingService } from '../services/shipping.service';

@ApiTags('Shipping & Pakistani Multi-Courier (M08)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
@Controller('admin/shipping')
export class ShippingController {
  constructor(private readonly shipping: ShippingService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthenticatedUser) {
    return this.shipping.getDashboard(user);
  }

  @Get('providers')
  providers() {
    return this.shipping.listProviderCatalog();
  }

  @Get('couriers')
  listCouriers(@CurrentUser() user: AuthenticatedUser) {
    return this.shipping.listCourierAccounts(user);
  }

  @Post('couriers')
  upsertCourier(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      id?: string;
      providerCode: string;
      accountName: string;
      connectionMode?: string;
      accountNumber?: string;
      originCity?: string;
      codEnabled?: boolean;
      maxWeightKg?: number;
      pickupCutoff?: string;
      isActive?: boolean;
    },
  ) {
    return this.shipping.upsertCourierAccount(user, body);
  }

  @Get('rates')
  listRates(@CurrentUser() user: AuthenticatedUser) {
    return this.shipping.listRateCards(user);
  }

  @Post('rates')
  createRate(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      courierAccountId: string;
      serviceName: string;
      originCity: string;
      destinationCity: string;
      includedWeightKg?: number;
      baseCharge: number;
      incrementKg?: number;
      incrementCharge?: number;
      volumetricDivisor?: number;
      fuelSurchargePct?: number;
      codFeeFixed?: number;
      rtoCharge?: number;
      minDeliveryDays?: number;
      maxDeliveryDays?: number;
      successRatePct?: number;
      rtoRatePct?: number;
    },
  ) {
    return this.shipping.createRateCard(user, body);
  }

  @Post('quotes')
  quote(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      originCity: string;
      destinationCity: string;
      actualWeightKg: number;
      lengthCm: number;
      widthCm: number;
      heightCm: number;
      requiresCod?: boolean;
      strategy?: SelectionStrategy;
    },
  ) {
    return this.shipping.quoteAndRecommend(user, body);
  }

  @Get('shipments')
  listShipments(
    @CurrentUser() user: AuthenticatedUser,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('provider') provider?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.shipping.listShipments(user, {
      search,
      status,
      provider,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 20,
    });
  }

  @Post('shipments')
  book(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      orderId?: string;
      orderNumber?: string;
      warehouseId?: string;
      courierAccountId?: string;
      providerCode?: string;
      customerName: string;
      customerPhone: string;
      originCity?: string;
      destinationCity: string;
      actualWeightKg?: number;
      lengthCm?: number;
      widthCm?: number;
      heightCm?: number;
      shippingCost?: number;
      codFee?: number;
      codAmount?: number;
      idempotencyKey?: string;
    },
  ) {
    return this.shipping.bookShipment(user, body);
  }

  @Post('shipments/:id/tracking')
  ingestTracking(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body()
    body: {
      providerStatus: string;
      normalizedStatus: string;
      location?: string;
      remarks?: string;
      eventTimestamp?: string;
      source?: string;
    },
  ) {
    return this.shipping.ingestTrackingEvent(user, id, body);
  }

  @Get('settlements')
  listSettlements(@CurrentUser() user: AuthenticatedUser) {
    return this.shipping.listSettlements(user);
  }

  @Post('settlements')
  recordSettlement(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      courierAccountId: string;
      codCollected: number;
      shippingExpense: number;
      codFee: number;
      otherDeductions?: number;
      actualSettlement: number;
      bankReference?: string;
    },
  ) {
    return this.shipping.recordSettlement(user, body);
  }

  @Get('riders')
  listRiders(@CurrentUser() user: AuthenticatedUser) {
    return this.shipping.listRiders(user);
  }

  @Post('riders')
  createRider(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      name: string;
      phone: string;
      vehicleType?: string;
      zone?: string;
      maxParcels?: number;
      codLimit?: number;
    },
  ) {
    return this.shipping.createRider(user, body);
  }

  @Post('intelligence/query')
  aiQuery(@CurrentUser() user: AuthenticatedUser, @Body() body: { question: string }) {
    return this.shipping.queryLogisticsAi(user, body.question ?? '');
  }
}
