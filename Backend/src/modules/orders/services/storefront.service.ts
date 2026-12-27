import crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import Decimal from 'decimal.js';
import { PrismaService } from '../../../database/prisma.service';
import type { AuthenticatedUser } from '../../auth/decorators/auth.decorators';
import {
  calculateOrderRiskScore,
  calculateOrderTotals,
  normalizePakistanPhone,
} from '../algorithms/order-algorithms';

const FREE_SHIPPING_THRESHOLD = 5000;
const STANDARD_SHIPPING_FEE = 250;
const EXPRESS_SHIPPING_FEE = 450;

@Injectable()
export class StorefrontService {
  constructor(private readonly prisma: PrismaService) {}

  private async getDefaultOrg() {
    const org = await this.prisma.organization.findFirst({ where: { isActive: true } });
    if (!org) throw new NotFoundException('No active organization found');
    return org;
  }

  private async getDefaultWarehouse(orgId: string) {
    const wh = await this.prisma.warehouse.findFirst({
      where: { organizationId: orgId, isActive: true },
      orderBy: [{ isDefault: 'desc' }, { priority: 'asc' }],
    });
    if (!wh) throw new BadRequestException('No active warehouse configured');
    return wh;
  }

  // ============================================================================
  // PUBLIC CATALOG (READ-ONLY — LIVE 20 PRODUCTS & REAL STOCK!)
  // ============================================================================
  async listPublicCatalog() {
    const org = await this.getDefaultOrg();
    const products = await this.prisma.product.findMany({
      where: { organizationId: org.id, status: 'PUBLISHED', archivedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        primaryCategory: { select: { name: true, slug: true } },
        media: {
          orderBy: { position: 'asc' },
          include: { asset: { select: { derivatives: true } } },
        },
        variants: {
          where: { isActive: true, isExcluded: false, archivedAt: null },
          orderBy: { position: 'asc' },
          include: {
            inventoryBalances: {
              select: { onHand: true, reserved: true, damaged: true, quarantined: true, blocked: true },
            },
          },
        },
      },
    });

    return products.map((p) => {
      const images = p.media
        .map((m) => (m.asset?.derivatives as Record<string, string> | null)?.medium)
        .filter(Boolean) as string[];
      return {
        id: p.id,
        name: p.name,
        slug: p.slug,
        productCode: p.productCode,
        category: p.primaryCategory?.name ?? null,
        shortDescription: p.shortDescription,
        sellingPrice: Number(p.sellingPrice),
        compareAtPrice: p.compareAtPrice ? Number(p.compareAtPrice) : null,
        currency: p.currency,
        images,
        variants: p.variants.map((v) => {
          const available = v.inventoryBalances.reduce(
            (s, b) => s + Math.max(0, b.onHand - b.reserved - b.damaged - b.quarantined - b.blocked),
            0,
          );
          return {
            id: v.id,
            title: v.title,
            sku: v.sku,
            sellingPrice: Number(v.sellingPrice ?? p.sellingPrice),
            compareAtPrice: v.compareAtPrice ? Number(v.compareAtPrice) : p.compareAtPrice ? Number(p.compareAtPrice) : null,
            available,
          };
        }),
      };
    });
  }

  // ============================================================================
  // PERSISTENT CART (GUEST TOKEN — NO PERMANENT STOCK RESERVATION!)
  // ============================================================================
  private async getOrCreateCart(guestToken: string) {
    const org = await this.getDefaultOrg();
    let cart = await this.prisma.shoppingCart.findUnique({
      where: { guestToken },
      include: { items: true },
    });
    if (!cart) {
      cart = await this.prisma.shoppingCart.create({
        data: { organizationId: org.id, guestToken, currency: 'PKR' },
        include: { items: true },
      });
    }
    return cart;
  }

