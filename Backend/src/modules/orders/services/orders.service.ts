import crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import Decimal from 'decimal.js';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../../../database/prisma.service';
import type { AuthenticatedUser } from '../../auth/decorators/auth.decorators';
import { DashboardCacheService } from '../../dashboard/services/dashboard-cache.service';
import { DashboardGateway } from '../../dashboard/gateways/dashboard.gateway';
import {
  calculateOrderRiskScore,
  calculateOrderTotals,
  canTransitionOrderStatus,
  normalizePakistanPhone,
} from '../algorithms/order-algorithms';

export interface CreateOrderInput {
  salesChannel?: string;
  paymentMethod?: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  shippingCity?: string;
  shippingProvince?: string;
  shippingArea?: string;
  shippingPostalCode?: string;
  shippingStreetLine?: string;
  shippingLandmark?: string;
  deliveryInstructions?: string;
  couponCode?: string;
  orderDiscount?: number;
  shippingCharge?: number;
  codCharge?: number;
  advancePayment?: number;
  customerNote?: string;
  confirmImmediately?: boolean;
  idempotencyKey?: string;
  items: Array<{
    variantId: string;
    warehouseId?: string;
    quantity: number;
    discountPct?: number;
    discountFixed?: number;
  }>;
}

@Injectable()
export class OrdersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: DashboardCacheService,
    private readonly gateway: DashboardGateway,
  ) {}

  private async emit(orgId: string, event: string, payload: Record<string, unknown> = {}) {
    await this.cache.invalidateOrganization(orgId);
    this.gateway.emitToOrganization(orgId, 'dashboard.updated', { event, ...payload });
  }

  private async nextOrderNumber(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    orgId: string,
  ): Promise<string> {
    const year = new Date().getUTCFullYear();
    const seq = await tx.orderSequence.upsert({
      where: { organizationId_year: { organizationId: orgId, year } },
      update: { lastValue: { increment: 1 } },
      create: { organizationId: orgId, year, lastValue: 1 },
    });
    return `FRM-ORD-${year}-${String(seq.lastValue).padStart(6, '0')}`;
  }

  // ============================================================================
  // DASHBOARD ANALYTICS (PHASE 5.3)
  // ============================================================================
  async getDashboard(user: AuthenticatedUser) {
    const orgId = user.organizationId;
    const orders = await this.prisma.order.findMany({
      where: { organizationId: orgId },
      orderBy: { createdAt: 'desc' },
      take: 500,
    });

    let grossPlacedValue = new Decimal(0);
    let confirmedValue = new Decimal(0);
    let collectedPayments = new Decimal(0);
    let codOutstanding = new Decimal(0);
    let pendingConfirmation = 0;
    let underReview = 0;
    let processing = 0;
    let readyToShip = 0;
    let inTransit = 0;
    let delivered = 0;
    let cancelled = 0;

    const byStatus = new Map<string, number>();
    const byPayment = new Map<string, number>();
    const byCity = new Map<string, { city: string; orders: number; value: number }>();
    const byChannel = new Map<string, { channel: string; orders: number; value: number }>();

    for (const o of orders) {
      const total = new Decimal(o.grandTotal);
      grossPlacedValue = grossPlacedValue.plus(total);
      collectedPayments = collectedPayments.plus(o.paidAmount);
      if (['CONFIRMED', 'PROCESSING', 'COMPLETED'].includes(o.orderStatus)) {
        confirmedValue = confirmedValue.plus(total);
      }
      if (o.paymentMethod === 'COD' && !o.codSettled && o.orderStatus !== 'CANCELLED') {
        codOutstanding = codOutstanding.plus(Decimal.max(0, new Decimal(o.codAmount).minus(o.codCollectedAmount)));
      }

      if (o.orderStatus === 'PENDING_CONFIRMATION' || o.orderStatus === 'DRAFT') pendingConfirmation++;
      if (o.orderStatus === 'UNDER_REVIEW') underReview++;
      if (o.orderStatus === 'PROCESSING' || o.orderStatus === 'CONFIRMED') processing++;
      if (o.shipmentStatus === 'READY_TO_SHIP') readyToShip++;
      if (o.shipmentStatus === 'DISPATCHED' || o.shipmentStatus === 'IN_TRANSIT') inTransit++;
      if (o.shipmentStatus === 'DELIVERED') delivered++;
      if (o.orderStatus === 'CANCELLED') cancelled++;

      byStatus.set(o.orderStatus, (byStatus.get(o.orderStatus) ?? 0) + 1);
      byPayment.set(o.paymentMethod, (byPayment.get(o.paymentMethod) ?? 0) + 1);

      const city = o.shippingCity || 'Unspecified';
      const cPrev = byCity.get(city) ?? { city, orders: 0, value: 0 };
      cPrev.orders += 1;
      cPrev.value += total.toNumber();
      byCity.set(city, cPrev);

      const chPrev = byChannel.get(o.salesChannel) ?? { channel: o.salesChannel, orders: 0, value: 0 };
      chPrev.orders += 1;
      chPrev.value += total.toNumber();
      byChannel.set(o.salesChannel, chPrev);
    }

    const avgOrderValue =
      orders.length > 0 ? grossPlacedValue.dividedBy(orders.length).toDecimalPlaces(2).toNumber() : 0;

    return {
      kpis: {
        totalOrders: orders.length,
        grossPlacedValue: grossPlacedValue.toDecimalPlaces(2).toNumber(),
        confirmedValue: confirmedValue.toDecimalPlaces(2).toNumber(),
        collectedPayments: collectedPayments.toDecimalPlaces(2).toNumber(),
        codOutstanding: codOutstanding.toDecimalPlaces(2).toNumber(),
        avgOrderValue,
        pendingConfirmation,
        underReview,
        processing,
        readyToShip,
        inTransit,
        delivered,
        cancelled,
      },
      charts: {
        byStatus: Array.from(byStatus.entries()).map(([status, count]) => ({ status, count })),
        byPayment: Array.from(byPayment.entries()).map(([method, count]) => ({ method, count })),
        byCity: Array.from(byCity.values()).sort((a, b) => b.value - a.value).slice(0, 8),
        byChannel: Array.from(byChannel.values()).sort((a, b) => b.orders - a.orders),
      },
      recentOrders: orders.slice(0, 8).map((o) => ({
        ...o,
        grandTotal: Number(o.grandTotal),
        paidAmount: Number(o.paidAmount),
        codAmount: Number(o.codAmount),
      })),
    };
  }

  // ============================================================================
  // ORDER EXPLORER (PHASE 5.4)
  // ============================================================================
  async listOrders(
    user: AuthenticatedUser,
    query: { search?: string; status?: string; paymentStatus?: string; channel?: string; page?: number; limit?: number },
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const skip = (page - 1) * limit;

    const where = {
      organizationId: user.organizationId,
      ...(query.status ? { orderStatus: query.status } : {}),
      ...(query.paymentStatus ? { paymentStatus: query.paymentStatus } : {}),
      ...(query.channel ? { salesChannel: query.channel } : {}),
      ...(query.search
        ? {
            OR: [
              { orderNumber: { contains: query.search } },
              { customerName: { contains: query.search } },
              { customerPhone: { contains: query.search } },
              { shippingCity: { contains: query.search } },
              { trackingNumber: { contains: query.search } },
              { items: { some: { sku: { contains: query.search } } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: { items: true },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      items: items.map((o) => ({
        ...o,
        grandTotal: Number(o.grandTotal),
        paidAmount: Number(o.paidAmount),
        codAmount: Number(o.codAmount),
        codCollectedAmount: Number(o.codCollectedAmount),
        totalQuantity: o.items.reduce((s, i) => s + i.quantity, 0),
        itemCount: o.items.length,
        thumbnails: o.items.map((i) => i.thumbnailUrl).filter(Boolean).slice(0, 3),
      })),
      meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  async getOrder(user: AuthenticatedUser, id: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, organizationId: user.organizationId },
      include: {
        items: true,
        addresses: true,
        payments: { orderBy: { createdAt: 'desc' } },
        statusHistory: { orderBy: { createdAt: 'desc' } },
        notes: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!order) throw new NotFoundException('Order not found');
    return {
      ...order,
      grossSubtotal: Number(order.grossSubtotal),
      itemDiscountTotal: Number(order.itemDiscountTotal),
      orderDiscountTotal: Number(order.orderDiscountTotal),
      couponDiscountTotal: Number(order.couponDiscountTotal),
      taxTotal: Number(order.taxTotal),
      shippingCharge: Number(order.shippingCharge),
      codCharge: Number(order.codCharge),
      grandTotal: Number(order.grandTotal),
      paidAmount: Number(order.paidAmount),
      codAmount: Number(order.codAmount),
      codCollectedAmount: Number(order.codCollectedAmount),
      estimatedCost: Number(order.estimatedCost),
      outstandingBalance: Math.max(0, Number(order.grandTotal) - Number(order.paidAmount)),
    };
  }

  // ============================================================================
  // ATOMIC ORDER CREATION & STOCK RESERVATION (PHASE 5.5 & 5.12)
  // ============================================================================
  async createOrder(user: AuthenticatedUser, input: CreateOrderInput) {
    if (!input.items?.length) throw new BadRequestException('Order requires at least one item');
    if (!input.customerName?.trim() || !input.customerPhone?.trim()) {
      throw new BadRequestException('Customer name and phone are required');
    }

    if (input.idempotencyKey) {
      const existing = await this.prisma.order.findUnique({
        where: {
          organizationId_idempotencyKey: {
            organizationId: user.organizationId,
            idempotencyKey: input.idempotencyKey,
          },
        },
        include: { items: true, addresses: true, payments: true },
      });
      if (existing) return existing;
    }

    const phone = normalizePakistanPhone(input.customerPhone);
    const orgId = user.organizationId;

    // Resolve variants + default warehouse
    const defaultWh = await this.prisma.warehouse.findFirst({
      where: { organizationId: orgId, isActive: true },
      orderBy: [{ isDefault: 'desc' }, { priority: 'asc' }],
    });
    if (!defaultWh) throw new BadRequestException('No active warehouse found');

    const variantIds = Array.from(new Set(input.items.map((i) => i.variantId)));
    const variants = await this.prisma.productVariant.findMany({
      where: { organizationId: orgId, id: { in: variantIds } },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            costPrice: true,
            sellingPrice: true,
            media: {
              take: 1,
              orderBy: { position: 'asc' },
              include: { asset: { select: { derivatives: true } } },
            },
          },
        },
      },
    });
    const vMap = new Map(variants.map((v) => [v.id, v]));

    // Validate coupon if provided
    let couponRecord: {
      id: string;
      code: string;
      discountType: string;
      discountValue: Decimal;
      maxDiscount: Decimal | null;
      minOrderAmount: Decimal;
      usageLimit: number | null;
      usedCount: number;
    } | null = null;
    if (input.couponCode?.trim()) {
      const c = await this.prisma.coupon.findUnique({
        where: { organizationId_code: { organizationId: orgId, code: input.couponCode.trim().toUpperCase() } },
      });
      if (!c || !c.isActive) throw new BadRequestException('Invalid or inactive coupon code');
      if (c.usageLimit !== null && c.usedCount >= c.usageLimit) {
        throw new ConflictException('Coupon usage limit reached');
      }
      couponRecord = {
        id: c.id,
        code: c.code,
        discountType: c.discountType,
        discountValue: new Decimal(c.discountValue),
        maxDiscount: c.maxDiscount ? new Decimal(c.maxDiscount) : null,
        minOrderAmount: new Decimal(c.minOrderAmount),
        usageLimit: c.usageLimit,
        usedCount: c.usedCount,
      };
    }

    // Authoritative Decimal.js Calculation
    const calcInput = input.items.map((item) => {
      const v = vMap.get(item.variantId);
      if (!v) throw new NotFoundException(`Variant ${item.variantId} not found`);
      if (item.quantity <= 0) throw new BadRequestException('Item quantity must be positive');
      return {
        id: v.id,
        listPrice: v.sellingPrice ?? v.product.sellingPrice ?? 0,
        quantity: item.quantity,
        discountPct: item.discountPct ?? 0,
        discountFixed: item.discountFixed ?? 0,
      };
    });

    const totals = calculateOrderTotals({
      lines: calcInput,
      couponType: couponRecord ? (couponRecord.discountType as 'PERCENTAGE' | 'FIXED') : null,
      couponValue: couponRecord?.discountValue ?? 0,
      couponMaxDiscount: couponRecord?.maxDiscount ?? null,
      orderDiscount: input.orderDiscount ?? 0,
      shippingCharge: input.shippingCharge ?? 0,
      codCharge: input.codCharge ?? 0,
      advancePayment: input.advancePayment ?? 0,
    });

    const totalQty = input.items.reduce((s, i) => s + i.quantity, 0);
    const recentSamePhone = await this.prisma.order.count({
      where: {
        organizationId: orgId,
        customerPhone: phone,
        createdAt: { gte: new Date(Date.now() - 24 * 3600 * 1000) },
      },
    });
    const risk = calculateOrderRiskScore({
      orderTotal: totals.grandTotal.toNumber(),
      totalQuantity: totalQty,
      isCod: (input.paymentMethod ?? 'COD') === 'COD',
      hasEmail: Boolean(input.customerEmail?.trim()),
      hasFullAddress: Boolean(input.shippingStreetLine?.trim() && input.shippingCity?.trim()),
      recentSamePhoneOrders: recentSamePhone,
    });

    const shouldReserve = input.confirmImmediately !== false;
    const initialStatus = shouldReserve
      ? risk.level === 'REVIEW'
        ? 'UNDER_REVIEW'
        : 'CONFIRMED'
      : 'DRAFT';
    const paymentMethod = input.paymentMethod ?? 'COD';
    const paidAmount = totals.advancePayment;
    const paymentStatus = paidAmount.gte(totals.grandTotal) && totals.grandTotal.gt(0)
      ? 'PAID'
      : paidAmount.gt(0)
        ? 'PARTIALLY_PAID'
        : 'UNPAID';

    const estimatedCost = input.items.reduce((s, item) => {
      const v = vMap.get(item.variantId)!;
      return s.plus(new Decimal(v.costPrice ?? v.product.costPrice ?? 0).times(item.quantity));
    }, new Decimal(0));

    // Single Atomic Transaction: Sequence + Order + Stock Reservation + Coupon + Ledger
    const sortedItems = input.items
      .map((item, idx) => ({ item, lineCalc: totals.lines[idx] }))
      .sort((a, b) => a.item.variantId.localeCompare(b.item.variantId));

    let created;
    try {
      created = await this.prisma.$transaction(async (tx) => {
        const orderNumber = await this.nextOrderNumber(tx, orgId);
        const trackingToken = crypto.randomBytes(20).toString('hex');

        if (couponRecord) {
          const affectedCoupon = await tx.$executeRaw`
            UPDATE ord_coupons
            SET usedCount = usedCount + 1
            WHERE id = ${couponRecord.id}
              AND (usageLimit IS NULL OR usedCount < usageLimit)
          `;
          if (Number(affectedCoupon) === 0) {
            throw new ConflictException('Coupon usage limit reached concurrently');
          }
        }

        // Deterministic sorted stock reservation when confirming
        const itemRecords: Array<{
          productId: string;
          variantId: string;
          warehouseId: string;
          reservationId: string | null;
          productTitle: string;
          variantTitle: string;
          sku: string;
          thumbnailUrl: string | null;
          quantity: number;
          unitCost: Decimal;
          listPrice: Decimal;
          discountPct: number;
          discountAmount: Decimal;
          unitPrice: Decimal;
          lineTotal: Decimal;
        }> = [];

        for (let i = 0; i < sortedItems.length; i++) {
          const { item: reqItem, lineCalc } = sortedItems[i];
          const v = vMap.get(reqItem.variantId)!;
          const whId = reqItem.warehouseId || defaultWh.id;
          let reservationId: string | null = null;

        if (shouldReserve) {
          const affected = await tx.$executeRaw`
            UPDATE inv_balances
            SET reserved = reserved + ${reqItem.quantity}, version = version + 1, updatedAt = NOW()
            WHERE organizationId = ${orgId}
              AND variantId = ${v.id}
              AND warehouseId = ${whId}
              AND (onHand - reserved - damaged - quarantined - blocked) >= ${reqItem.quantity}
          `;
          if (Number(affected) === 0) {
            throw new ConflictException(`Insufficient available stock for ${v.sku}`);
          }

          const bal = await tx.inventoryBalance.findUnique({
            where: {
              organizationId_variantId_warehouseId: {
                organizationId: orgId,
                variantId: v.id,
                warehouseId: whId,
              },
            },
          });

          const res = await tx.inventoryReservation.create({
            data: {
              organizationId: orgId,
              variantId: v.id,
              warehouseId: whId,
              quantity: reqItem.quantity,
              status: 'ACTIVE',
              referenceId: orderNumber,
              idempotencyKey: `ORD-RES:${orderNumber}:${v.id}:${i}`,
              expiresAt: new Date(Date.now() + 72 * 3600 * 1000),
            },
          });
          reservationId = res.id;

          await tx.inventoryMovement.create({
            data: {
              organizationId: orgId,
              variantId: v.id,
              warehouseId: whId,
              type: 'ORDER_RESERVATION',
              quantityDelta: 0,
              reservedDelta: reqItem.quantity,
              previousOnHand: bal?.onHand ?? 0,
              newOnHand: bal?.onHand ?? 0,
              referenceType: 'ORDER',
              referenceId: orderNumber,
              reason: `Reserved for order ${orderNumber}`,
              idempotencyKey: `ORD-MOV-RES:${orderNumber}:${v.id}:${i}`,
              actorId: user.id,
            },
          });
        }

        const derivs = (v.product.media[0]?.asset?.derivatives ?? null) as Record<string, string> | null;
        itemRecords.push({
          productId: v.product.id,
          variantId: v.id,
          warehouseId: whId,
          reservationId,
          productTitle: v.product.name,
          variantTitle: v.title,
          sku: v.sku,
          thumbnailUrl: derivs?.thumbnail ?? derivs?.small ?? derivs?.medium ?? null,
          quantity: reqItem.quantity,
          unitCost: new Decimal(v.costPrice ?? v.product.costPrice ?? 0),
          listPrice: new Decimal(v.sellingPrice ?? v.product.sellingPrice ?? 0),
          discountPct: reqItem.discountPct ?? 0,
          discountAmount: lineCalc.itemDiscount,
          unitPrice: lineCalc.unitPrice,
          lineTotal: lineCalc.lineTotal,
        });
      }

      const order = await tx.order.create({
        data: {
          organizationId: orgId,
          orderNumber,
          trackingToken,
          salesChannel: input.salesChannel ?? 'MANUAL_ADMIN',
          orderStatus: initialStatus,
          paymentStatus,
          fulfillmentStatus: shouldReserve ? 'RESERVED' : 'UNALLOCATED',
          shipmentStatus: shouldReserve ? 'READY_TO_SHIP' : 'NOT_SHIPPED',
          paymentMethod,
          currency: 'PKR',
          customerName: input.customerName.trim(),
          customerPhone: phone,
          customerEmail: input.customerEmail?.trim() || null,
          shippingCity: input.shippingCity?.trim() || null,
          grossSubtotal: totals.grossSubtotal,
          itemDiscountTotal: totals.itemDiscountTotal,
          orderDiscountTotal: totals.orderDiscountTotal,
          couponCode: couponRecord?.code ?? null,
          couponDiscountTotal: totals.couponDiscountTotal,
          taxTotal: totals.taxTotal,
          shippingCharge: totals.shippingCharge,
          codCharge: totals.codCharge,
          grandTotal: totals.grandTotal,
          paidAmount,
          codAmount: paymentMethod === 'COD' ? totals.remainingCod : new Decimal(0),
          estimatedCost: estimatedCost.toDecimalPlaces(2),
          riskScore: risk.score,
          riskLevel: risk.level,
          riskSignals: risk.signals,
          customerNote: input.customerNote || null,
          idempotencyKey: input.idempotencyKey || null,
          createdById: user.id,
          confirmedAt: initialStatus === 'CONFIRMED' ? new Date() : null,
          items: { create: itemRecords },
          addresses: input.shippingStreetLine || input.shippingCity
            ? {
                create: {
                  type: 'SHIPPING',
                  fullName: input.customerName.trim(),
                  phone,
                  city: input.shippingCity?.trim() || 'Karachi',
                  province: input.shippingProvince || null,
                  area: input.shippingArea || null,
                  postalCode: input.shippingPostalCode || null,
                  streetLine: input.shippingStreetLine?.trim() || '—',
                  landmark: input.shippingLandmark || null,
                  instructions: input.deliveryInstructions || null,
                },
              }
            : undefined,
          payments: paidAmount.gt(0)
            ? {
                create: {
                  paymentNumber: `PAY-${orderNumber}-ADV`,
                  method: 'ADVANCE',
                  amount: paidAmount,
                  status: 'CAPTURED',
                  reference: 'Initial advance payment',
                  verifiedById: user.id,
                },
              }
            : undefined,
          statusHistory: {
            create: {
              field: 'ORDER',
              previousStatus: null,
              newStatus: initialStatus,
              reason: shouldReserve ? 'Order created & stock reserved' : 'Draft order saved',
              actorId: user.id,
            },
          },
        },
        include: { items: true, addresses: true, payments: true, statusHistory: true },
      });

      return order;
      });
    } catch (err) {
      if ((err as { code?: string })?.code === 'P2002' && input.idempotencyKey) {
        const existing = await this.prisma.order.findUnique({
          where: {
            organizationId_idempotencyKey: {
              organizationId: orgId,
              idempotencyKey: input.idempotencyKey,
            },
          },
          include: { items: true, addresses: true, payments: true },
        });
        if (existing) return existing;
      }
      throw err;
    }

    await this.emit(orgId, 'order.created', { orderId: created.id, orderNumber: created.orderNumber });
    return created;
  }

  // ============================================================================
  // LIFECYCLE: DISPATCH, DELIVER, CANCEL, PAYMENTS & COD (PHASE 5.10–5.15)
  // ============================================================================
  async dispatchOrder(user: AuthenticatedUser, id: string, body: { courierName?: string; trackingNumber?: string }) {
    const res = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id, organizationId: user.organizationId },
        include: { items: true },
      });
      if (!order) throw new NotFoundException('Order not found');
      if (order.shipmentStatus === 'DISPATCHED' || order.shipmentStatus === 'DELIVERED') {
        throw new ConflictException('Order already dispatched');
      }
      if (order.orderStatus === 'CANCELLED') {
        throw new ConflictException('Cannot dispatch a cancelled order');
      }

      for (const item of order.items) {
        const pending = item.quantity - item.dispatchedQty - item.cancelledQty;
        if (pending <= 0 || !item.warehouseId) continue;

        const bal = await tx.inventoryBalance.findUnique({
          where: {
            organizationId_variantId_warehouseId: {
              organizationId: user.organizationId,
              variantId: item.variantId,
              warehouseId: item.warehouseId,
            },
          },
        });
        const prev = bal?.onHand ?? 0;

        const affected = await tx.$executeRaw`
          UPDATE inv_balances
          SET onHand = onHand - ${pending},
              reserved = GREATEST(0, reserved - ${pending}),
              version = version + 1,
              updatedAt = NOW()
          WHERE organizationId = ${user.organizationId}
            AND variantId = ${item.variantId}
            AND warehouseId = ${item.warehouseId}
            AND onHand >= ${pending}
        `;
        if (Number(affected) === 0) {
          throw new ConflictException(`Insufficient physical stock to dispatch ${item.sku}`);
        }

        if (item.reservationId) {
          await tx.inventoryReservation.updateMany({
            where: { id: item.reservationId, status: 'ACTIVE' },
            data: { status: 'DISPATCHED' },
          });
        }

        // Consume FIFO cost layers chronologically
        let toConsume = pending;
        const layers = await tx.inventoryCostLayer.findMany({
          where: {
            organizationId: user.organizationId,
            warehouseId: item.warehouseId,
            variantId: item.variantId,
            remainingQty: { gt: 0 },
          },
          orderBy: { receivedAt: 'asc' },
        });
        for (const layer of layers) {
          if (toConsume <= 0) break;
          const take = Math.min(layer.remainingQty, toConsume);
          await tx.inventoryCostLayer.update({
            where: { id: layer.id },
            data: { remainingQty: { decrement: take } },
          });
          toConsume -= take;
        }

        await tx.inventoryMovement.create({
          data: {
            organizationId: user.organizationId,
            variantId: item.variantId,
            warehouseId: item.warehouseId,
            type: 'ORDER_DISPATCH',
            quantityDelta: -pending,
            onHandDelta: -pending,
            reservedDelta: -pending,
            previousOnHand: prev,
            newOnHand: prev - pending,
            unitCost: item.unitCost,
            totalCost: new Decimal(item.unitCost).times(pending).toDecimalPlaces(2),
            referenceType: 'ORDER',
            referenceId: order.orderNumber,
            reason: `Dispatched order ${order.orderNumber}`,
            idempotencyKey: `ORD-DISP:${order.id}:${item.id}`,
            actorId: user.id,
          },
        });

        await tx.orderItem.update({
          where: { id: item.id },
          data: { dispatchedQty: { increment: pending } },
        });
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          field: 'SHIPMENT',
          previousStatus: order.shipmentStatus,
          newStatus: 'DISPATCHED',
          reason: body.trackingNumber ? `Tracking: ${body.trackingNumber}` : 'Order dispatched',
          actorId: user.id,
        },
      });

      return tx.order.update({
        where: { id },
        data: {
          orderStatus: 'PROCESSING',
          fulfillmentStatus: 'FULFILLED',
          shipmentStatus: 'DISPATCHED',
          courierName: body.courierName ?? order.courierName,
          trackingNumber: body.trackingNumber ?? order.trackingNumber,
          dispatchedAt: new Date(),
        },
        include: { items: true },
      });
    });

    await this.emit(user.organizationId, 'order.dispatched', { orderId: id });
    return res;
  }

  async markDelivered(user: AuthenticatedUser, id: string) {
    const order = await this.prisma.order.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');
    // Note: delivery NEVER deducts stock again!
    const updated = await this.prisma.order.update({
      where: { id },
      data: {
        orderStatus: 'COMPLETED',
        shipmentStatus: 'DELIVERED',
        deliveredAt: new Date(),
      },
    });
    await this.prisma.orderStatusHistory.create({
      data: {
        orderId: id,
        field: 'SHIPMENT',
        previousStatus: order.shipmentStatus,
        newStatus: 'DELIVERED',
        reason: 'Delivery confirmed (no stock deducted)',
        actorId: user.id,
      },
    });
    await this.emit(user.organizationId, 'order.delivered', { orderId: id });
    return updated;
  }

  async cancelOrder(user: AuthenticatedUser, id: string, reason = 'Cancelled by admin') {
    const res = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id, organizationId: user.organizationId },
        include: { items: true },
      });
      if (!order) throw new NotFoundException('Order not found');
      if (order.orderStatus === 'CANCELLED') {
        return order; // Idempotent repeat cancellation
      }
      if (!canTransitionOrderStatus(order.orderStatus, 'CANCELLED')) {
        throw new ConflictException(`Cannot cancel order in status ${order.orderStatus}`);
      }
      if (order.shipmentStatus === 'DISPATCHED' || order.shipmentStatus === 'DELIVERED') {
        throw new ConflictException('Dispatched orders must go through Returns, not Cancellation');
      }

      for (const item of order.items) {
        const releasable = item.quantity - item.dispatchedQty - item.cancelledQty;
        if (releasable <= 0 || !item.warehouseId) continue;

        if (item.reservationId) {
          const updatedRes = await tx.inventoryReservation.updateMany({
            where: { id: item.reservationId, status: 'ACTIVE' },
            data: { status: 'RELEASED' },
          });
          if (updatedRes.count > 0) {
            await tx.$executeRaw`
              UPDATE inv_balances
              SET reserved = GREATEST(0, reserved - ${releasable}), version = version + 1, updatedAt = NOW()
              WHERE organizationId = ${user.organizationId}
                AND variantId = ${item.variantId}
                AND warehouseId = ${item.warehouseId}
            `;
            const bal = await tx.inventoryBalance.findUnique({
              where: {
                organizationId_variantId_warehouseId: {
                  organizationId: user.organizationId,
                  variantId: item.variantId,
                  warehouseId: item.warehouseId,
                },
              },
            });
            await tx.inventoryMovement.create({
              data: {
                organizationId: user.organizationId,
                variantId: item.variantId,
                warehouseId: item.warehouseId,
                type: 'RESERVATION_RELEASE',
                quantityDelta: 0,
                reservedDelta: -releasable,
                previousOnHand: bal?.onHand ?? 0,
                newOnHand: bal?.onHand ?? 0,
                referenceType: 'ORDER',
                referenceId: order.orderNumber,
                reason: `Released on cancel: ${reason}`,
                idempotencyKey: `ORD-CAN:${order.id}:${item.id}`,
                actorId: user.id,
              },
            });
          }
        }

        await tx.orderItem.update({
          where: { id: item.id },
          data: { cancelledQty: { increment: releasable } },
        });
      }

      await tx.orderStatusHistory.create({
        data: {
          orderId: id,
          field: 'ORDER',
          previousStatus: order.orderStatus,
          newStatus: 'CANCELLED',
          reason,
          actorId: user.id,
        },
      });

      return tx.order.update({
        where: { id },
        data: {
          orderStatus: 'CANCELLED',
          fulfillmentStatus: 'CANCELLED',
          cancelledAt: new Date(),
        },
        include: { items: true },
      });
    });

    await this.emit(user.organizationId, 'order.cancelled', { orderId: id });
    return res;
  }

  async recordPayment(
    user: AuthenticatedUser,
    id: string,
    body: { amount: number; method: string; reference?: string; notes?: string },
  ) {
    if (body.amount <= 0) throw new BadRequestException('Payment amount must be positive');

    const payment = await this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id, organizationId: user.organizationId },
      });
      if (!order) throw new NotFoundException('Order not found');

      const newPaid = new Decimal(order.paidAmount).plus(body.amount).toDecimalPlaces(2);
      const grand = new Decimal(order.grandTotal);
      const paymentStatus = newPaid.gte(grand) ? 'PAID' : 'PARTIALLY_PAID';
      const isCod = body.method === 'COD';
      const newCodCollected = isCod
        ? new Decimal(order.codCollectedAmount).plus(body.amount).toDecimalPlaces(2)
        : new Decimal(order.codCollectedAmount);

      const createdPayment = await tx.orderPayment.create({
        data: {
          orderId: id,
          paymentNumber: `PAY-${order.orderNumber}-${Date.now().toString().slice(-4)}-${Math.floor(Math.random() * 90 + 10)}`,
          method: body.method,
          amount: body.amount,
          status: 'CAPTURED',
          reference: body.reference,
          notes: body.notes,
          verifiedById: user.id,
        },
      });

      await tx.order.update({
        where: { id },
        data: {
          paidAmount: newPaid,
          paymentStatus,
          codCollectedAmount: newCodCollected,
          codSettled: isCod && newCodCollected.gte(order.codAmount),
        },
      });

      return createdPayment;
    });

    await this.emit(user.organizationId, 'order.payment_received', { orderId: id });
    return payment;
  }

  async addNote(user: AuthenticatedUser, id: string, body: string, isInternal = true) {
    const order = await this.prisma.order.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!order) throw new NotFoundException('Order not found');
    return this.prisma.orderNote.create({
      data: { orderId: id, body: body.trim(), isInternal, authorId: user.id },
    });
  }

  // ============================================================================
  // PUBLIC CUSTOMER TRACKING (SECURE TOKEN — NO COST/RISK/INTERNAL NOTES!)
  // ============================================================================
  async trackOrderPublic(tokenOrRef: string) {
    const q = tokenOrRef.trim();
    if (!q || q.length < 10) throw new NotFoundException('Tracking record not found');
    const order = await this.prisma.order.findUnique({
      where: { trackingToken: q },
      include: {
        items: {
          select: {
            productTitle: true,
            variantTitle: true,
            quantity: true,
            lineTotal: true,
            thumbnailUrl: true,
          },
        },
        statusHistory: {
          orderBy: { createdAt: 'desc' },
          select: { field: true, newStatus: true, createdAt: true },
        },
      },
    });
    if (!order) throw new NotFoundException('Invalid tracking token');
    return {
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      shipmentStatus: order.shipmentStatus,
      paymentStatus: order.paymentStatus,
      city: order.shippingCity,
      grandTotal: Number(order.grandTotal),
      trackingNumber: order.trackingNumber,
      courierName: order.courierName,
      items: order.items,
      timeline: order.statusHistory,
      createdAt: order.createdAt,
    };
  }

  // ============================================================================
  // PDF INVOICE GENERATION (PHASE 5.16)
  // ============================================================================
  async generateInvoicePdf(user: AuthenticatedUser, id: string): Promise<Buffer> {
    const order = await this.getOrder(user, id);
    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 40 });
      const chunks: Buffer[] = [];
      doc.on('data', (c) => chunks.push(c as Buffer));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(22).font('Helvetica-Bold').text('FORME', 40, 40);
      doc.fontSize(10).font('Helvetica').fillColor('#666666').text('Luxury Apparel & Atelier', 40, 66);
      doc.fontSize(16).font('Helvetica-Bold').fillColor('#111111').text('INVOICE', 420, 40, { align: 'right' });
      doc.fontSize(10).font('Helvetica').text(order.orderNumber, 360, 62, { align: 'right' });
      doc.text(`Date: ${new Date(order.createdAt).toLocaleDateString()}`, 360, 76, { align: 'right' });

      doc.moveTo(40, 100).lineTo(555, 100).strokeColor('#e5e7eb').stroke();

      doc.fillColor('#111111').fontSize(10).font('Helvetica-Bold').text('Bill To:', 40, 118);
      doc.font('Helvetica').text(order.customerName, 40, 134);
      doc.text(order.customerPhone, 40, 148);
      if (order.shippingCity) doc.text(order.shippingCity, 40, 162);

      let y = 200;
      doc.font('Helvetica-Bold').text('Item / SKU', 40, y);
      doc.text('Qty', 340, y, { width: 50, align: 'right' });
      doc.text('Unit', 400, y, { width: 70, align: 'right' });
      doc.text('Total', 480, y, { width: 75, align: 'right' });
      y += 18;
      doc.moveTo(40, y).lineTo(555, y).stroke();
      y += 8;

      doc.font('Helvetica');
      for (const item of order.items) {
        doc.text(`${item.productTitle} (${item.variantTitle}) · ${item.sku}`, 40, y, { width: 290 });
        doc.text(String(item.quantity), 340, y, { width: 50, align: 'right' });
        doc.text(Number(item.unitPrice).toLocaleString(), 400, y, { width: 70, align: 'right' });
        doc.text(Number(item.lineTotal).toLocaleString(), 480, y, { width: 75, align: 'right' });
        y += 22;
      }

      y += 16;
      doc.moveTo(360, y).lineTo(555, y).stroke();
      y += 10;
      doc.text(`Subtotal: PKR ${order.grossSubtotal.toLocaleString()}`, 360, y, { width: 195, align: 'right' });
      y += 16;
      if (order.itemDiscountTotal + order.couponDiscountTotal > 0) {
        doc.text(`Discounts: -PKR ${(order.itemDiscountTotal + order.couponDiscountTotal).toLocaleString()}`, 360, y, { width: 195, align: 'right' });
        y += 16;
      }
      doc.text(`Shipping: PKR ${order.shippingCharge.toLocaleString()}`, 360, y, { width: 195, align: 'right' });
      y += 18;
      doc.font('Helvetica-Bold').fontSize(12).text(`Grand Total: PKR ${order.grandTotal.toLocaleString()}`, 360, y, { width: 195, align: 'right' });
      y += 18;
      doc.font('Helvetica').fontSize(10).text(`Paid: PKR ${order.paidAmount.toLocaleString()} | Balance: PKR ${order.outstandingBalance.toLocaleString()}`, 330, y, { width: 225, align: 'right' });

      doc.end();
    });
  }

  // ============================================================================
  // AI ORDER ASSISTANT (PHASE 5.18)
  // ============================================================================
  async queryOrderAi(user: AuthenticatedUser, question: string) {
    const dash = await this.getDashboard(user);
    const q = question.toLowerCase();
    if (q.includes('cod') || q.includes('outstanding')) {
      return {
        tool: 'get_cod_outstanding',
        answer: `Total outstanding COD balance is PKR ${dash.kpis.codOutstanding.toLocaleString()} across ${dash.kpis.totalOrders} total order(s).`,
        data: dash.kpis,
      };
    }
    if (q.includes('pending') || q.includes('confirm')) {
      return {
        tool: 'get_pending_orders',
        answer: `There are ${dash.kpis.pendingConfirmation} order(s) pending confirmation and ${dash.kpis.underReview} order(s) under risk review.`,
        data: dash.kpis,
      };
    }
    return {
      tool: 'get_order_summary',
      answer: `Orders summary: ${dash.kpis.totalOrders} orders · Gross placed PKR ${dash.kpis.grossPlacedValue.toLocaleString()} · Collected PKR ${dash.kpis.collectedPayments.toLocaleString()} · COD outstanding PKR ${dash.kpis.codOutstanding.toLocaleString()}.`,
      data: dash.kpis,
    };
  }
}
