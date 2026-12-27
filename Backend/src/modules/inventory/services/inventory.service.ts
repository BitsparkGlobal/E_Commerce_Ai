import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import type { AuthenticatedUser } from '../../auth/decorators/auth.decorators';
import { DashboardCacheService } from '../../dashboard/services/dashboard-cache.service';
import { DashboardGateway } from '../../dashboard/gateways/dashboard.gateway';
import {
  DiscountCalculator,
  InventoryMath,
  resolveEffectivePrice,
  type DiscountMode,
} from '../calculators/inventory-pricing.calculator';

@Injectable()
export class InventoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: DashboardCacheService,
    private readonly gateway: DashboardGateway,
  ) {}

  private async notify(orgId: string, event: string, payload: Record<string, unknown>) {
    await this.cache.invalidateOrganization(orgId);
    this.gateway.emitToOrganization(orgId, 'inventory.updated', { event, ...payload });
  }

  private async syncAlertForBalance(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    balance: {
      organizationId: string;
      variantId: string;
      warehouseId: string;
      onHand: number;
      reserved: number;
      damaged: number;
      quarantined: number;
      lowStockThreshold: number;
      criticalThreshold: number;
    },
  ) {
    const avail = InventoryMath.available(balance);
    const level = InventoryMath.classifyStockLevel(
      avail,
      balance.lowStockThreshold,
      balance.criticalThreshold,
    );

    if (level === 'IN_STOCK') {
      await tx.stockAlert.updateMany({
        where: {
          organizationId: balance.organizationId,
          variantId: balance.variantId,
          warehouseId: balance.warehouseId,
          status: 'OPEN',
        },
        data: { status: 'RESOLVED', resolvedAt: new Date() },
      });
      return;
    }

    const existing = await tx.stockAlert.findFirst({
      where: {
        organizationId: balance.organizationId,
        variantId: balance.variantId,
        warehouseId: balance.warehouseId,
        status: 'OPEN',
      },
    });
    if (existing) {
      await tx.stockAlert.update({
        where: { id: existing.id },
        data: { level, availableQty: avail },
      });
    } else {
      await tx.stockAlert.create({
        data: {
          organizationId: balance.organizationId,
          variantId: balance.variantId,
          warehouseId: balance.warehouseId,
          level,
          status: 'OPEN',
          availableQty: avail,
          thresholdQty:
            level === 'CRITICAL' ? balance.criticalThreshold : balance.lowStockThreshold,
        },
      });
    }
  }

  // ============================================================================
  // WAREHOUSES
  // ============================================================================
  async listWarehouses(user: AuthenticatedUser) {
    return this.prisma.warehouse.findMany({
      where: { organizationId: user.organizationId, isActive: true },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });
  }

  async createWarehouse(
    user: AuthenticatedUser,
    body: { name: string; code: string; city?: string; isDefault?: boolean },
  ) {
    const code = body.code.trim().toUpperCase();
    return this.prisma.warehouse.upsert({
      where: { organizationId_code: { organizationId: user.organizationId, code } },
      update: { name: body.name.trim(), city: body.city },
      create: {
        organizationId: user.organizationId,
        name: body.name.trim(),
        code,
        city: body.city,
        isDefault: body.isDefault ?? false,
      },
    });
  }

  // ============================================================================
  // OPENING STOCK (IDEMPOTENT)
  // ============================================================================
  async postOpeningStock(
    user: AuthenticatedUser,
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
    const warehouse = await this.prisma.warehouse.findFirst({
      where: { id: body.warehouseId, organizationId: user.organizationId },
    });
    if (!warehouse) throw new NotFoundException('Warehouse not found');

    const results = await this.prisma.$transaction(async (tx) => {
      const posted: Array<{ variantId: string; onHand: number; skipped: boolean }> = [];
      for (const alloc of body.allocations) {
        if (alloc.quantity < 0) throw new BadRequestException('Opening stock cannot be negative');
        const idemKey = body.idempotencyKey
          ? `${body.idempotencyKey}:${alloc.variantId}:${warehouse.id}`
          : `OPENING:${alloc.variantId}:${warehouse.id}`;

        const already = await tx.inventoryMovement.findUnique({
          where: {
            organizationId_idempotencyKey: {
              organizationId: user.organizationId,
              idempotencyKey: idemKey,
            },
          },
        });
        if (already) {
          const cur = await tx.inventoryBalance.findUnique({
            where: {
              organizationId_variantId_warehouseId: {
                organizationId: user.organizationId,
                variantId: alloc.variantId,
                warehouseId: warehouse.id,
              },
            },
          });
          posted.push({ variantId: alloc.variantId, onHand: cur?.onHand ?? 0, skipped: true });
          continue;
        }

        const bal = await tx.inventoryBalance.upsert({
          where: {
            organizationId_variantId_warehouseId: {
              organizationId: user.organizationId,
              variantId: alloc.variantId,
              warehouseId: warehouse.id,
            },
          },
          update: {
            onHand: { increment: alloc.quantity },
            lowStockThreshold: alloc.lowStockThreshold ?? 20,
            criticalThreshold: alloc.criticalThreshold ?? 5,
            version: { increment: 1 },
          },
          create: {
            organizationId: user.organizationId,
            variantId: alloc.variantId,
            warehouseId: warehouse.id,
            onHand: alloc.quantity,
            lowStockThreshold: alloc.lowStockThreshold ?? 20,
            criticalThreshold: alloc.criticalThreshold ?? 5,
          },
        });

        await tx.inventoryMovement.create({
          data: {
            organizationId: user.organizationId,
            variantId: alloc.variantId,
            warehouseId: warehouse.id,
            type: 'OPENING_STOCK',
            quantityDelta: alloc.quantity,
            onHandDelta: alloc.quantity,
            previousOnHand: bal.onHand - alloc.quantity,
            newOnHand: bal.onHand,
            reason: 'Initial product opening stock',
            idempotencyKey: idemKey,
            actorId: user.id,
          },
        });

        await this.syncAlertForBalance(tx, bal);
        posted.push({ variantId: alloc.variantId, onHand: bal.onHand, skipped: false });
      }
      return posted;
    });

    await this.notify(user.organizationId, 'inventory.opening.posted', { count: results.length });
    return { warehouseId: warehouse.id, results };
  }

  // ============================================================================
  // ATOMIC RESERVATION ENGINE (OVERSELLING-PROOF UNDER CONCURRENCY)
  // ============================================================================
  async reserveStock(
    user: AuthenticatedUser,
    body: {
      variantId: string;
      warehouseId: string;
      quantity: number;
      referenceId?: string;
      idempotencyKey?: string;
      ttlMinutes?: number;
    },
  ) {
    if (body.quantity <= 0) throw new BadRequestException('Quantity must be positive');

    const res = await this.prisma.$transaction(async (tx) => {
      if (body.idempotencyKey) {
        const dup = await tx.inventoryReservation.findUnique({
          where: {
            organizationId_idempotencyKey: {
              organizationId: user.organizationId,
              idempotencyKey: body.idempotencyKey,
            },
          },
        });
        if (dup) return dup;
      }

      // Atomic conditional UPDATE prevents overselling under high concurrency!
      const affected = await tx.$executeRaw`
        UPDATE inv_balances
        SET reserved = reserved + ${body.quantity},
            version = version + 1,
            updatedAt = NOW()
        WHERE organizationId = ${user.organizationId}
          AND variantId = ${body.variantId}
          AND warehouseId = ${body.warehouseId}
          AND (onHand - reserved - damaged - quarantined - safetyStock) >= ${body.quantity}
      `;

      if (affected === 0) {
        throw new ConflictException('Insufficient available stock for reservation');
      }

      const bal = await tx.inventoryBalance.findUniqueOrThrow({
        where: {
          organizationId_variantId_warehouseId: {
            organizationId: user.organizationId,
            variantId: body.variantId,
            warehouseId: body.warehouseId,
          },
        },
      });

      const reservation = await tx.inventoryReservation.create({
        data: {
          organizationId: user.organizationId,
          variantId: body.variantId,
          warehouseId: body.warehouseId,
          quantity: body.quantity,
          status: 'ACTIVE',
          referenceId: body.referenceId,
          idempotencyKey: body.idempotencyKey,
          expiresAt: new Date(Date.now() + (body.ttlMinutes ?? 30) * 60_000),
        },
      });

      await tx.inventoryMovement.create({
        data: {
          organizationId: user.organizationId,
          variantId: body.variantId,
          warehouseId: body.warehouseId,
          type: 'ORDER_RESERVATION',
          quantityDelta: -body.quantity,
          reservedDelta: body.quantity,
          previousOnHand: bal.onHand,
          newOnHand: bal.onHand,
          referenceType: 'RESERVATION',
          referenceId: reservation.id,
          actorId: user.id,
        },
      });

      await this.syncAlertForBalance(tx, bal);
      return reservation;
    });

    await this.notify(user.organizationId, 'inventory.reserved', { variantId: body.variantId });
    return res;
  }

  async releaseReservation(user: AuthenticatedUser, reservationId: string) {
    const out = await this.prisma.$transaction(async (tx) => {
      const r = await tx.inventoryReservation.findFirst({
        where: { id: reservationId, organizationId: user.organizationId, status: 'ACTIVE' },
      });
      if (!r) throw new NotFoundException('Active reservation not found');

      const bal = await tx.inventoryBalance.update({
        where: {
          organizationId_variantId_warehouseId: {
            organizationId: user.organizationId,
            variantId: r.variantId,
            warehouseId: r.warehouseId,
          },
        },
        data: { reserved: { decrement: r.quantity }, version: { increment: 1 } },
      });

      await tx.inventoryReservation.update({
        where: { id: r.id },
        data: { status: 'RELEASED' },
      });

      await tx.inventoryMovement.create({
        data: {
          organizationId: user.organizationId,
          variantId: r.variantId,
          warehouseId: r.warehouseId,
          type: 'RESERVATION_RELEASE',
          quantityDelta: r.quantity,
          reservedDelta: -r.quantity,
          previousOnHand: bal.onHand,
          newOnHand: bal.onHand,
          referenceType: 'RESERVATION',
          referenceId: r.id,
          actorId: user.id,
        },
      });

      await this.syncAlertForBalance(tx, bal);
      return bal;
    });
    return out;
  }

  async dispatchReservation(user: AuthenticatedUser, reservationId: string) {
    return this.prisma.$transaction(async (tx) => {
      const r = await tx.inventoryReservation.findFirst({
        where: { id: reservationId, organizationId: user.organizationId, status: 'ACTIVE' },
      });
      if (!r) throw new NotFoundException('Active reservation not found');

      const before = await tx.inventoryBalance.findUniqueOrThrow({
        where: {
          organizationId_variantId_warehouseId: {
            organizationId: user.organizationId,
            variantId: r.variantId,
            warehouseId: r.warehouseId,
          },
        },
      });

      const bal = await tx.inventoryBalance.update({
        where: { id: before.id },
        data: {
          onHand: { decrement: r.quantity },
          reserved: { decrement: r.quantity },
          version: { increment: 1 },
        },
      });

      await tx.inventoryReservation.update({
        where: { id: r.id },
        data: { status: 'DISPATCHED' },
      });

      await tx.inventoryMovement.create({
        data: {
          organizationId: user.organizationId,
          variantId: r.variantId,
          warehouseId: r.warehouseId,
          type: 'ORDER_DISPATCH',
          quantityDelta: -r.quantity,
          onHandDelta: -r.quantity,
          reservedDelta: -r.quantity,
          previousOnHand: before.onHand,
          newOnHand: bal.onHand,
          referenceType: 'RESERVATION',
          referenceId: r.id,
          actorId: user.id,
        },
      });

      await this.syncAlertForBalance(tx, bal);
      return bal;
    });
  }

  async receiveReturnToQuarantine(
    user: AuthenticatedUser,
    body: { variantId: string; warehouseId: string; quantity: number; reason?: string },
  ) {
    if (body.quantity <= 0) throw new BadRequestException('Quantity must be positive');
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.inventoryBalance.findUniqueOrThrow({
        where: {
          organizationId_variantId_warehouseId: {
            organizationId: user.organizationId,
            variantId: body.variantId,
            warehouseId: body.warehouseId,
          },
        },
      });
      const bal = await tx.inventoryBalance.update({
        where: { id: before.id },
        data: {
          onHand: { increment: body.quantity },
          quarantined: { increment: body.quantity },
          version: { increment: 1 },
        },
      });
      await tx.inventoryMovement.create({
        data: {
          organizationId: user.organizationId,
          variantId: body.variantId,
          warehouseId: body.warehouseId,
          type: 'CUSTOMER_RETURN',
          quantityDelta: body.quantity,
          onHandDelta: body.quantity,
          quarantineDelta: body.quantity,
          previousOnHand: before.onHand,
          newOnHand: bal.onHand,
          reason: body.reason ?? 'Customer return placed in quarantine for inspection',
          actorId: user.id,
        },
      });
      return bal;
    });
  }

  async releaseQuarantineForResale(
    user: AuthenticatedUser,
    body: { variantId: string; warehouseId: string; quantity: number },
  ) {
    if (body.quantity <= 0) throw new BadRequestException('Quantity must be positive');
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.inventoryBalance.findUniqueOrThrow({
        where: {
          organizationId_variantId_warehouseId: {
            organizationId: user.organizationId,
            variantId: body.variantId,
            warehouseId: body.warehouseId,
          },
        },
      });
      if (before.quarantined < body.quantity) {
        throw new BadRequestException('Insufficient quarantined quantity');
      }
      const bal = await tx.inventoryBalance.update({
        where: { id: before.id },
        data: { quarantined: { decrement: body.quantity }, version: { increment: 1 } },
      });
      await tx.inventoryMovement.create({
        data: {
          organizationId: user.organizationId,
          variantId: body.variantId,
          warehouseId: body.warehouseId,
          type: 'QUALITY_RELEASE',
          quantityDelta: body.quantity,
          quarantineDelta: -body.quantity,
          previousOnHand: before.onHand,
          newOnHand: bal.onHand,
          reason: 'Returned units inspected & approved for resale',
          actorId: user.id,
        },
      });
      await this.syncAlertForBalance(tx, bal);
      return bal;
    });
  }

  async adjustStock(
    user: AuthenticatedUser,
    body: { variantId: string; warehouseId: string; delta: number; reason: string },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const before = await tx.inventoryBalance.findUniqueOrThrow({
        where: {
          organizationId_variantId_warehouseId: {
            organizationId: user.organizationId,
            variantId: body.variantId,
            warehouseId: body.warehouseId,
          },
        },
      });
      const nextOnHand = before.onHand + body.delta;
      if (nextOnHand < 0) throw new BadRequestException('Stock cannot go negative');

      const bal = await tx.inventoryBalance.update({
        where: { id: before.id },
        data: { onHand: nextOnHand, version: { increment: 1 } },
      });
      await tx.inventoryMovement.create({
        data: {
          organizationId: user.organizationId,
          variantId: body.variantId,
          warehouseId: body.warehouseId,
          type: body.delta >= 0 ? 'MANUAL_INCREASE' : 'MANUAL_DECREASE',
          quantityDelta: body.delta,
          onHandDelta: body.delta,
          previousOnHand: before.onHand,
          newOnHand: nextOnHand,
          reason: body.reason,
          actorId: user.id,
        },
      });
      await this.syncAlertForBalance(tx, bal);
      return bal;
    });
  }

  // ============================================================================
  // READS: Inventory Table, Summary, Movements & Alerts
  // ============================================================================
  async listInventory(user: AuthenticatedUser) {
    const rows = await this.prisma.inventoryBalance.findMany({
      where: { organizationId: user.organizationId },
      include: {
        variant: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                productCode: true,
                costPrice: true,
                sellingPrice: true,
              },
            },
          },
        },
        warehouse: { select: { id: true, name: true, code: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 250,
    });
    return rows.map((r) => {
      const available = InventoryMath.available(r);
      const level = InventoryMath.classifyStockLevel(
        available,
        r.lowStockThreshold,
        r.criticalThreshold,
      );
      return {
        ...r,
        available,
        availableToSell: InventoryMath.availableToSell(available, r.safetyStock),
        level,
        costPrice: Number(r.variant.costPrice ?? r.variant.product.costPrice),
        regularPrice: Number(r.variant.sellingPrice ?? r.variant.product.sellingPrice),
      };
    });
  }

  async getSummary(user: AuthenticatedUser) {
    const rows = await this.listInventory(user);
    const math = InventoryMath.summarize(
      rows.map((r) => ({
        onHand: r.onHand,
        reserved: r.reserved,
        costPrice: r.costPrice,
        regularPrice: r.regularPrice,
      })),
    );
    return {
      ...math,
      skuCount: rows.length,
      lowStockCount: rows.filter((r) => r.level === 'LOW' || r.level === 'CRITICAL').length,
      outOfStockCount: rows.filter((r) => r.level === 'OUT_OF_STOCK').length,
    };
  }

  async listMovements(user: AuthenticatedUser) {
    return this.prisma.inventoryMovement.findMany({
      where: { organizationId: user.organizationId },
      include: {
        variant: { select: { sku: true, title: true } },
        warehouse: { select: { name: true, code: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async listAlerts(user: AuthenticatedUser) {
    return this.prisma.stockAlert.findMany({
      where: { organizationId: user.organizationId },
      include: {
        variant: { select: { sku: true, title: true } },
        warehouse: { select: { name: true, code: true } },
      },
      orderBy: [{ status: 'asc' }, { createdAt: 'desc' }],
      take: 100,
    });
  }

  // ============================================================================
  // SCHEDULED SALE PRICING
  // ============================================================================
  async scheduleSale(
    user: AuthenticatedUser,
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
    const startAt = new Date(body.startAt);
    const endAt = body.endAt ? new Date(body.endAt) : null;
    if (endAt && endAt <= startAt) {
      throw new BadRequestException('Sale end date must be after start date');
    }

    const calc = DiscountCalculator.calculate({
      regularPrice: body.regularPrice,
      costPrice: body.costPrice ?? 0,
      discountType: body.discountType,
      discountValue: body.discountValue,
    });

    const created = await this.prisma.salePriceSchedule.create({
      data: {
        organizationId: user.organizationId,
        productId: body.productId,
        variantId: body.variantId ?? null,
        colorCode: body.colorCode?.toUpperCase() ?? null,
        name: body.name.trim(),
        discountType: body.discountType,
        discountValue: body.discountValue,
        regularPrice: calc.regularPrice,
        salePrice: calc.salePrice,
        discountAmount: calc.discountAmount,
        discountPercent: calc.discountPercent,
        startAt,
        endAt,
        timezone: body.timezone ?? 'Asia/Karachi',
        status: startAt <= new Date() ? 'ACTIVE' : 'SCHEDULED',
        createdById: user.id,
      },
    });
    return { schedule: created, calculation: calc };
  }

  async listSales(user: AuthenticatedUser) {
    return this.prisma.salePriceSchedule.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { startAt: 'desc' },
    });
  }

  async resolvePrice(
    user: AuthenticatedUser,
    params: { productId: string; variantId: string; colorCode?: string; at?: string },
  ) {
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: params.variantId, organizationId: user.organizationId },
      include: { product: { select: { sellingPrice: true } } },
    });
    if (!variant) throw new NotFoundException('Variant not found');

    const schedules = await this.prisma.salePriceSchedule.findMany({
      where: { organizationId: user.organizationId, productId: params.productId },
    });
    return resolveEffectivePrice({
      regularPrice: Number(variant.sellingPrice ?? variant.product.sellingPrice),
      variantId: variant.id,
      colorCode: params.colorCode,
      schedules: schedules.map((s) => ({
        ...s,
        salePrice: Number(s.salePrice),
        discountAmount: Number(s.discountAmount),
        discountPercent: Number(s.discountPercent),
      })),
      nowUtc: params.at ? new Date(params.at) : new Date(),
    });
  }
}