  async getCart(guestToken: string, couponCode?: string) {
    const cart = await this.prisma.shoppingCart.findUnique({
      where: { guestToken },
      include: { items: true },
    });
    if (!cart || cart.items.length === 0) {
      return {
        cartId: cart?.id ?? null,
        items: [],
        subtotal: 0,
        compareAtTotal: 0,
        savings: 0,
        couponDiscount: 0,
        couponCode: null,
        shippingEstimate: 0,
        freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
        remainingForFreeShipping: FREE_SHIPPING_THRESHOLD,
        grandTotal: 0,
        itemCount: 0,
      };
    }

    const variantIds = cart.items.map((i) => i.variantId);
    const variants = await this.prisma.productVariant.findMany({
      where: { id: { in: variantIds } },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            slug: true,
            sellingPrice: true,
            compareAtPrice: true,
            media: {
              take: 1,
              orderBy: { position: 'asc' },
              include: { asset: { select: { derivatives: true } } },
            },
          },
        },
        inventoryBalances: {
          select: { onHand: true, reserved: true, damaged: true, quarantined: true, blocked: true },
        },
      },
    });
    const vMap = new Map(variants.map((v) => [v.id, v]));

    let subtotal = new Decimal(0);
    let compareAtTotal = new Decimal(0);
    let itemCount = 0;

    const hydratedItems = cart.items
      .map((ci) => {
        const v = vMap.get(ci.variantId);
        if (!v) return null;
        const unitPrice = new Decimal(v.sellingPrice ?? v.product.sellingPrice);
        const listPrice = new Decimal(v.compareAtPrice ?? v.product.compareAtPrice ?? unitPrice);
        const lineTotal = unitPrice.times(ci.quantity);
        const available = v.inventoryBalances.reduce(
          (s, b) => s + Math.max(0, b.onHand - b.reserved - b.damaged - b.quarantined - b.blocked),
          0,
        );
        const derivs = (v.product.media[0]?.asset?.derivatives ?? null) as Record<string, string> | null;
        subtotal = subtotal.plus(lineTotal);
        compareAtTotal = compareAtTotal.plus(listPrice.times(ci.quantity));
        itemCount += ci.quantity;
        return {
          variantId: v.id,
          productId: v.product.id,
          productName: v.product.name,
          variantTitle: v.title,
          sku: v.sku,
          thumbnailUrl: derivs?.thumbnail ?? derivs?.small ?? derivs?.medium ?? null,
          quantity: ci.quantity,
          available,
          unitPrice: unitPrice.toNumber(),
          compareAtPrice: listPrice.gt(unitPrice) ? listPrice.toNumber() : null,
          lineTotal: lineTotal.toNumber(),
          outOfStock: available < ci.quantity,
        };
      })
      .filter(Boolean);

    let couponDiscount = new Decimal(0);
    let appliedCoupon: string | null = null;
    if (couponCode?.trim()) {
      const c = await this.prisma.coupon.findUnique({
        where: {
          organizationId_code: {
            organizationId: cart.organizationId,
            code: couponCode.trim().toUpperCase(),
          },
        },
      });
      if (c && c.isActive && subtotal.gte(c.minOrderAmount) && (c.usageLimit === null || c.usedCount < c.usageLimit)) {
        couponDiscount =
          c.discountType === 'PERCENTAGE'
            ? subtotal.times(c.discountValue).dividedBy(100).toDecimalPlaces(2)
            : Decimal.min(subtotal, new Decimal(c.discountValue)).toDecimalPlaces(2);
        if (c.maxDiscount) couponDiscount = Decimal.min(couponDiscount, new Decimal(c.maxDiscount));
        appliedCoupon = c.code;
      }
    }

    const netMerch = Decimal.max(0, subtotal.minus(couponDiscount));
    const shippingEstimate = netMerch.gte(FREE_SHIPPING_THRESHOLD) ? 0 : STANDARD_SHIPPING_FEE;
    const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD - netMerch.toNumber());
    const savings = Decimal.max(0, compareAtTotal.minus(subtotal)).plus(couponDiscount);

    return {
      cartId: cart.id,
      items: hydratedItems,
      subtotal: subtotal.toDecimalPlaces(2).toNumber(),
      compareAtTotal: compareAtTotal.toDecimalPlaces(2).toNumber(),
      savings: savings.toDecimalPlaces(2).toNumber(),
      couponDiscount: couponDiscount.toNumber(),
      couponCode: appliedCoupon,
      shippingEstimate,
      freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
      remainingForFreeShipping,
      grandTotal: netMerch.plus(shippingEstimate).toDecimalPlaces(2).toNumber(),
      itemCount,
    };
  }

  async addToCart(guestToken: string, variantId: string, quantity = 1) {
    if (quantity <= 0) throw new BadRequestException('Quantity must be positive');
    const cart = await this.getOrCreateCart(guestToken);
    const variant = await this.prisma.productVariant.findUnique({ where: { id: variantId } });
    if (!variant || !variant.isActive) throw new NotFoundException('Variant unavailable');

    const existing = await this.prisma.cartItem.findUnique({
      where: { cartId_variantId: { cartId: cart.id, variantId } },
    });
    const nextQty = Math.min(20, (existing?.quantity ?? 0) + quantity);
    if (existing) {
      await this.prisma.cartItem.update({
        where: { cartId_variantId: { cartId: cart.id, variantId } },
        data: { quantity: nextQty },
      });
    } else {
      await this.prisma.cartItem.create({
        data: { cartId: cart.id, variantId, quantity: nextQty },
      });
    }
    return this.getCart(guestToken);
  }

  async updateCartItem(guestToken: string, variantId: string, quantity: number) {
    const cart = await this.getOrCreateCart(guestToken);
    if (quantity <= 0) {
      await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id, variantId } });
    } else {
      await this.prisma.cartItem.updateMany({
        where: { cartId: cart.id, variantId },
        data: { quantity: Math.min(20, quantity) },
      });
    }
    return this.getCart(guestToken);
  }

  async removeCartItem(guestToken: string, variantId: string) {
    const cart = await this.getOrCreateCart(guestToken);
    await this.prisma.cartItem.deleteMany({ where: { cartId: cart.id, variantId } });
    return this.getCart(guestToken);
  }

  // ============================================================================
  // GUEST & AUTHENTICATED CHECKOUT (ATOMIC STOCK RESERVATION + IDEMPOTENCY)
  // ============================================================================
  async confirmCheckout(
    guestToken: string,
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
    if (!body.customerName?.trim() || !body.customerPhone?.trim() || !body.city?.trim() || !body.streetLine?.trim()) {
      throw new BadRequestException('Name, phone, city, and street address are required.');
    }
    const cartData = await this.getCart(guestToken, body.couponCode);
    if (cartData.items.length === 0) {
      throw new BadRequestException('Your shopping cart is empty.');
    }

    const org = await this.getDefaultOrg();
    const wh = await this.getDefaultWarehouse(org.id);

    if (body.idempotencyKey) {
      const existing = await this.prisma.order.findUnique({
        where: {
          organizationId_idempotencyKey: {
            organizationId: org.id,
            idempotencyKey: body.idempotencyKey,
          },
        },
        include: { items: true },
      });
      if (existing) {
        return {
          orderNumber: existing.orderNumber,
          trackingToken: existing.trackingToken,
          grandTotal: Number(existing.grandTotal),
          paymentMethod: existing.paymentMethod,
          orderStatus: existing.orderStatus,
          deduplicated: true,
        };
      }
    }

    const phone = normalizePakistanPhone(body.customerPhone);
    const shippingCharge =
      body.deliveryMethod === 'PICKUP'
        ? 0
        : body.deliveryMethod === 'EXPRESS'
          ? EXPRESS_SHIPPING_FEE
          : cartData.shippingEstimate;

    const validItems = (cartData.items as Array<{
      variantId: string;
      productId: string;
      productName: string;
      variantTitle: string;
      sku: string;
      thumbnailUrl: string | null;
      quantity: number;
      unitPrice: number;
    }>).slice().sort((a, b) => a.variantId.localeCompare(b.variantId));

    const variantCosts = await this.prisma.productVariant.findMany({
      where: { id: { in: validItems.map((i) => i.variantId) } },
      select: {
        id: true,
        costPrice: true,
        product: { select: { costPrice: true } },
      },
    });
    const costMap = new Map(
      variantCosts.map((vc) => [vc.id, new Decimal(vc.costPrice ?? vc.product.costPrice ?? 0)]),
    );
    const estimatedCost = validItems.reduce(
      (sum, item) => sum.plus((costMap.get(item.variantId) ?? new Decimal(0)).times(item.quantity)),
      new Decimal(0),
    );

    const totals = calculateOrderTotals({
      lines: validItems.map((i) => ({ listPrice: i.unitPrice, quantity: i.quantity })),
      couponType: cartData.couponDiscount > 0 ? 'FIXED' : null,
      couponValue: cartData.couponDiscount,
      shippingCharge,
    });

    const risk = calculateOrderRiskScore({
      orderTotal: totals.grandTotal.toNumber(),
      totalQuantity: cartData.itemCount,
      isCod: (body.paymentMethod ?? 'COD') === 'COD',
      hasEmail: Boolean(body.customerEmail?.trim()),
      hasFullAddress: true,
    });

    let created;
    try {
      created = await this.prisma.$transaction(async (tx) => {
        const year = new Date().getUTCFullYear();
        const seq = await tx.orderSequence.upsert({
          where: { organizationId_year: { organizationId: org.id, year } },
          update: { lastValue: { increment: 1 } },
          create: { organizationId: org.id, year, lastValue: 1 },
        });
        const orderNumber = `FRM-ORD-${year}-${String(seq.lastValue).padStart(6, '0')}`;
        const trackingToken = crypto.randomBytes(20).toString('hex');

        if (cartData.couponCode) {
          const aff = await tx.$executeRaw`
            UPDATE ord_coupons
            SET usedCount = usedCount + 1
            WHERE organizationId = ${org.id}
              AND code = ${cartData.couponCode}
              AND (usageLimit IS NULL OR usedCount < usageLimit)
          `;
          if (Number(aff) === 0) {
            throw new ConflictException('Coupon limit reached concurrently.');
          }
        }

        const itemRecords = [];
        for (let i = 0; i < validItems.length; i++) {
          const item = validItems[i];
          const affected = await tx.$executeRaw`
            UPDATE inv_balances
            SET reserved = reserved + ${item.quantity}, version = version + 1, updatedAt = NOW()
            WHERE organizationId = ${org.id}
              AND variantId = ${item.variantId}
              AND warehouseId = ${wh.id}
              AND (onHand - reserved - damaged - quarantined - blocked) >= ${item.quantity}
          `;
          if (Number(affected) === 0) {
            throw new ConflictException(`Insufficient stock for ${item.productName} (${item.variantTitle}).`);
          }

          const bal = await tx.inventoryBalance.findUnique({
            where: {
              organizationId_variantId_warehouseId: {
                organizationId: org.id,
                variantId: item.variantId,
                warehouseId: wh.id,
              },
            },
          });

          const res = await tx.inventoryReservation.create({
            data: {
              organizationId: org.id,
              variantId: item.variantId,
              warehouseId: wh.id,
              quantity: item.quantity,
              status: 'ACTIVE',
              referenceId: orderNumber,
              idempotencyKey: `CHK-RES:${orderNumber}:${item.variantId}`,
              expiresAt: new Date(Date.now() + 72 * 3600 * 1000),
            },
          });

          await tx.inventoryMovement.create({
            data: {
              organizationId: org.id,
              variantId: item.variantId,
              warehouseId: wh.id,
              type: 'ORDER_RESERVATION',
              quantityDelta: 0,
              reservedDelta: item.quantity,
              previousOnHand: bal?.onHand ?? 0,
              newOnHand: bal?.onHand ?? 0,
              referenceType: 'ORDER',
              referenceId: orderNumber,
              reason: `Reserved for storefront checkout ${orderNumber}`,
              idempotencyKey: `CHK-MOV-RES:${orderNumber}:${item.variantId}`,
            },
          });

          const unitCost = costMap.get(item.variantId) ?? new Decimal(0);
          itemRecords.push({
            productId: item.productId,
            variantId: item.variantId,
            warehouseId: wh.id,
            reservationId: res.id,
            productTitle: item.productName,
            variantTitle: item.variantTitle,
            sku: item.sku,
            thumbnailUrl: item.thumbnailUrl,
            quantity: item.quantity,
            unitCost,
            listPrice: item.unitPrice,
            unitPrice: item.unitPrice,
            lineTotal: totals.lines[i].lineTotal,
          });
        }

        const order = await tx.order.create({
          data: {
            organizationId: org.id,
            orderNumber,
            trackingToken,
            salesChannel: 'WEBSITE',
            orderStatus: risk.level === 'REVIEW' ? 'UNDER_REVIEW' : 'CONFIRMED',
            paymentStatus: 'UNPAID',
            fulfillmentStatus: 'RESERVED',
            shipmentStatus: 'READY_TO_SHIP',
            paymentMethod: body.paymentMethod ?? 'COD',
            currency: 'PKR',
            customerName: body.customerName.trim(),
            customerPhone: phone,
            customerEmail: body.customerEmail?.trim() || null,
            shippingCity: body.city.trim(),
            grossSubtotal: totals.grossSubtotal,
            couponCode: cartData.couponCode,
            couponDiscountTotal: totals.couponDiscountTotal,
            shippingCharge: totals.shippingCharge,
            grandTotal: totals.grandTotal,
            codAmount: (body.paymentMethod ?? 'COD') === 'COD' ? totals.grandTotal : new Decimal(0),
            estimatedCost: estimatedCost.toDecimalPlaces(2),
            riskScore: risk.score,
            riskLevel: risk.level,
            riskSignals: risk.signals,
            idempotencyKey: body.idempotencyKey ?? null,
            confirmedAt: risk.level === 'REVIEW' ? null : new Date(),
            items: { create: itemRecords },
            addresses: {
              create: {
                type: 'SHIPPING',
                fullName: body.customerName.trim(),
                phone,
                province: body.province ?? null,
                city: body.city.trim(),
                area: body.area ?? null,
                postalCode: body.postalCode ?? null,
                streetLine: body.streetLine.trim(),
                landmark: body.landmark ?? null,
                instructions: body.deliveryInstructions ?? null,
              },
            },
            statusHistory: {
              create: {
                field: 'ORDER',
                previousStatus: null,
                newStatus: risk.level === 'REVIEW' ? 'UNDER_REVIEW' : 'CONFIRMED',
                reason: 'Customer storefront checkout confirmed',
              },
            },
          },
        });

        if (cartData.cartId) {
          await tx.cartItem.deleteMany({ where: { cartId: cartData.cartId } });
        }
        return order;
      });
    } catch (err) {
      if ((err as { code?: string })?.code === 'P2002' && body.idempotencyKey) {
        const existing = await this.prisma.order.findUnique({
          where: {
            organizationId_idempotencyKey: {
              organizationId: org.id,
              idempotencyKey: body.idempotencyKey,
            },
          },
        });
        if (existing) {
          return {
            orderNumber: existing.orderNumber,
            trackingToken: existing.trackingToken,
            grandTotal: Number(existing.grandTotal),
            paymentMethod: existing.paymentMethod,
            orderStatus: existing.orderStatus,
            deduplicated: true,
          };
        }
      }
      throw err;
    }

    return {
      orderNumber: created.orderNumber,
      trackingToken: created.trackingToken,
      grandTotal: Number(created.grandTotal),
      paymentMethod: created.paymentMethod,
      orderStatus: created.orderStatus,
      deduplicated: false,
    };
  }

  // ============================================================================
  // ADMIN COUPON MANAGEMENT (PHASE 5.21.10)
  // ============================================================================
  listCoupons(user: AuthenticatedUser) {
    return this.prisma.coupon.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { createdAt: 'desc' },
    });
  }

  createCoupon(
    user: AuthenticatedUser,
    body: {
      code: string;
      discountType: 'PERCENTAGE' | 'FIXED';
      discountValue: number;
      minOrderAmount?: number;
      maxDiscount?: number;
      usageLimit?: number;
    },
  ) {
    if (!body.code?.trim() || body.discountValue <= 0) {
      throw new BadRequestException('Valid coupon code and positive discount value required.');
    }
    return this.prisma.coupon.create({
      data: {
        organizationId: user.organizationId,
        code: body.code.trim().toUpperCase(),
        discountType: body.discountType,
        discountValue: body.discountValue,
        minOrderAmount: body.minOrderAmount ?? 0,
        maxDiscount: body.maxDiscount ?? null,
        usageLimit: body.usageLimit ?? null,
      },
    });
  }

  async toggleCoupon(user: AuthenticatedUser, id: string) {
    const c = await this.prisma.coupon.findFirst({ where: { id, organizationId: user.organizationId } });
    if (!c) throw new NotFoundException('Coupon not found');
    return this.prisma.coupon.update({ where: { id }, data: { isActive: !c.isActive } });
  }
}
