import { Body, Controller, Delete, Get, Headers, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  type AuthenticatedUser,
  CurrentUser,
  Roles,
} from '../../auth/decorators/auth.decorators';
import { JwtAuthGuard, RolesGuard } from '../../auth/guards/auth.guards';
import { StorefrontService } from '../services/storefront.service';

@ApiTags('Storefront Cart, Checkout & Coupons (Phase 5.21)')
@Controller()
export class StorefrontController {
  constructor(private readonly sf: StorefrontService) {}

  // ---- Public Storefront Catalog ----
  @Get('storefront/catalog')
  catalog() {
    return this.sf.listPublicCatalog();
  }

  // ---- Persistent Guest / Customer Cart ----
  @Get('cart')
  getCart(@Headers('x-guest-token') guestToken?: string, @Query('coupon') coupon?: string) {
    const token = guestToken?.trim() || 'anon-default';
    return this.sf.getCart(token, coupon);
  }

  @Post('cart/items')
  addItem(
    @Headers('x-guest-token') guestToken: string | undefined,
    @Body() body: { variantId: string; quantity?: number },
  ) {
    return this.sf.addToCart(guestToken?.trim() || 'anon-default', body.variantId, body.quantity ?? 1);
  }

  @Patch('cart/items/:variantId')
  updateItem(
    @Headers('x-guest-token') guestToken: string | undefined,
    @Param('variantId') variantId: string,
    @Body() body: { quantity: number },
  ) {
    return this.sf.updateCartItem(guestToken?.trim() || 'anon-default', variantId, body.quantity);
  }

  @Delete('cart/items/:variantId')
  removeItem(
    @Headers('x-guest-token') guestToken: string | undefined,
    @Param('variantId') variantId: string,
  ) {
    return this.sf.removeCartItem(guestToken?.trim() || 'anon-default', variantId);
  }

  @Post('checkout/confirm')
  confirmCheckout(
    @Headers('x-guest-token') guestToken: string | undefined,
    @Body()
    body: {
      customerName: string;
      customerPhone: string;
      customerEmail?: string;
      province?: string;
      city: string;
      area?: string;
      postalCode?: string;
      streetLine: string;
      landmark?: string;
      deliveryInstructions?: string;
      deliveryMethod?: 'STANDARD' | 'EXPRESS' | 'PICKUP';
      paymentMethod?: 'COD' | 'BANK_TRANSFER';
      couponCode?: string;
      idempotencyKey?: string;
    },
  ) {
    return this.sf.confirmCheckout(guestToken?.trim() || 'anon-default', body);
  }

  // ---- Admin Coupon Management ----
  @Get('admin/orders/coupons')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  listCoupons(@CurrentUser() user: AuthenticatedUser) {
    return this.sf.listCoupons(user);
  }

  @Post('admin/orders/coupons')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  createCoupon(
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      code: string;
      discountType: 'PERCENTAGE' | 'FIXED';
      discountValue: number;
      minOrderAmount?: number;
      maxDiscount?: number;
      usageLimit?: number;
    },
  ) {
    return this.sf.createCoupon(user, body);
  }

  @Post('admin/orders/coupons/:id/toggle')
  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  toggleCoupon(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.sf.toggleCoupon(user, id);
  }
}
