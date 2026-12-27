import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import Decimal from 'decimal.js';
import { PrismaService } from '../../../database/prisma.service';
import type { AuthenticatedUser } from '../../auth/decorators/auth.decorators';
import { DashboardCacheService } from '../../dashboard/services/dashboard-cache.service';
import { DashboardGateway } from '../../dashboard/gateways/dashboard.gateway';
import { InventoryMath } from '../calculators/inventory-pricing.calculator';
import {
  classifyAbc,
  computeFifoCost,
  detectAnomaliesMad,
  forecastDemand,
  optimizePickRoute,
  scoreWarehouseAllocation,
} from '../algorithms/inventory-algorithms';

@Injectable()
export class InventoryEnterpriseService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: DashboardCacheService,
    private readonly gateway: DashboardGateway,
  ) { }

  private async notify(orgId: string, event: string, payload: Record<string, unknown> = {}) {
    await this.cache.invalidateOrganization(orgId);
    this.gateway.emitToOrganization(orgId, 'inventory.updated', { event, ...payload });
  }

  private code(prefix: string) {
    const d = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const r = Math.floor(1000 + Math.random() * 9000);
    return `${prefix}-${d}-${r}`;
  }

  // ============================================================================
  // DASHBOARD ANALYTICS (PHASE 4.2)
  // ============================================================================
  async getDashboardAnalytics(user: AuthenticatedUser) {
    const orgId = user.organizationId;
    const [
      balances,
      warehouses,
      movements,
      alerts,
      transfersPending,
      receiptsPending,
      adjustmentsPending,
      productsCount,
    ] = await Promise.all([
      this.prisma.inventoryBalance.findMany({
        where: { organizationId: orgId },
        include: {
          warehouse: { select: { id: true, name: true, code: true, capacityUnits: true } },
          variant: {
            select: {
              id: true,
              sku: true,
              title: true,
              costPrice: true,
              sellingPrice: true,
              product: {
                select: {
                  id: true,
                  name: true,
                  productCode: true,
                  costPrice: true,
                  sellingPrice: true,
                  primaryCategory: { select: { name: true } },
                },
              },
            },
          },
        },
      }),
      this.prisma.warehouse.findMany({
        where: { organizationId: orgId, isActive: true },
        orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
      }),
      this.prisma.inventoryMovement.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: 'desc' },
        take: 250,
      }),
      this.prisma.stockAlert.count({ where: { organizationId: orgId, status: 'OPEN' } }),
      this.prisma.inventoryTransfer.count({
        where: {
          organizationId: orgId,
          status: { in: ['DRAFT', 'REQUESTED', 'APPROVED', 'IN_TRANSIT', 'PARTIALLY_RECEIVED'] },
        },
      }),
      this.prisma.goodsReceipt.count({
        where: { organizationId: orgId, status: { in: ['DRAFT', 'SUBMITTED', 'INSPECTION'] } },
      }),
      this.prisma.inventoryAdjustmentRequest.count({
        where: { organizationId: orgId, status: { in: ['DRAFT', 'SUBMITTED'] } },
      }),
      this.prisma.product.count({ where: { organizationId: orgId, archivedAt: null } }),
    ]);

    let totalOnHand = 0;
    let totalReserved = 0;
    let totalDamaged = 0;
    let totalQuarantined = 0;
    let totalBlocked = 0;
    let totalIncoming = 0;
    let totalInTransit = 0;
    let totalAvailable = 0;
    let lowStockCount = 0;
    let outOfStockCount = 0;
    let totalCostValue = new Decimal(0);
    let totalRetailValue = new Decimal(0);
    let damagedValue = new Decimal(0);

    const byWarehouse = new Map<
      string,
      { name: string; code: string; onHand: number; available: number; value: number }
    >();
    const byCategory = new Map<string, { name: string; units: number; value: number }>();
    const bySize = new Map<string, number>();
    const byColor = new Map<string, number>();

    for (const b of balances) {
      const avail = Math.max(0, b.onHand - b.reserved - b.damaged - b.quarantined - b.blocked);
      const level = InventoryMath.classifyStockLevel(
        avail,
        b.lowStockThreshold,
        b.criticalThreshold,
      );
      const unitCost = new Decimal(b.variant.costPrice ?? b.variant.product.costPrice ?? 0);
      const unitRetail = new Decimal(b.variant.sellingPrice ?? b.variant.product.sellingPrice ?? 0);

      totalOnHand += b.onHand;
      totalReserved += b.reserved;
      totalDamaged += b.damaged;
      totalQuarantined += b.quarantined;
      totalBlocked += b.blocked;
      totalIncoming += b.incoming;
      totalInTransit += b.inTransit;
      totalAvailable += avail;
      if (level === 'LOW' || level === 'CRITICAL') lowStockCount++;
      if (level === 'OUT_OF_STOCK') outOfStockCount++;

      const rowCost = unitCost.times(b.onHand);
      const rowRetail = unitRetail.times(b.onHand);
      totalCostValue = totalCostValue.plus(rowCost);
      totalRetailValue = totalRetailValue.plus(rowRetail);
      damagedValue = damagedValue.plus(unitCost.times(b.damaged));

      const wKey = b.warehouse.code;
      const wPrev = byWarehouse.get(wKey) ?? {
        name: b.warehouse.name,
        code: wKey,
        onHand: 0,
        available: 0,
        value: 0,
      };
      wPrev.onHand += b.onHand;
      wPrev.available += avail;
      wPrev.value += rowCost.toNumber();
      byWarehouse.set(wKey, wPrev);

      const catName = b.variant.product.primaryCategory?.name ?? 'Uncategorized';
      const cPrev = byCategory.get(catName) ?? { name: catName, units: 0, value: 0 };
      cPrev.units += b.onHand;
      cPrev.value += rowCost.toNumber();
      byCategory.set(catName, cPrev);

      const parts = String(b.variant.title || '')
        .split('/')
        .map((s) => s.trim());
      const color = parts[0] || 'Default';
      const size = parts[1] || 'ONE_SIZE';
      byColor.set(color, (byColor.get(color) ?? 0) + b.onHand);
      bySize.set(size, (bySize.get(size) ?? 0) + b.onHand);
    }

    // Group recent movements by day for trend chart
    const trendMap = new Map<string, { date: string; incoming: number; outgoing: number }>();
    for (const m of movements) {
      const day = m.createdAt.toISOString().slice(0, 10);
      const cur = trendMap.get(day) ?? { date: day, incoming: 0, outgoing: 0 };
      if (m.quantityDelta >= 0) cur.incoming += m.quantityDelta;
      else cur.outgoing += Math.abs(m.quantityDelta);
      trendMap.set(day, cur);
    }

    return {
      kpis: {
        totalCostValue: totalCostValue.toDecimalPlaces(2).toNumber(),
        totalRetailValue: totalRetailValue.toDecimalPlaces(2).toNumber(),
        potentialGrossProfit: totalRetailValue.minus(totalCostValue).toDecimalPlaces(2).toNumber(),
        totalProducts: productsCount,
        totalSkus: balances.length,
        totalOnHand,
        totalAvailable,
        totalReserved,
        totalDamaged,
        totalQuarantined,
        totalBlocked,
        totalIncoming,
        totalInTransit,
        damagedValue: damagedValue.toDecimalPlaces(2).toNumber(),
        lowStockCount,
        outOfStockCount,
        openAlertsCount: alerts,
        activeWarehouses: warehouses.length,
        pendingTransfers: transfersPending,
        pendingReceiving: receiptsPending,
        pendingAdjustments: adjustmentsPending,
      },
      charts: {
        byWarehouse: Array.from(byWarehouse.values()),
        byCategory: Array.from(byCategory.values()).sort((a, b) => b.units - a.units),
        bySize: Array.from(bySize.entries()).map(([size, units]) => ({ size, units })),
        byColor: Array.from(byColor.entries())
          .map(([color, units]) => ({ color, units }))
          .sort((a, b) => b.units - a.units)
          .slice(0, 10),
        movementTrend: Array.from(trendMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
        statusBreakdown: [
          { name: 'In Stock', value: balances.length - lowStockCount - outOfStockCount },
          { name: 'Low / Critical', value: lowStockCount },
          { name: 'Out of Stock', value: outOfStockCount },
        ],
      },
    };
  }

  // ============================================================================
  // WAREHOUSES & LOCATIONS (PHASE 4.4)
  // ============================================================================
  async listWarehousesFull(user: AuthenticatedUser) {
    const warehouses = await this.prisma.warehouse.findMany({
      where: { organizationId: user.organizationId },
      include: {
        balances: { select: { onHand: true, reserved: true, damaged: true, quarantined: true } },
        _count: { select: { locations: true, outboundTransfers: true, inboundTransfers: true } },
      },
      orderBy: [{ isDefault: 'desc' }, { name: 'asc' }],
    });

    return warehouses.map((w) => {
      const totalUnits = w.balances.reduce((s, b) => s + b.onHand, 0);
      const totalReserved = w.balances.reduce((s, b) => s + b.reserved, 0);
      const utilizationPct =
        w.capacityUnits > 0 ? Number(((totalUnits / w.capacityUnits) * 100).toFixed(1)) : 0;
      return {
        ...w,
        balances: undefined,
        skuCount: w.balances.length,
        totalUnits,
        totalReserved,
        utilizationPct,
        locationCount: w._count.locations,
      };
    });
  }

  async createOrUpdateWarehouse(
    user: AuthenticatedUser,
    body: {
      id?: string;
      name: string;
      code: string;
      warehouseType?: string;
      city?: string;
      province?: string;
      country?: string;
      address?: string;
      phone?: string;
      email?: string;
      managerName?: string;
      capacityUnits?: number;
      priority?: number;
      canReceive?: boolean;
      canShip?: boolean;
      canPickup?: boolean;
      canReturn?: boolean;
      isDefault?: boolean;
      isActive?: boolean;
    },
  ) {
    const code = body.code.trim().toUpperCase();
    const data = {
      name: body.name.trim(),
      code,
      warehouseType: body.warehouseType ?? 'MAIN_WAREHOUSE',
      city: body.city ?? null,
      province: body.province ?? null,
      country: body.country ?? 'Pakistan',
      address: body.address ?? null,
      phone: body.phone ?? null,
      email: body.email ?? null,
      managerName: body.managerName ?? null,
      capacityUnits: body.capacityUnits ?? 10000,
      priority: body.priority ?? 1,
      canReceive: body.canReceive ?? true,
      canShip: body.canShip ?? true,
      canPickup: body.canPickup ?? false,
      canReturn: body.canReturn ?? true,
      isDefault: body.isDefault ?? false,
      isActive: body.isActive ?? true,
    };

    const result = body.id
      ? await this.prisma.warehouse.update({
        where: { id: body.id },
        data,
      })
      : await this.prisma.warehouse.upsert({
        where: { organizationId_code: { organizationId: user.organizationId, code } },
        update: data,
        create: { organizationId: user.organizationId, ...data },
      });
    await this.notify(user.organizationId, 'warehouse.capacity.changed', {
      warehouseId: result.id,
    });
    return result;
  }

  async listLocations(user: AuthenticatedUser, warehouseId: string) {
    return this.prisma.warehouseLocation.findMany({
      where: { organizationId: user.organizationId, warehouseId },
      orderBy: [
        { zone: 'asc' },
        { aisle: 'asc' },
        { rack: 'asc' },
        { shelf: 'asc' },
        { bin: 'asc' },
      ],
    });
  }

  async createBulkLocations(
    user: AuthenticatedUser,
    warehouseId: string,
    body: {
      zone: string;
      aisle: string;
      rackCount: number;
      shelfCount: number;
      binCount: number;
      locationType?: string;
      capacityUnits?: number;
    },
  ) {
    const wh = await this.prisma.warehouse.findFirst({
      where: { id: warehouseId, organizationId: user.organizationId },
    });
    if (!wh) throw new NotFoundException('Warehouse not found');

    const created: unknown[] = [];
    let x = 0;
    for (let r = 1; r <= Math.min(20, Math.max(1, body.rackCount)); r++) {
      for (let s = 1; s <= Math.min(10, Math.max(1, body.shelfCount)); s++) {
        for (let b = 1; b <= Math.min(10, Math.max(1, body.binCount)); b++) {
          const rack = `R${String(r).padStart(2, '0')}`;
          const shelf = `S${String(s).padStart(2, '0')}`;
          const bin = `B${String(b).padStart(2, '0')}`;
          const code = `${wh.code}-${body.zone.toUpperCase()}-${body.aisle.toUpperCase()}-${rack}-${shelf}-${bin}`;
          const loc = await this.prisma.warehouseLocation.upsert({
            where: {
              organizationId_warehouseId_code: {
                organizationId: user.organizationId,
                warehouseId,
                code,
              },
            },
            update: {
              locationType: body.locationType ?? 'STORAGE',
              capacityUnits: body.capacityUnits ?? 250,
            },
            create: {
              organizationId: user.organizationId,
              warehouseId,
              code,
              locationType: body.locationType ?? 'STORAGE',
              zone: body.zone.toUpperCase(),
              aisle: body.aisle.toUpperCase(),
              rack,
              shelf,
              bin,
              capacityUnits: body.capacityUnits ?? 250,
              layoutX: (x % 8) * 140 + 20,
              layoutY: Math.floor(x / 8) * 90 + 20,
              layoutW: 120,
              layoutH: 72,
            },
          });
          created.push(loc);
          x++;
        }
      }
    }
    return { count: created.length, locations: created };
  }

  async optimizePickList(user: AuthenticatedUser, warehouseId: string, locationIds: string[]) {
    const locs = await this.prisma.warehouseLocation.findMany({
      where: {
        organizationId: user.organizationId,
        warehouseId,
        ...(locationIds.length > 0 ? { id: { in: locationIds } } : {}),
        isBlocked: false,
      },
    });
    const res = optimizePickRoute(locs.map((l) => ({ id: l.id, x: l.layoutX, y: l.layoutY })));
    const byId = new Map(locs.map((l) => [l.id, l]));
    return {
      totalDistance: res.totalDistance,
      stops: res.orderedIds.map((id, idx) => ({ step: idx + 1, ...byId.get(id) })),
    };
  }

  // ============================================================================
  // STOCK TRANSFERS (PHASE 4.8)
  // ============================================================================
  async listTransfers(user: AuthenticatedUser) {
    return this.prisma.inventoryTransfer.findMany({
      where: { organizationId: user.organizationId },
      include: {
        sourceWarehouse: { select: { id: true, name: true, code: true } },
        destinationWarehouse: { select: { id: true, name: true, code: true } },
        lines: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createTransfer(
    user: AuthenticatedUser,
    body: {
      sourceWarehouseId: string;
      destinationWarehouseId: string;
      notes?: string;
      lines: Array<{ variantId: string; requestedQty: number }>;
    },
  ) {
    if (body.sourceWarehouseId === body.destinationWarehouseId) {
      throw new BadRequestException('Source and destination warehouses must differ');
    }
    if (!body.lines?.length) throw new BadRequestException('At least one line is required');

    const variants = await this.prisma.productVariant.findMany({
      where: {
        organizationId: user.organizationId,
        id: { in: body.lines.map((l) => l.variantId) },
      },
      include: { product: { select: { costPrice: true } } },
    });
    const vMap = new Map(variants.map((v) => [v.id, v]));

    const transfer = await this.prisma.inventoryTransfer.create({
      data: {
        organizationId: user.organizationId,
        transferNumber: this.code('TRF'),
        sourceWarehouseId: body.sourceWarehouseId,
        destinationWarehouseId: body.destinationWarehouseId,
        status: 'REQUESTED',
        notes: body.notes,
        requestedById: user.id,
        lines: {
          create: body.lines.map((l) => {
            const v = vMap.get(l.variantId);
            if (!v) throw new NotFoundException(`Variant ${l.variantId} not found`);
            if (l.requestedQty <= 0) throw new BadRequestException('Quantity must be positive');
            return {
              variantId: v.id,
              sku: v.sku,
              requestedQty: l.requestedQty,
              unitCost: v.costPrice ?? v.product.costPrice ?? 0,
            };
          }),
        },
      },
      include: { sourceWarehouse: true, destinationWarehouse: true, lines: true },
    });
    await this.notify(user.organizationId, 'inventory.transfer.created', {
      transferId: transfer.id,
    });
    return transfer;
  }

  async approveTransfer(user: AuthenticatedUser, id: string) {
    const tr = await this.prisma.inventoryTransfer.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!tr) throw new NotFoundException('Transfer not found');
    if (tr.status !== 'REQUESTED' && tr.status !== 'DRAFT') {
      throw new ConflictException(`Cannot approve transfer in status ${tr.status}`);
    }
    return this.prisma.inventoryTransfer.update({
      where: { id },
      data: { status: 'APPROVED', approvedById: user.id },
      include: { sourceWarehouse: true, destinationWarehouse: true, lines: true },
    });
  }

  async dispatchTransfer(user: AuthenticatedUser, id: string) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const tr = await tx.inventoryTransfer.findFirst({
        where: { id, organizationId: user.organizationId },
        include: { lines: true },
      });
      if (!tr) throw new NotFoundException('Transfer not found');
      if (tr.status !== 'APPROVED') {
        throw new ConflictException('Transfer must be APPROVED before dispatch');
      }

      for (const line of tr.lines) {
        const affected = await tx.$executeRaw`
          UPDATE inv_balances
          SET onHand = onHand - ${line.requestedQty}, version = version + 1, updatedAt = NOW()
          WHERE organizationId = ${user.organizationId}
            AND variantId = ${line.variantId}
            AND warehouseId = ${tr.sourceWarehouseId}
            AND (onHand - reserved - damaged - quarantined - blocked) >= ${line.requestedQty}
        `;
        if (Number(affected) === 0) {
          throw new ConflictException(`Insufficient available stock at source for ${line.sku}`);
        }

        const srcBal = await tx.inventoryBalance.findUnique({
          where: {
            organizationId_variantId_warehouseId: {
              organizationId: user.organizationId,
              variantId: line.variantId,
              warehouseId: tr.sourceWarehouseId,
            },
          },
        });

        await tx.inventoryBalance.upsert({
          where: {
            organizationId_variantId_warehouseId: {
              organizationId: user.organizationId,
              variantId: line.variantId,
              warehouseId: tr.destinationWarehouseId,
            },
          },
          update: { inTransit: { increment: line.requestedQty }, version: { increment: 1 } },
          create: {
            organizationId: user.organizationId,
            variantId: line.variantId,
            warehouseId: tr.destinationWarehouseId,
            inTransit: line.requestedQty,
          },
        });

        await tx.inventoryMovement.create({
          data: {
            organizationId: user.organizationId,
            variantId: line.variantId,
            warehouseId: tr.sourceWarehouseId,
            type: 'STOCK_TRANSFER_OUT',
            quantityDelta: -line.requestedQty,
            onHandDelta: -line.requestedQty,
            previousOnHand: (srcBal?.onHand ?? 0) + line.requestedQty,
            newOnHand: srcBal?.onHand ?? 0,
            unitCost: line.unitCost,
            totalCost: new Decimal(line.unitCost).times(line.requestedQty).toDecimalPlaces(2),
            referenceType: 'TRANSFER',
            referenceId: tr.id,
            reason: `Transfer ${tr.transferNumber} dispatched`,
            idempotencyKey: `TRF-OUT:${tr.id}:${line.id}`,
            actorId: user.id,
          },
        });

        await tx.inventoryTransferLine.update({
          where: { id: line.id },
          data: { dispatchedQty: line.requestedQty },
        });
      }

      return tx.inventoryTransfer.update({
        where: { id },
        data: { status: 'IN_TRANSIT', dispatchedAt: new Date() },
        include: { sourceWarehouse: true, destinationWarehouse: true, lines: true },
      });
    });

    await this.notify(user.organizationId, 'inventory.transfer.dispatched', { transferId: id });
    return updated;
  }

  async receiveTransfer(
    user: AuthenticatedUser,
    id: string,
    body: {
      lines: Array<{
        lineId: string;
        receivedQty: number;
        damagedQty?: number;
        discrepancyNote?: string;
      }>;
    },
  ) {
    const updated = await this.prisma.$transaction(async (tx) => {
      const tr = await tx.inventoryTransfer.findFirst({
        where: { id, organizationId: user.organizationId },
        include: { lines: true },
      });
      if (!tr) throw new NotFoundException('Transfer not found');
      if (tr.status !== 'IN_TRANSIT' && tr.status !== 'PARTIALLY_RECEIVED') {
        throw new ConflictException(`Cannot receive transfer in status ${tr.status}`);
      }

      const lineMap = new Map(tr.lines.map((l) => [l.id, l]));
      for (const reqLine of body.lines) {
        const line = lineMap.get(reqLine.lineId);
        if (!line) throw new NotFoundException(`Transfer line ${reqLine.lineId} not found`);
        const damaged = reqLine.damagedQty ?? 0;
        const totalTaking = reqLine.receivedQty + damaged;
        const pending = line.dispatchedQty - line.receivedQty - line.damagedQty;
        if (totalTaking <= 0 || totalTaking > pending) {
          throw new BadRequestException(`Invalid receipt qty for ${line.sku}: pending ${pending}`);
        }

        const dst = await tx.inventoryBalance.findUnique({
          where: {
            organizationId_variantId_warehouseId: {
              organizationId: user.organizationId,
              variantId: line.variantId,
              warehouseId: tr.destinationWarehouseId,
            },
          },
        });
        const prevOnHand = dst?.onHand ?? 0;

        await tx.inventoryBalance.update({
          where: {
            organizationId_variantId_warehouseId: {
              organizationId: user.organizationId,
              variantId: line.variantId,
              warehouseId: tr.destinationWarehouseId,
            },
          },
          data: {
            onHand: { increment: totalTaking },
            damaged: { increment: damaged },
            inTransit: { decrement: totalTaking },
            version: { increment: 1 },
          },
        });

        await tx.inventoryMovement.create({
          data: {
            organizationId: user.organizationId,
            variantId: line.variantId,
            warehouseId: tr.destinationWarehouseId,
            type: 'STOCK_TRANSFER_IN',
            quantityDelta: reqLine.receivedQty,
            onHandDelta: totalTaking,
            damagedDelta: damaged,
            previousOnHand: prevOnHand,
            newOnHand: prevOnHand + totalTaking,
            unitCost: line.unitCost,
            totalCost: new Decimal(line.unitCost).times(totalTaking).toDecimalPlaces(2),
            referenceType: 'TRANSFER',
            referenceId: tr.id,
            reason: `Transfer ${tr.transferNumber} received${damaged > 0 ? ` (${damaged} damaged)` : ''}`,
            idempotencyKey: `TRF-IN:${tr.id}:${line.id}:${line.receivedQty + reqLine.receivedQty}`,
            actorId: user.id,
          },
        });

        await tx.inventoryTransferLine.update({
          where: { id: line.id },
          data: {
            receivedQty: { increment: reqLine.receivedQty },
            damagedQty: { increment: damaged },
            discrepancyNote: reqLine.discrepancyNote ?? line.discrepancyNote,
          },
        });
      }

      const freshLines = await tx.inventoryTransferLine.findMany({ where: { transferId: tr.id } });
      const allDone = freshLines.every((l) => l.receivedQty + l.damagedQty >= l.dispatchedQty);
      return tx.inventoryTransfer.update({
        where: { id },
        data: { status: allDone ? 'RECEIVED' : 'PARTIALLY_RECEIVED', receivedAt: new Date() },
        include: { sourceWarehouse: true, destinationWarehouse: true, lines: true },
      });
    });

    await this.notify(user.organizationId, 'inventory.transfer.received', { transferId: id });
    return updated;
  }

  // ============================================================================
  // GOODS RECEIVING / GRN & QC (PHASE 4.6)
  // ============================================================================
  async listReceipts(user: AuthenticatedUser) {
    return this.prisma.goodsReceipt.findMany({
      where: { organizationId: user.organizationId },
      include: { warehouse: { select: { name: true, code: true } }, lines: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createReceipt(
    user: AuthenticatedUser,
    body: {
      warehouseId: string;
      supplierName?: string;
      poReference?: string;
      invoiceNumber?: string;
      notes?: string;
      lines: Array<{
        variantId: string;
        orderedQty?: number;
        receivedQty: number;
        acceptedQty: number;
        quarantinedQty?: number;
        damagedQty?: number;
        unitCost: number;
        batchNumber?: string;
        defectNotes?: string;
      }>;
    },
  ) {
    if (!body.lines?.length) throw new BadRequestException('GRN requires at least one line');
    const variants = await this.prisma.productVariant.findMany({
      where: {
        organizationId: user.organizationId,
        id: { in: body.lines.map((l) => l.variantId) },
      },
    });
    const vMap = new Map(variants.map((v) => [v.id, v]));

    return this.prisma.goodsReceipt.create({
      data: {
        organizationId: user.organizationId,
        grnNumber: this.code('GRN'),
        warehouseId: body.warehouseId,
        supplierName: body.supplierName,
        poReference: body.poReference,
        invoiceNumber: body.invoiceNumber,
        notes: body.notes,
        status: 'INSPECTION',
        receivedById: user.id,
        lines: {
          create: body.lines.map((l) => {
            const v = vMap.get(l.variantId);
            if (!v) throw new NotFoundException(`Variant ${l.variantId} not found`);
            return {
              variantId: v.id,
              sku: v.sku,
              orderedQty: l.orderedQty ?? l.receivedQty,
              receivedQty: l.receivedQty,
              acceptedQty: l.acceptedQty,
              quarantinedQty: l.quarantinedQty ?? 0,
              damagedQty: l.damagedQty ?? 0,
              rejectedQty: Math.max(
                0,
                l.receivedQty - l.acceptedQty - (l.quarantinedQty ?? 0) - (l.damagedQty ?? 0),
              ),
              unitCost: l.unitCost,
              batchNumber: l.batchNumber,
              defectNotes: l.defectNotes,
            };
          }),
        },
      },
      include: { warehouse: true, lines: true },
    });
  }

  async postReceipt(user: AuthenticatedUser, id: string) {
    const res = await this.prisma.$transaction(async (tx) => {
      const grn = await tx.goodsReceipt.findFirst({
        where: { id, organizationId: user.organizationId },
        include: { lines: true },
      });
      if (!grn) throw new NotFoundException('GRN not found');
      if (grn.status === 'COMPLETED') throw new ConflictException('GRN already posted');

      for (const line of grn.lines) {
        const physicalIn = line.acceptedQty + line.quarantinedQty + line.damagedQty;
        if (physicalIn <= 0) continue;

        const prev = await tx.inventoryBalance.findUnique({
          where: {
            organizationId_variantId_warehouseId: {
              organizationId: user.organizationId,
              variantId: line.variantId,
              warehouseId: grn.warehouseId,
            },
          },
        });
        const prevOnHand = prev?.onHand ?? 0;

        await tx.inventoryBalance.upsert({
          where: {
            organizationId_variantId_warehouseId: {
              organizationId: user.organizationId,
              variantId: line.variantId,
              warehouseId: grn.warehouseId,
            },
          },
          update: {
            onHand: { increment: physicalIn },
            quarantined: { increment: line.quarantinedQty },
            damaged: { increment: line.damagedQty },
            version: { increment: 1 },
          },
          create: {
            organizationId: user.organizationId,
            variantId: line.variantId,
            warehouseId: grn.warehouseId,
            onHand: physicalIn,
            quarantined: line.quarantinedQty,
            damaged: line.damagedQty,
          },
        });

        await tx.inventoryMovement.create({
          data: {
            organizationId: user.organizationId,
            variantId: line.variantId,
            warehouseId: grn.warehouseId,
            type: 'PURCHASE_RECEIPT',
            quantityDelta: physicalIn,
            onHandDelta: physicalIn,
            quarantineDelta: line.quarantinedQty,
            damagedDelta: line.damagedQty,
            previousOnHand: prevOnHand,
            newOnHand: prevOnHand + physicalIn,
            unitCost: line.unitCost,
            totalCost: new Decimal(line.unitCost).times(physicalIn).toDecimalPlaces(2),
            referenceType: 'GRN',
            referenceId: grn.id,
            reason: `GRN ${grn.grnNumber} posted (${line.acceptedQty} accepted)`,
            idempotencyKey: `GRN:${grn.id}:${line.id}`,
            actorId: user.id,
          },
        });

        if (line.acceptedQty > 0) {
          await tx.inventoryCostLayer.create({
            data: {
              organizationId: user.organizationId,
              warehouseId: grn.warehouseId,
              variantId: line.variantId,
              sourceType: 'RECEIPT',
              sourceRef: grn.grnNumber,
              receivedQty: line.acceptedQty,
              remainingQty: line.acceptedQty,
              unitCost: line.unitCost,
            },
          });
        }
      }

      return tx.goodsReceipt.update({
        where: { id },
        data: { status: 'COMPLETED', receivedAt: new Date() },
        include: { warehouse: true, lines: true },
      });
    });

    await this.notify(user.organizationId, 'inventory.received', { grnId: id });
    return res;
  }

  // ============================================================================
  // ADJUSTMENT APPROVAL WORKFLOW (PHASE 4.7)
  // ============================================================================
  async listAdjustmentRequests(user: AuthenticatedUser) {
    return this.prisma.inventoryAdjustmentRequest.findMany({
      where: { organizationId: user.organizationId },
      include: { warehouse: { select: { name: true, code: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createAdjustmentRequest(
    user: AuthenticatedUser,
    body: {
      warehouseId: string;
      variantId: string;
      adjustmentType: string;
      quantityDelta: number;
      reason: string;
      notes?: string;
    },
  ) {
    const variant = await this.prisma.productVariant.findFirst({
      where: { id: body.variantId, organizationId: user.organizationId },
      include: { product: { select: { costPrice: true } } },
    });
    if (!variant) throw new NotFoundException('Variant not found');

    const bal = await this.prisma.inventoryBalance.findUnique({
      where: {
        organizationId_variantId_warehouseId: {
          organizationId: user.organizationId,
          variantId: variant.id,
          warehouseId: body.warehouseId,
        },
      },
    });
    const unitCost = new Decimal(variant.costPrice ?? variant.product.costPrice ?? 0);
    return this.prisma.inventoryAdjustmentRequest.create({
      data: {
        organizationId: user.organizationId,
        requestNumber: this.code('ADJ'),
        warehouseId: body.warehouseId,
        variantId: variant.id,
        sku: variant.sku,
        adjustmentType: body.adjustmentType,
        expectedOnHand: bal?.onHand ?? 0,
        quantityDelta: body.quantityDelta,
        unitCost,
        costImpact: unitCost.times(body.quantityDelta).toDecimalPlaces(2),
        reason: body.reason,
        notes: body.notes,
        status: 'SUBMITTED',
        requestedById: user.id,
      },
      include: { warehouse: true },
    });
  }

  async decideAdjustment(user: AuthenticatedUser, id: string, approve: boolean) {
    if (!approve) {
      return this.prisma.inventoryAdjustmentRequest.update({
        where: { id },
        data: { status: 'REJECTED', approvedById: user.id },
      });
    }

    const res = await this.prisma.$transaction(async (tx) => {
      const req = await tx.inventoryAdjustmentRequest.findFirst({
        where: { id, organizationId: user.organizationId },
      });
      if (!req) throw new NotFoundException('Adjustment request not found');
      if (req.status !== 'SUBMITTED') {
        throw new ConflictException(`Cannot approve request in status ${req.status}`);
      }

      const bal = await tx.inventoryBalance.findUnique({
        where: {
          organizationId_variantId_warehouseId: {
            organizationId: user.organizationId,
            variantId: req.variantId,
            warehouseId: req.warehouseId,
          },
        },
      });
      const currentOnHand = bal?.onHand ?? 0;
      const newOnHand = currentOnHand + req.quantityDelta;
      if (newOnHand < 0) throw new ConflictException('Resulting stock would be negative');

      await tx.inventoryBalance.upsert({
        where: {
          organizationId_variantId_warehouseId: {
            organizationId: user.organizationId,
            variantId: req.variantId,
            warehouseId: req.warehouseId,
          },
        },
        update: { onHand: newOnHand, version: { increment: 1 } },
        create: {
          organizationId: user.organizationId,
          variantId: req.variantId,
          warehouseId: req.warehouseId,
          onHand: newOnHand,
        },
      });

      await tx.inventoryMovement.create({
        data: {
          organizationId: user.organizationId,
          variantId: req.variantId,
          warehouseId: req.warehouseId,
          type: req.quantityDelta >= 0 ? 'MANUAL_INCREASE' : 'MANUAL_DECREASE',
          quantityDelta: req.quantityDelta,
          onHandDelta: req.quantityDelta,
          previousOnHand: currentOnHand,
          newOnHand,
          unitCost: req.unitCost,
          totalCost: req.costImpact,
          referenceType: 'ADJUSTMENT',
          referenceId: req.id,
          reason: `${req.requestNumber}: ${req.reason}`,
          idempotencyKey: `ADJ-POST:${req.id}`,
          actorId: user.id,
        },
      });

      return tx.inventoryAdjustmentRequest.update({
        where: { id },
        data: { status: 'POSTED', approvedById: user.id, postedAt: new Date() },
        include: { warehouse: true },
      });
    });

    await this.notify(user.organizationId, 'inventory.adjustment.approved', { requestId: id });
    return res;
  }

  // ============================================================================
  // STOCK COUNTING & RECONCILIATION (PHASE 4.10)
  // ============================================================================
  async listCounts(user: AuthenticatedUser) {
    return this.prisma.stockCount.findMany({
      where: { organizationId: user.organizationId },
      include: { warehouse: { select: { name: true, code: true } }, lines: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createStockCount(
    user: AuthenticatedUser,
    body: { warehouseId: string; countType?: string; isBlind?: boolean; notes?: string },
  ) {
    const balances = await this.prisma.inventoryBalance.findMany({
      where: { organizationId: user.organizationId, warehouseId: body.warehouseId },
      include: {
        variant: {
          select: { sku: true, costPrice: true, product: { select: { costPrice: true } } },
        },
      },
      take: 100,
    });
    if (balances.length === 0)
      throw new BadRequestException('No stock balances found in warehouse');

    return this.prisma.stockCount.create({
      data: {
        organizationId: user.organizationId,
        countNumber: this.code('CNT'),
        warehouseId: body.warehouseId,
        countType: body.countType ?? 'CYCLE',
        isBlind: body.isBlind ?? false,
        status: 'IN_PROGRESS',
        notes: body.notes,
        createdById: user.id,
        lines: {
          create: balances.map((b) => ({
            variantId: b.variantId,
            sku: b.variant.sku,
            expectedQty: b.onHand,
            unitCost: b.variant.costPrice ?? b.variant.product.costPrice ?? 0,
          })),
        },
      },
      include: { warehouse: true, lines: true },
    });
  }

  async submitCountQuantities(
    user: AuthenticatedUser,
    id: string,
    body: { lines: Array<{ lineId: string; countedQty: number }> },
  ) {
    const count = await this.prisma.stockCount.findFirst({
      where: { id, organizationId: user.organizationId },
      include: { lines: true },
    });
    if (!count) throw new NotFoundException('Stock count not found');

    const map = new Map(count.lines.map((l) => [l.id, l]));
    for (const item of body.lines) {
      const line = map.get(item.lineId);
      if (!line) continue;
      const varianceQty = item.countedQty - line.expectedQty;
      const varianceValue = new Decimal(line.unitCost).times(varianceQty).toDecimalPlaces(2);
      await this.prisma.stockCountLine.update({
        where: { id: line.id },
        data: { countedQty: item.countedQty, varianceQty, varianceValue },
      });
    }

    return this.prisma.stockCount.update({
      where: { id },
      data: { status: 'SUBMITTED' },
      include: { warehouse: true, lines: true },
    });
  }

  async postStockCount(user: AuthenticatedUser, id: string) {
    const res = await this.prisma.$transaction(async (tx) => {
      const count = await tx.stockCount.findFirst({
        where: { id, organizationId: user.organizationId },
        include: { lines: true },
      });
      if (!count) throw new NotFoundException('Stock count not found');
      if (count.status === 'POSTED') throw new ConflictException('Already posted');

      for (const line of count.lines) {
        if (line.countedQty === null || line.varianceQty === 0) continue;
        const bal = await tx.inventoryBalance.findUnique({
          where: {
            organizationId_variantId_warehouseId: {
              organizationId: user.organizationId,
              variantId: line.variantId,
              warehouseId: count.warehouseId,
            },
          },
        });
        const prev = bal?.onHand ?? 0;
        const next = Math.max(0, prev + line.varianceQty);

        await tx.inventoryBalance.update({
          where: {
            organizationId_variantId_warehouseId: {
              organizationId: user.organizationId,
              variantId: line.variantId,
              warehouseId: count.warehouseId,
            },
          },
          data: { onHand: next, version: { increment: 1 } },
        });

        await tx.inventoryMovement.create({
          data: {
            organizationId: user.organizationId,
            variantId: line.variantId,
            warehouseId: count.warehouseId,
            type: 'STOCK_CORRECTION',
            quantityDelta: line.varianceQty,
            onHandDelta: next - prev,
            previousOnHand: prev,
            newOnHand: next,
            unitCost: line.unitCost,
            totalCost: line.varianceValue,
            referenceType: 'STOCK_COUNT',
            referenceId: count.id,
            reason: `Stock count ${count.countNumber} variance correction`,
            idempotencyKey: `CNT-POST:${count.id}:${line.id}`,
            actorId: user.id,
          },
        });
      }

      return tx.stockCount.update({
        where: { id },
        data: { status: 'POSTED', approvedById: user.id, postedAt: new Date() },
        include: { warehouse: true, lines: true },
      });
    });

    await this.notify(user.organizationId, 'inventory.count.completed', { countId: id });
    return res;
  }

  // ============================================================================
  // LEDGER RECONCILIATION & VALUATION (PHASE 4.5, 4.11 & 4.16.2)
  // ============================================================================
  async reconcileLedger(user: AuthenticatedUser) {
    const orgId = user.organizationId;
    const [balances, sums, activeRes, openTransfers, costLayerSums] = await Promise.all([
      this.prisma.inventoryBalance.findMany({
        where: { organizationId: orgId },
        include: {
          variant: { select: { sku: true, title: true, product: { select: { name: true, costPrice: true } } } },
          warehouse: { select: { code: true, name: true } },
        },
      }),
      this.prisma.inventoryMovement.groupBy({
        by: ['variantId', 'warehouseId'],
        where: { organizationId: orgId },
        _sum: { onHandDelta: true },
      }),
      this.prisma.inventoryReservation.groupBy({
        by: ['variantId', 'warehouseId'],
        where: { organizationId: orgId, status: 'ACTIVE' },
        _sum: { quantity: true },
      }),
      this.prisma.inventoryTransfer.findMany({
        where: { organizationId: orgId, status: { in: ['IN_TRANSIT', 'PARTIALLY_RECEIVED'] } },
        include: { lines: true },
      }),
      this.prisma.inventoryCostLayer.groupBy({
        by: ['variantId', 'warehouseId'],
        where: { organizationId: orgId },
        _sum: { remainingQty: true },
      }),
    ]);

    const sumMap = new Map(sums.map((s) => [`${s.variantId}:${s.warehouseId}`, s._sum.onHandDelta ?? 0]));
    const resMap = new Map(activeRes.map((r) => [`${r.variantId}:${r.warehouseId}`, r._sum.quantity ?? 0]));
    const transitMap = new Map<string, number>();
    for (const tr of openTransfers) {
      for (const l of tr.lines) {
        const key = `${l.variantId}:${tr.destinationWarehouseId}`;
        const pending = Math.max(0, l.dispatchedQty - l.receivedQty - l.damagedQty);
        transitMap.set(key, (transitMap.get(key) ?? 0) + pending);
      }
    }
    const layerMap = new Map(costLayerSums.map((c) => [`${c.variantId}:${c.warehouseId}`, c._sum.remainingQty ?? 0]));

    const discrepancies: Array<{
      checkType: 'LEDGER_ON_HAND' | 'RESERVATION' | 'IN_TRANSIT' | 'COST_LAYER' | 'NEGATIVE_INVARIANT';
      balanceId: string;
      sku: string;
      productName: string;
      warehouse: string;
      actualQty: number;
      expectedQty: number;
      diff: number;
      financialImpact: number;
      possibleCause: string;
    }> = [];

    for (const b of balances) {
      const key = `${b.variantId}:${b.warehouseId}`;
      const unitCost = Number(b.variant.product.costPrice ?? 0);

      const unavailable = b.reserved + b.damaged + b.quarantined + b.blocked;
      if (b.onHand < 0 || b.reserved < 0 || b.damaged < 0 || b.quarantined < 0 || b.blocked < 0 || unavailable > b.onHand) {
        discrepancies.push({
          checkType: 'NEGATIVE_INVARIANT',
          balanceId: b.id,
          sku: b.variant.sku,
          productName: b.variant.product.name,
          warehouse: b.warehouse.code,
          actualQty: b.onHand,
          expectedQty: unavailable,
          diff: b.onHand - unavailable,
          financialImpact: Number(((b.onHand - unavailable) * unitCost).toFixed(2)),
          possibleCause: 'Unavailable buckets exceed physical on-hand or negative balance detected',
        });
      }

      const expectedOnHand = sumMap.get(key) ?? 0;
      if (b.onHand !== expectedOnHand) {
        const diff = b.onHand - expectedOnHand;
        discrepancies.push({
          checkType: 'LEDGER_ON_HAND',
          balanceId: b.id,
          sku: b.variant.sku,
          productName: b.variant.product.name,
          warehouse: b.warehouse.code,
          actualQty: b.onHand,
          expectedQty: expectedOnHand,
          diff,
          financialImpact: Number((diff * unitCost).toFixed(2)),
          possibleCause: 'Balance mutated outside ledger or missing opening movement',
        });
      }

      const expectedReserved = resMap.get(key) ?? 0;
      if (b.reserved !== expectedReserved) {
        const diff = b.reserved - expectedReserved;
        discrepancies.push({
          checkType: 'RESERVATION',
          balanceId: b.id,
          sku: b.variant.sku,
          productName: b.variant.product.name,
          warehouse: b.warehouse.code,
          actualQty: b.reserved,
          expectedQty: expectedReserved,
          diff,
          financialImpact: Number((diff * unitCost).toFixed(2)),
          possibleCause: 'Reservation status out of sync with balance reserved bucket',
        });
      }

      const expectedTransit = transitMap.get(key) ?? 0;
      if (b.inTransit !== expectedTransit) {
        const diff = b.inTransit - expectedTransit;
        discrepancies.push({
          checkType: 'IN_TRANSIT',
          balanceId: b.id,
          sku: b.variant.sku,
          productName: b.variant.product.name,
          warehouse: b.warehouse.code,
          actualQty: b.inTransit,
          expectedQty: expectedTransit,
          diff,
          financialImpact: Number((diff * unitCost).toFixed(2)),
          possibleCause: 'In-transit quantity differs from pending transfer line quantities',
        });
      }

      const expectedLayerQty = layerMap.get(key) ?? 0;
      if (b.onHand > 0 && expectedLayerQty !== b.onHand) {
        const diff = b.onHand - expectedLayerQty;
        discrepancies.push({
          checkType: 'COST_LAYER',
          balanceId: b.id,
          sku: b.variant.sku,
          productName: b.variant.product.name,
          warehouse: b.warehouse.code,
          actualQty: expectedLayerQty,
          expectedQty: b.onHand,
          diff,
          financialImpact: Number((diff * unitCost).toFixed(2)),
          possibleCause: 'Missing FIFO cost layer for existing opening or adjusted balance',
        });
      }
    }

    return {
      totalChecked: balances.length,
      checksPerformed: ['NEGATIVE_INVARIANT', 'LEDGER_ON_HAND', 'RESERVATION', 'IN_TRANSIT', 'COST_LAYER'],
      discrepancyCount: discrepancies.length,
      ledgerDiscrepancies: discrepancies.filter((d) => d.checkType === 'LEDGER_ON_HAND').length,
      reservationDiscrepancies: discrepancies.filter((d) => d.checkType === 'RESERVATION').length,
      transitDiscrepancies: discrepancies.filter((d) => d.checkType === 'IN_TRANSIT').length,
      costLayerDiscrepancies: discrepancies.filter((d) => d.checkType === 'COST_LAYER').length,
      isConsistent: discrepancies.length === 0,
      discrepancies,
    };
  }

  async backfillMissingCostLayers(user: AuthenticatedUser) {
    const orgId = user.organizationId;
    const [balances, existingSums] = await Promise.all([
      this.prisma.inventoryBalance.findMany({
        where: { organizationId: orgId, onHand: { gt: 0 } },
        include: {
          variant: { select: { sku: true, costPrice: true, product: { select: { costPrice: true } } } },
        },
      }),
      this.prisma.inventoryCostLayer.groupBy({
        by: ['variantId', 'warehouseId'],
        where: { organizationId: orgId },
        _sum: { remainingQty: true },
      }),
    ]);

    const existingMap = new Map(existingSums.map((e) => [`${e.variantId}:${e.warehouseId}`, e._sum.remainingQty ?? 0]));
    let created = 0;

    for (const b of balances) {
      const key = `${b.variantId}:${b.warehouseId}`;
      const existingQty = existingMap.get(key) ?? 0;
      const missing = b.onHand - existingQty;
      if (missing > 0) {
        await this.prisma.inventoryCostLayer.create({
          data: {
            organizationId: orgId,
            warehouseId: b.warehouseId,
            variantId: b.variantId,
            sourceType: 'OPENING',
            sourceRef: `BACKFILL:${b.id}`,
            receivedQty: missing,
            remainingQty: missing,
            unitCost: b.variant.costPrice ?? b.variant.product.costPrice ?? 0,
          },
        });
        created++;
      }
    }

    return { scanned: balances.length, layersCreated: created };
  }

  async getValuation(user: AuthenticatedUser) {
    const balances = await this.prisma.inventoryBalance.findMany({
      where: { organizationId: user.organizationId },
      include: {
        warehouse: { select: { name: true, code: true } },
        variant: {
          select: {
            sku: true,
            title: true,
            costPrice: true,
            sellingPrice: true,
            product: { select: { name: true, costPrice: true, sellingPrice: true } },
          },
        },
      },
    });
    const layers = await this.prisma.inventoryCostLayer.findMany({
      where: { organizationId: user.organizationId },
      include: { warehouse: { select: { code: true } } },
      orderBy: { receivedAt: 'asc' },
      take: 100,
    });

    const items = balances.map((b) => {
      const unitCost = Number(b.variant.costPrice ?? b.variant.product.costPrice ?? 0);
      const unitRetail = Number(b.variant.sellingPrice ?? b.variant.product.sellingPrice ?? 0);
      return {
        id: b.id,
        sku: b.variant.sku,
        product: b.variant.product.name,
        variant: b.variant.title,
        warehouse: b.warehouse.code,
        onHand: b.onHand,
        unitCost,
        unitRetail,
        costValue: Number((unitCost * b.onHand).toFixed(2)),
        retailValue: Number((unitRetail * b.onHand).toFixed(2)),
        grossMarginPct:
          unitRetail > 0 ? Number((((unitRetail - unitCost) / unitRetail) * 100).toFixed(1)) : 0,
      };
    });

    const totalCost = items.reduce((s, i) => s + i.costValue, 0);
    const totalRetail = items.reduce((s, i) => s + i.retailValue, 0);
    const fifoDemo = computeFifoCost(
      [
        { receivedQty: 100, remainingQty: 100, unitCost: 100 },
        { receivedQty: 100, remainingQty: 100, unitCost: 120 },
      ],
      120,
    );

    return {
      summary: {
        totalCost: Number(totalCost.toFixed(2)),
        totalRetail: Number(totalRetail.toFixed(2)),
        potentialProfit: Number((totalRetail - totalCost).toFixed(2)),
        totalLayers: layers.length,
        fifoReferenceCheck: {
          exampleCogs: fifoDemo.cogs.toNumber(),
          exampleRemainingValue: fifoDemo.remainingValue.toNumber(),
        },
      },
      items,
      layers,
    };
  }

  // ============================================================================
  // REPLENISHMENT, ABC/XYZ, FORECASTING & AI INTELLIGENCE (PHASE 4.12 & 4.14)
  // ============================================================================
  async getReplenishmentAndIntelligence(user: AuthenticatedUser) {
    const balances = await this.prisma.inventoryBalance.findMany({
      where: { organizationId: user.organizationId },
      include: {
        warehouse: { select: { name: true, code: true } },
        variant: {
          select: {
            sku: true,
            title: true,
            costPrice: true,
            product: { select: { id: true, name: true, costPrice: true } },
          },
        },
      },
    });

    const abc = classifyAbc(
      balances.map((b) => {
        const cost = Number(b.variant.costPrice ?? b.variant.product.costPrice ?? 0);
        return {
          id: b.id,
          sku: b.variant.sku,
          product: b.variant.product.name,
          variant: b.variant.title,
          warehouse: b.warehouse.code,
          onHand: b.onHand,
          available: Math.max(0, b.onHand - b.reserved - b.damaged - b.quarantined - b.blocked),
          lowStockThreshold: b.lowStockThreshold,
          reorderPoint: b.reorderPoint,
          unitCost: cost,
          annualValue: b.onHand * cost,
        };
      }),
    );

    const recommendations = abc
      .filter((x) => x.available <= x.reorderPoint)
      .map((x) => ({
        ...x,
        suggestedOrderQty: Math.max(20, x.reorderPoint * 2 - x.available),
        estimatedCost: Number(
          (Math.max(20, x.reorderPoint * 2 - x.available) * x.unitCost).toFixed(2),
        ),
      }));

    // Phase 4.16.10 FIX: Only genuine fulfilled customer sales (ORDER_DISPATCH) count as demand.
    const salesMovements = await this.prisma.inventoryMovement.findMany({
      where: {
        organizationId: user.organizationId,
        type: 'ORDER_DISPATCH',
      },
      orderBy: { createdAt: 'asc' },
      take: 500,
    });
    const salesByDay = new Map<string, number>();
    for (const sm of salesMovements) {
      const day = sm.createdAt.toISOString().slice(0, 10);
      salesByDay.set(day, (salesByDay.get(day) ?? 0) + Math.abs(sm.quantityDelta));
    }
    const dailyDemandSeries = Array.from(salesByDay.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, qty]) => qty);

    const adjustMovements = await this.prisma.inventoryMovement.findMany({
      where: {
        organizationId: user.organizationId,
        type: { in: ['MANUAL_INCREASE', 'MANUAL_DECREASE', 'DAMAGED_STOCK', 'STOCK_WRITE_OFF', 'ORDER_DISPATCH'] },
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    const anomalies = detectAnomaliesMad(
      adjustMovements.map((m) => ({ id: m.id, value: Math.abs(m.quantityDelta) })),
    ).filter((a) => a.isAnomaly);

    const rawForecast = forecastDemand(dailyDemandSeries, 30);
    const forecast = {
      ...rawForecast,
      source: 'ORDER_DISPATCH',
      observedSalesDays: dailyDemandSeries.length,
      observedSalesUnits: dailyDemandSeries.reduce((a, b) => a + b, 0),
      reason:
        rawForecast.status === 'INSUFFICIENT_DATA'
          ? `Only ${dailyDemandSeries.length} day(s) of fulfilled ORDER_DISPATCH sales history exist. Minimum 7 daily sales observations required before generating a validated forecast.`
          : 'Validated on fulfilled ORDER_DISPATCH sales movements grouped by day.',
    };

    // Detect broken size runs per product
    const byProduct = new Map<string, Array<{ size: string; avail: number; name: string }>>();
    for (const b of balances) {
      const size =
        String(b.variant.title || '')
          .split('/')[1]
          ?.trim() || 'ONE_SIZE';
      const list = byProduct.get(b.variant.product.id) ?? [];
      list.push({
        size,
        avail: Math.max(0, b.onHand - b.reserved - b.damaged - b.quarantined - b.blocked),
        name: b.variant.product.name,
      });
      byProduct.set(b.variant.product.id, list);
    }
    const brokenSizeRuns = Array.from(byProduct.entries())
      .filter(
        ([, rows]) =>
          rows.length > 1 && rows.some((r) => r.avail === 0) && rows.some((r) => r.avail > 0),
      )
      .map(([productId, rows]) => ({
        productId,
        productName: rows[0].name,
        outSizes: rows.filter((r) => r.avail === 0).map((r) => r.size),
        inStockSizes: rows.filter((r) => r.avail > 0).map((r) => r.size),
      }));

    return {
      abcSummary: {
        aCount: abc.filter((x) => x.abcClass === 'A').length,
        bCount: abc.filter((x) => x.abcClass === 'B').length,
        cCount: abc.filter((x) => x.abcClass === 'C').length,
      },
      abcItems: abc.slice(0, 50),
      recommendations,
      brokenSizeRuns,
      anomalies,
      forecast,
    };
  }

  async queryAiAssistant(user: AuthenticatedUser, question: string) {
    const q = question.toLowerCase();
    const dash = await this.getDashboardAnalytics(user);
    const intel = await this.getReplenishmentAndIntelligence(user);

    if (
      q.includes('low') ||
      q.includes('out') ||
      q.includes('restock') ||
      q.includes('replenish')
    ) {
      return {
        tool: 'get_low_stock_products',
        answer: `Found ${dash.kpis.lowStockCount} low-stock and ${dash.kpis.outOfStockCount} out-of-stock SKUs. ${intel.recommendations.length} SKUs are at or below reorder point.`,
        data: intel.recommendations.slice(0, 10),
      };
    }
    if (q.includes('warehouse') || q.includes('karachi') || q.includes('lahore')) {
      return {
        tool: 'find_warehouse_stock',
        answer: `Active warehouses: ${dash.charts.byWarehouse.map((w) => `${w.name} (${w.onHand.toLocaleString()} units, PKR ${w.value.toLocaleString()})`).join(' · ')}.`,
        data: dash.charts.byWarehouse,
      };
    }
    if (q.includes('anomal') || q.includes('unusual') || q.includes('discrepanc')) {
      const recon = await this.reconcileLedger(user);
      return {
        tool: 'identify_inventory_anomalies',
        answer: `Ledger check: ${recon.isConsistent ? '100% consistent' : `${recon.discrepancyCount} discrepancies`}. Detected ${intel.anomalies.length} statistical movement anomalies.`,
        data: { reconciliation: recon, anomalies: intel.anomalies },
      };
    }
    if (q.includes('value') || q.includes('cost') || q.includes('worth')) {
      return {
        tool: 'get_inventory_summary',
        answer: `Total inventory cost is PKR ${dash.kpis.totalCostValue.toLocaleString()} with estimated retail value of PKR ${dash.kpis.totalRetailValue.toLocaleString()} (potential gross profit: PKR ${dash.kpis.potentialGrossProfit.toLocaleString()}).`,
        data: dash.kpis,
      };
    }
    const allocSample = scoreWarehouseAllocation({
      stockCoverageRatio: 1,
      deliveryDays: 2,
      shippingCost: 250,
      workloadRatio: 0.3,
      priorityRank: 1,
    });
    return {
      tool: 'get_inventory_summary',
      answer: `Live catalog holds ${dash.kpis.totalProducts} products, ${dash.kpis.totalSkus} SKUs, and ${dash.kpis.totalOnHand.toLocaleString()} on-hand units (${dash.kpis.totalAvailable.toLocaleString()} available) across ${dash.kpis.activeWarehouses} active warehouse(s).`,
      data: { kpis: dash.kpis, sampleAllocationScore: allocSample },
    };
  }

  // ============================================================================
  // PHASE 4.17: BARCODE LOOKUP, QR GENERATION & 2D WAREHOUSE LAYOUT PERSISTENCE
  // ============================================================================
  async lookupBarcode(user: AuthenticatedUser, rawCode: string) {
    const code = rawCode.trim();
    if (!code) throw new BadRequestException('Barcode or SKU is required');

    const variant = await this.prisma.productVariant.findFirst({
      where: {
        organizationId: user.organizationId,
        OR: [{ sku: code }, { barcode: code }],
      },
      include: {
        product: {
          select: {
            id: true,
            name: true,
            productCode: true,
            sellingPrice: true,
            costPrice: true,
            media: {
              take: 1,
              orderBy: { position: 'asc' },
              include: { asset: { select: { derivatives: true } } },
            },
          },
        },
        inventoryBalances: {
          include: { warehouse: { select: { id: true, name: true, code: true } } },
        },
      },
    });

    if (variant) {
      const derivs = (variant.product.media[0]?.asset?.derivatives ?? null) as Record<string, string> | null;
      const balances = variant.inventoryBalances.map((b) => ({
        warehouseId: b.warehouseId,
        warehouseName: b.warehouse.name,
        warehouseCode: b.warehouse.code,
        onHand: b.onHand,
        reserved: b.reserved,
        damaged: b.damaged,
        quarantined: b.quarantined,
        inTransit: b.inTransit,
        available: Math.max(0, b.onHand - b.reserved - b.damaged - b.quarantined - b.blocked),
      }));
      return {
        kind: 'VARIANT' as const,
        code,
        variant: {
          id: variant.id,
          sku: variant.sku,
          barcode: variant.barcode,
          title: variant.title,
          productId: variant.product.id,
          productName: variant.product.name,
          productCode: variant.product.productCode,
          thumbnailUrl: derivs?.thumbnail ?? derivs?.small ?? derivs?.medium ?? null,
          sellingPrice: Number(variant.sellingPrice ?? variant.product.sellingPrice ?? 0),
          costPrice: Number(variant.costPrice ?? variant.product.costPrice ?? 0),
          isActive: variant.isActive,
        },
        balances,
        totalOnHand: balances.reduce((s, b) => s + b.onHand, 0),
        totalAvailable: balances.reduce((s, b) => s + b.available, 0),
      };
    }

    const location = await this.prisma.warehouseLocation.findFirst({
      where: { organizationId: user.organizationId, code },
      include: { warehouse: { select: { id: true, name: true, code: true } } },
    });

    if (location) {
      return {
        kind: 'LOCATION' as const,
        code,
        location: {
          id: location.id,
          code: location.code,
          locationType: location.locationType,
          zone: location.zone,
          aisle: location.aisle,
          rack: location.rack,
          shelf: location.shelf,
          bin: location.bin,
          capacityUnits: location.capacityUnits,
          occupiedUnits: location.occupiedUnits,
          isBlocked: location.isBlocked,
          warehouse: location.warehouse,
        },
      };
    }

    return { kind: 'NOT_FOUND' as const, code };
  }

  async saveWarehouseLayout(
    user: AuthenticatedUser,
    warehouseId: string,
    nodes: Array<{
      id: string;
      layoutX: number;
      layoutY: number;
      layoutW?: number;
      layoutH?: number;
      locationType?: string;
      isBlocked?: boolean;
    }>,
  ) {
    const wh = await this.prisma.warehouse.findFirst({
      where: { id: warehouseId, organizationId: user.organizationId },
    });
    if (!wh) throw new NotFoundException('Warehouse not found');

    let updated = 0;
    await this.prisma.$transaction(async (tx) => {
      for (const n of nodes) {
        const res = await tx.warehouseLocation.updateMany({
          where: { id: n.id, organizationId: user.organizationId, warehouseId },
          data: {
            layoutX: Math.round(n.layoutX),
            layoutY: Math.round(n.layoutY),
            ...(n.layoutW !== undefined ? { layoutW: Math.max(60, Math.round(n.layoutW)) } : {}),
            ...(n.layoutH !== undefined ? { layoutH: Math.max(40, Math.round(n.layoutH)) } : {}),
            ...(n.locationType ? { locationType: n.locationType } : {}),
            ...(n.isBlocked !== undefined ? { isBlocked: n.isBlocked } : {}),
          },
        });
        updated += res.count;
      }
    });

    await this.notify(user.organizationId, 'warehouse.capacity.changed', {
      warehouseId,
      layoutUpdated: updated,
    });
    return { warehouseId, updated };
  }
}
