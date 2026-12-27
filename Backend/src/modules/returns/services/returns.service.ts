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
import { normalizePakistanPhone } from '../../orders/algorithms/order-algorithms';
import type { AuthenticatedUser } from '../../auth/decorators/auth.decorators';
import { DashboardCacheService } from '../../dashboard/services/dashboard-cache.service';
import { DashboardGateway } from '../../dashboard/gateways/dashboard.gateway';
import {
  EXCHANGE_TRANSITIONS,
  REFUND_TRANSITIONS,
  RETURN_TRANSITIONS,
  calculateExchangeDifference,
  calculateRefundableAmount,
  calculateReturnRiskScore,
  calculateReturnableQuantity,
  canTransition,
  scoreInspectionChecklist,
  validateReturnWindow,
  wilsonConfidenceInterval,
} from '../algorithms/return-algorithms';

@Injectable()
export class ReturnsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: DashboardCacheService,
    private readonly gateway: DashboardGateway,
  ) {}

  private async emit(orgId: string, event: string, payload: Record<string, unknown> = {}) {
    await this.cache.invalidateOrganization(orgId);
    this.gateway.emitToOrganization(orgId, 'dashboard.updated', { event, ...payload });
  }

  private async nextRef(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    orgId: string,
    prefix: 'RMA' | 'EXC' | 'REF',
  ) {
    const year = new Date().getUTCFullYear();
    const seq = await tx.returnSequence.upsert({
      where: { organizationId_prefix_year: { organizationId: orgId, prefix, year } },
      update: { lastValue: { increment: 1 } },
      create: { organizationId: orgId, prefix, year, lastValue: 1 },
    });
    return `FRM-${prefix}-${year}-${String(seq.lastValue).padStart(6, '0')}`;
  }

  private async getDefaultPolicy(orgId: string) {
    const existing = await this.prisma.returnPolicy.findFirst({
      where: { organizationId: orgId, isActive: true },
      orderBy: [{ isDefault: 'desc' }, { version: 'desc' }],
    });
    if (existing) return existing;
    return {
      id: null,
      name: 'Default FORME 14-Day Policy',
      version: 1,
      returnWindowDays: 14,
      exchangeWindowDays: 14,
      allowRefund: true,
      allowSizeExchange: true,
      allowColorExchange: true,
      allowProductExchange: true,
      allowStoreCredit: true,
      freeFirstExchange: true,
      requireOriginalTags: true,
      requireEvidence: false,
      restockingFeePct: new Decimal(0),
      returnShippingFee: new Decimal(150),
      exchangeShippingFee: new Decimal(250),
      maxExchangesPerOrder: 2,
    };
  }

  // ============================================================================
  // DASHBOARD & CLOTHING INTELLIGENCE (PHASE 7.3 & 7.18)
  // ============================================================================
  async getDashboard(user: AuthenticatedUser) {
    const orgId = user.organizationId;
    const [returns, exchanges, refunds, credits, deliveredOrderItems] = await Promise.all([
      this.prisma.returnRequest.findMany({
        where: { organizationId: orgId },
        include: { items: true },
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
      this.prisma.exchangeRequest.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
      this.prisma.refundRequest.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
      this.prisma.storeCreditAccount.findMany({ where: { organizationId: orgId } }),
      this.prisma.orderItem.aggregate({
        where: { order: { organizationId: orgId, shipmentStatus: 'DELIVERED' } },
        _sum: { dispatchedQty: true },
      }),
    ]);

    let pendingApproval = 0;
    let awaitingPickup = 0;
    let inTransit = 0;
    let received = 0;
    let pendingInspection = 0;
    let disputed = 0;
    let totalReturnedUnits = 0;
    let restoredCostValue = new Decimal(0);
    let returnShippingExpenses = new Decimal(0);
    let damagedUnits = 0;

    const byReason = new Map<string, number>();
    const byStatus = new Map<string, number>();

    for (const r of returns) {
      if (['SUBMITTED', 'UNDER_REVIEW'].includes(r.status)) pendingApproval++;
      if (r.status === 'AWAITING_PICKUP') awaitingPickup++;
      if (r.status === 'IN_TRANSIT') inTransit++;
      if (['RECEIVED', 'PARTIALLY_RECEIVED'].includes(r.status)) received++;
      if (r.inspectionStatus === 'PENDING' && ['RECEIVED', 'INSPECTION_PENDING'].includes(r.status))
        pendingInspection++;
      if (r.isDisputed || r.status === 'DISPUTED') disputed++;
      restoredCostValue = restoredCostValue.plus(r.restoredCostValue);
      returnShippingExpenses = returnShippingExpenses.plus(r.returnShippingFee);
      byStatus.set(r.status, (byStatus.get(r.status) ?? 0) + 1);

      for (const item of r.items) {
        totalReturnedUnits += item.requestedQty;
        damagedUnits += item.damagedQty;
        byReason.set(item.reason, (byReason.get(item.reason) ?? 0) + item.requestedQty);
      }
    }

    const sizeTransitions = new Map<string, number>();
    for (const e of exchanges) {
      if (e.originalSize && e.replacementSize && e.originalSize !== e.replacementSize) {
        const key = `${e.originalSize} → ${e.replacementSize}`;
        sizeTransitions.set(key, (sizeTransitions.get(key) ?? 0) + e.quantity);
      }
    }

    const pendingRefundAmount = refunds
      .filter((f) =>
        [
          'REQUESTED',
          'CALCULATED',
          'UNDER_REVIEW',
          'APPROVED',
          'PROCESSING',
          'PROVIDER_PENDING',
          'UNKNOWN',
        ].includes(f.status),
      )
      .reduce(
        (s, f) => s.plus(f.approvedAmount.gt(0) ? f.approvedAmount : f.requestedAmount),
        new Decimal(0),
      );
    const processedRefundAmount = refunds
      .filter((f) => ['SUCCEEDED', 'RECONCILED'].includes(f.status))
      .reduce((s, f) => s.plus(f.processedAmount), new Decimal(0));
    const storeCreditLiability = credits.reduce((s, c) => s.plus(c.balance), new Decimal(0));

    const deliveredUnits = deliveredOrderItems._sum.dispatchedQty ?? 0;
    const returnRateCI = wilsonConfidenceInterval(totalReturnedUnits, deliveredUnits);

    return {
      kpis: {
        totalReturns: returns.length,
        pendingApproval,
        awaitingPickup,
        inTransit,
        received,
        pendingInspection,
        disputed,
        totalExchanges: exchanges.length,
        completedExchanges: exchanges.filter((e) => e.status === 'COMPLETED').length,
        totalRefunds: refunds.length,
        pendingRefundAmount: pendingRefundAmount.toDecimalPlaces(2).toNumber(),
        processedRefundAmount: processedRefundAmount.toDecimalPlaces(2).toNumber(),
        storeCreditLiability: storeCreditLiability.toDecimalPlaces(2).toNumber(),
        restoredCostValue: restoredCostValue.toDecimalPlaces(2).toNumber(),
        returnShippingExpenses: returnShippingExpenses.toDecimalPlaces(2).toNumber(),
        damagedUnits,
        deliveredUnits,
        returnedUnits: totalReturnedUnits,
        returnRatePct: returnRateCI.rate,
        returnRateConfidence: returnRateCI,
      },
      charts: {
        byReason: Array.from(byReason.entries()).map(([reason, count]) => ({ reason, count })),
        byStatus: Array.from(byStatus.entries()).map(([status, count]) => ({ status, count })),
        sizeTransitionMatrix: Array.from(sizeTransitions.entries())
          .map(([transition, count]) => ({ transition, count }))
          .sort((a, b) => b.count - a.count),
      },
      recentReturns: returns.slice(0, 8).map((r) => ({
        ...r,
        merchandiseCredit: Number(r.merchandiseCredit),
        netRefundAmount: Number(r.netRefundAmount),
      })),
    };
  }

  // ============================================================================
  // POLICY ENGINE & SIMULATOR (PHASE 7.4)
  // ============================================================================
  listPolicies(user: AuthenticatedUser) {
    return this.prisma.returnPolicy.findMany({
      where: { organizationId: user.organizationId },
      orderBy: [{ isDefault: 'desc' }, { version: 'desc' }],
    });
  }

  createPolicy(
    user: AuthenticatedUser,
    body: {
      name: string;
      returnWindowDays?: number;
      exchangeWindowDays?: number;
      restockingFeePct?: number;
      returnShippingFee?: number;
      exchangeShippingFee?: number;
      freeFirstExchange?: boolean;
      requireOriginalTags?: boolean;
      requireEvidence?: boolean;
      isDefault?: boolean;
    },
  ) {
    if (!body.name?.trim()) throw new BadRequestException('Policy name is required');
    return this.prisma.returnPolicy.create({
      data: {
        organizationId: user.organizationId,
        name: body.name.trim(),
        version: 1,
        isDefault: Boolean(body.isDefault),
        returnWindowDays: body.returnWindowDays ?? 14,
        exchangeWindowDays: body.exchangeWindowDays ?? 14,
        restockingFeePct: body.restockingFeePct ?? 0,
        returnShippingFee: body.returnShippingFee ?? 150,
        exchangeShippingFee: body.exchangeShippingFee ?? 250,
        freeFirstExchange: body.freeFirstExchange ?? true,
        requireOriginalTags: body.requireOriginalTags ?? true,
        requireEvidence: body.requireEvidence ?? false,
      },
    });
  }

  async simulateEligibility(user: AuthenticatedUser, orderIdOrNumber: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        organizationId: user.organizationId,
        OR: [{ id: orderIdOrNumber }, { orderNumber: orderIdOrNumber }],
      },
      include: { items: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    const policy = await this.getDefaultPolicy(user.organizationId);
    const windowCheck = validateReturnWindow({
      deliveredAt: order.deliveredAt,
      windowDays: policy.returnWindowDays,
    });

    const items = order.items.map((item) => {
      const returnableQty = calculateReturnableQuantity({
        deliveredQty: item.dispatchedQty,
        previouslyReturnedQty: item.returnedQty,
      });
      const est = calculateRefundableAmount({
        originalUnitPrice: item.unitPrice,
        quantity: Math.max(0, returnableQty),
        returnShippingFee: policy.returnShippingFee,
        restockingFeePct: policy.restockingFeePct,
      });
      return {
        orderItemId: item.id,
        productTitle: item.productTitle,
        variantTitle: item.variantTitle,
        sku: item.sku,
        deliveredQty: item.dispatchedQty,
        returnedQty: item.returnedQty,
        returnableQty,
        eligible: windowCheck.eligible && returnableQty > 0,
        estimatedRefundPerUnit: Number(est.netPaidPerUnit),
      };
    });

    return {
      orderNumber: order.orderNumber,
      policyName: policy.name,
      policyVersion: policy.version,
      window: windowCheck,
      items,
    };
  }

  // ============================================================================
  // RETURN REQUESTS (PHASE 7.5 & 7.6)
  // ============================================================================
  async listReturns(
    user: AuthenticatedUser,
    query: {
      search?: string;
      status?: string;
      resolutionType?: string;
      page?: number;
      limit?: number;
    },
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const where = {
      organizationId: user.organizationId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.resolutionType ? { resolutionType: query.resolutionType } : {}),
      ...(query.search
        ? {
            OR: [
              { rmaNumber: { contains: query.search } },
              { orderNumber: { contains: query.search } },
              { customerName: { contains: query.search } },
              { customerPhone: { contains: query.search } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.returnRequest.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: { items: true, exchanges: true, refunds: true },
      }),
      this.prisma.returnRequest.count({ where }),
    ]);
    return {
      items: items.map((r) => ({
        ...r,
        merchandiseCredit: Number(r.merchandiseCredit),
        returnShippingFee: Number(r.returnShippingFee),
        restockingFee: Number(r.restockingFee),
        netRefundAmount: Number(r.netRefundAmount),
        restoredCostValue: Number(r.restoredCostValue),
      })),
      meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  async getReturn(user: AuthenticatedUser, id: string) {
    const r = await this.prisma.returnRequest.findFirst({
      where: { id, organizationId: user.organizationId },
      include: {
        items: true,
        statusHistory: { orderBy: { createdAt: 'desc' } },
        evidence: true,
        exchanges: true,
        refunds: true,
      },
    });
    if (!r) throw new NotFoundException('Return request not found');
    return {
      ...r,
      merchandiseCredit: Number(r.merchandiseCredit),
      returnShippingFee: Number(r.returnShippingFee),
      restockingFee: Number(r.restockingFee),
      netRefundAmount: Number(r.netRefundAmount),
      restoredCostValue: Number(r.restoredCostValue),
    };
  }

  async createReturn(
    user: AuthenticatedUser,
    body: {
      orderId: string;
      resolutionType?: string;
      returnMethod?: string;
      customerNotes?: string;
      idempotencyKey?: string;
      items: Array<{ orderItemId: string; quantity: number; reason: string }>;
    },
  ) {
    if (!body.items?.length) throw new BadRequestException('Select at least one item to return');

    if (body.idempotencyKey) {
      const ex = await this.prisma.returnRequest.findUnique({
        where: {
          organizationId_idempotencyKey: {
            organizationId: user.organizationId,
            idempotencyKey: body.idempotencyKey,
          },
        },
        include: { items: true },
      });
      if (ex) return ex;
    }

    const order = await this.prisma.order.findFirst({
      where: { id: body.orderId, organizationId: user.organizationId },
      include: { items: true },
    });
    if (!order) throw new NotFoundException('Order not found');
    const policy = await this.getDefaultPolicy(user.organizationId);

    const priorCount = await this.prisma.returnRequest.count({
      where: { organizationId: user.organizationId, customerPhone: order.customerPhone },
    });

    const itemMap = new Map(order.items.map((i) => [i.id, i]));
    let merchandiseCredit = new Decimal(0);
    const lines = body.items.map((req) => {
      const oi = itemMap.get(req.orderItemId);
      if (!oi) throw new NotFoundException(`Order item ${req.orderItemId} not found`);
      if (req.quantity <= 0) throw new BadRequestException('Return quantity must be positive');
      const returnable = calculateReturnableQuantity({
        deliveredQty: oi.dispatchedQty || oi.quantity,
        previouslyReturnedQty: oi.returnedQty,
      });
      if (req.quantity > returnable) {
        throw new ConflictException(
          `Requested quantity ${req.quantity} exceeds returnable quantity ${returnable} for ${oi.sku}`,
        );
      }
      const lineNet = new Decimal(oi.unitPrice).times(req.quantity).toDecimalPlaces(2);
      merchandiseCredit = merchandiseCredit.plus(lineNet);
      return {
        orderItemId: oi.id,
        productId: oi.productId,
        variantId: oi.variantId,
        warehouseId: oi.warehouseId,
        productTitle: oi.productTitle,
        variantTitle: oi.variantTitle,
        sku: oi.sku,
        thumbnailUrl: oi.thumbnailUrl,
        requestedQty: req.quantity,
        unitCost: oi.unitCost,
        listPrice: oi.listPrice,
        unitPrice: oi.unitPrice,
        allocatedDiscount: oi.discountAmount,
        netPaidAmount: lineNet,
        refundableAmount: lineNet,
        reason: req.reason || 'SIZE_FIT',
      };
    });

    const fee = body.resolutionType?.includes('EXCHANGE')
      ? new Decimal(0)
      : new Decimal(policy.returnShippingFee);
    const netRefund = Decimal.max(0, merchandiseCredit.minus(fee)).toDecimalPlaces(2);
    const risk = calculateReturnRiskScore({
      requestedQty: lines.reduce((s, l) => s + l.requestedQty, 0),
      deliveredQty: order.items.reduce((s, i) => s + (i.dispatchedQty || i.quantity), 0),
      priorReturnsCount: priorCount,
      isMissingOrWrongItem: lines.some((l) => ['MISSING_ITEM', 'WRONG_ITEM'].includes(l.reason)),
      hasEvidence: false,
      orderValue: Number(order.grandTotal),
    });

    let created;
    try {
      created = await this.prisma.$transaction(async (tx) => {
        const rmaNumber = await this.nextRef(tx, user.organizationId, 'RMA');
        const trackingToken = crypto.randomBytes(20).toString('hex');
        return tx.returnRequest.create({
          data: {
            organizationId: user.organizationId,
            rmaNumber,
            trackingToken,
            orderId: order.id,
            orderNumber: order.orderNumber,
            policyId: policy.id,
            policyVersion: policy.version,
            resolutionType: body.resolutionType ?? 'REFUND',
            returnMethod: body.returnMethod ?? 'COURIER_PICKUP',
            status: risk.level === 'REVIEW' ? 'UNDER_REVIEW' : 'SUBMITTED',
            customerName: order.customerName,
            customerPhone: order.customerPhone,
            customerEmail: order.customerEmail,
            reasonSummary: lines.map((l) => l.reason).join(', '),
            customerNotes: body.customerNotes ?? null,
            merchandiseCredit,
            returnShippingFee: fee,
            netRefundAmount: netRefund,
            riskScore: risk.score,
            riskLevel: risk.level,
            riskSignals: risk.signals,
            idempotencyKey: body.idempotencyKey ?? null,
            items: { create: lines },
            statusHistory: {
              create: {
                field: 'RETURN',
                previousStatus: null,
                newStatus: risk.level === 'REVIEW' ? 'UNDER_REVIEW' : 'SUBMITTED',
                reason: 'Return request created',
                actorId: user.id,
              },
            },
          },
          include: { items: true },
        });
      });
    } catch (err) {
      if ((err as { code?: string })?.code === 'P2002' && body.idempotencyKey) {
        return this.prisma.returnRequest.findUniqueOrThrow({
          where: {
            organizationId_idempotencyKey: {
              organizationId: user.organizationId,
              idempotencyKey: body.idempotencyKey,
            },
          },
          include: { items: true },
        });
      }
      throw err;
    }

    await this.emit(user.organizationId, 'return.created', {
      returnId: created.id,
      rmaNumber: created.rmaNumber,
    });
    return created;
  }

  async approveReturn(user: AuthenticatedUser, id: string, note = 'Approved by admin') {
    const r = await this.prisma.returnRequest.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!r) throw new NotFoundException('Return request not found');
    if (!canTransition(RETURN_TRANSITIONS, r.status, 'APPROVED')) {
      throw new ConflictException(`Cannot approve return in status ${r.status}`);
    }
    const updated = await this.prisma.returnRequest.update({
      where: { id },
      data: { status: 'APPROVED', approvedAt: new Date() },
    });
    await this.prisma.returnStatusHistory.create({
      data: {
        returnRequestId: id,
        field: 'RETURN',
        previousStatus: r.status,
        newStatus: 'APPROVED',
        reason: note,
        actorId: user.id,
      },
    });
    await this.emit(user.organizationId, 'return.approved', { returnId: id });
    return updated;
  }

  async rejectReturn(user: AuthenticatedUser, id: string, reason: string) {
    if (!reason?.trim()) throw new BadRequestException('Rejection reason is required');
    const r = await this.prisma.returnRequest.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!r) throw new NotFoundException('Return request not found');
    if (!canTransition(RETURN_TRANSITIONS, r.status, 'REJECTED')) {
      throw new ConflictException(`Cannot reject return in status ${r.status}`);
    }
    const updated = await this.prisma.returnRequest.update({
      where: { id },
      data: { status: 'REJECTED', internalNotes: reason.trim() },
    });
    await this.prisma.returnStatusHistory.create({
      data: {
        returnRequestId: id,
        field: 'RETURN',
        previousStatus: r.status,
        newStatus: 'REJECTED',
        reason: reason.trim(),
        actorId: user.id,
      },
    });
    await this.emit(user.organizationId, 'return.rejected', { returnId: id });
    return updated;
  }

  // ============================================================================
  // WAREHOUSE RECEIVING & INSPECTION (PHASE 7.11, 7.12, 7.13)
  // ============================================================================
  async receiveIntoQuarantine(user: AuthenticatedUser, id: string, warehouseId?: string) {
    const res = await this.prisma.$transaction(async (tx) => {
      const r = await tx.returnRequest.findFirst({
        where: { id, organizationId: user.organizationId },
        include: { items: true },
      });
      if (!r) throw new NotFoundException('Return not found');
      const claim = await tx.$executeRaw`
        UPDATE ret_requests
        SET status = 'RECEIVED', reverseShipmentStatus = 'PHYSICALLY_RECEIVED', receivedAt = NOW(), version = version + 1
        WHERE id = ${id}
          AND organizationId = ${user.organizationId}
          AND status NOT IN ('RECEIVED', 'INSPECTED', 'RESOLVED', 'CLOSED')
      `;
      if (Number(claim) === 0) {
        return r; // Idempotent guard — never double-receive into quarantine!
      }

      const defaultWh = warehouseId
        ? await tx.warehouse.findFirst({
            where: { id: warehouseId, organizationId: user.organizationId },
          })
        : await tx.warehouse.findFirst({
            where: { organizationId: user.organizationId, isActive: true },
            orderBy: { isDefault: 'desc' },
          });
      if (!defaultWh) throw new BadRequestException('No active warehouse found');

      for (const item of r.items) {
        const qty = item.requestedQty;
        const targetWhId = item.warehouseId || defaultWh.id;
        const bal = await tx.inventoryBalance.findUnique({
          where: {
            organizationId_variantId_warehouseId: {
              organizationId: user.organizationId,
              variantId: item.variantId,
              warehouseId: targetWhId,
            },
          },
        });
        const prev = bal?.onHand ?? 0;

        await tx.$executeRaw`
          UPDATE inv_balances
          SET onHand = onHand + ${qty}, quarantined = quarantined + ${qty}, version = version + 1, updatedAt = NOW()
          WHERE organizationId = ${user.organizationId}
            AND variantId = ${item.variantId}
            AND warehouseId = ${targetWhId}
        `;
        await tx.inventoryMovement.create({
          data: {
            organizationId: user.organizationId,
            variantId: item.variantId,
            warehouseId: targetWhId,
            type: 'CUSTOMER_RETURN',
            quantityDelta: qty,
            onHandDelta: qty,
            previousOnHand: prev,
            newOnHand: prev + qty,
            unitCost: item.unitCost,
            referenceType: 'RETURN',
            referenceId: r.rmaNumber,
            reason: `Return ${r.rmaNumber} received into quarantine`,
            idempotencyKey: `RET-RCV:${r.id}:${item.id}`,
            actorId: user.id,
          },
        });
        await tx.returnItem.update({
          where: { id: item.id },
          data: { receivedQty: qty, warehouseId: targetWhId },
        });
      }

      await tx.returnStatusHistory.create({
        data: {
          returnRequestId: id,
          field: 'RETURN',
          previousStatus: r.status,
          newStatus: 'RECEIVED',
          reason: 'Physically received into quarantine',
          actorId: user.id,
        },
      });
      return tx.returnRequest.update({
        where: { id },
        data: {
          status: 'RECEIVED',
          reverseShipmentStatus: 'PHYSICALLY_RECEIVED',
          warehouseId: defaultWh.id,
          receivedAt: new Date(),
        },
        include: { items: true },
      });
    });

    await this.emit(user.organizationId, 'return.received', { returnId: id });
    return res;
  }

  async inspectAndDispose(
    user: AuthenticatedUser,
    returnId: string,
    body: {
      items: Array<{
        returnItemId: string;
        restockQty: number;
        damagedQty: number;
        repairQty?: number;
        checks?: {
          correctProduct: boolean;
          correctColorSize: boolean;
          originalTags: boolean;
          fabricIntact: boolean;
          noStainsOrOdor: boolean;
          noVisibleWear: boolean;
        };
        notes?: string;
      }>;
    },
  ) {
    const res = await this.prisma.$transaction(async (tx) => {
      const r = await tx.returnRequest.findFirst({
        where: { id: returnId, organizationId: user.organizationId },
        include: { items: true },
      });
      if (!r) throw new NotFoundException('Return not found');

      let totalRestoredCost = new Decimal(0);
      for (const req of body.items) {
        const item = r.items.find((i) => i.id === req.returnItemId);
        if (!item || !item.warehouseId) continue;
        const sumOut = req.restockQty + req.damagedQty + (req.repairQty ?? 0);
        if (sumOut > item.receivedQty) {
          throw new ConflictException(
            `Inspection outcome (${sumOut}) exceeds received quantity (${item.receivedQty}) for ${item.sku}`,
          );
        }

        const score = req.checks
          ? scoreInspectionChecklist(req.checks)
          : {
              score: req.damagedQty > 0 ? 50 : 100,
              grade: req.damagedQty > 0 ? 'D' : 'A',
              recommendedDisposition: req.damagedQty > 0 ? 'DAMAGED' : 'RESTOCK',
            };

        await tx.$executeRaw`
          UPDATE inv_balances
          SET quarantined = GREATEST(0, quarantined - ${sumOut}),
              damaged = damaged + ${req.damagedQty},
              version = version + 1,
              updatedAt = NOW()
          WHERE organizationId = ${user.organizationId}
            AND variantId = ${item.variantId}
            AND warehouseId = ${item.warehouseId}
        `;

        // Restore FIFO cost layer at ORIGINAL unitCost for restocked units
        if (req.restockQty > 0) {
          await tx.inventoryCostLayer.create({
            data: {
              organizationId: user.organizationId,
              variantId: item.variantId,
              warehouseId: item.warehouseId,
              sourceType: 'RETURN_RESTOCK',
              receivedQty: req.restockQty,
              remainingQty: req.restockQty,
              unitCost: item.unitCost,
              sourceRef: r.rmaNumber,
            },
          });
          totalRestoredCost = totalRestoredCost.plus(
            new Decimal(item.unitCost).times(req.restockQty),
          );
        }

        await tx.returnItem.update({
          where: { id: item.id },
          data: {
            restockedQty: req.restockQty,
            damagedQty: req.damagedQty,
            repairQty: req.repairQty ?? 0,
            conditionGrade: score.grade,
            inspectionScore: score.score,
            disposition: score.recommendedDisposition,
            inspectionNotes: req.notes ?? null,
          },
        });
      }

      await tx.returnStatusHistory.create({
        data: {
          returnRequestId: returnId,
          field: 'INSPECTION',
          previousStatus: r.inspectionStatus,
          newStatus: 'INSPECTED',
          reason: `Inspection complete; restored cost PKR ${totalRestoredCost.toFixed(2)}`,
          actorId: user.id,
        },
      });
      return tx.returnRequest.update({
        where: { id: returnId },
        data: {
          status: 'INSPECTED',
          inspectionStatus: 'INSPECTED',
          restoredCostValue: { increment: totalRestoredCost },
          inspectedAt: new Date(),
        },
        include: { items: true },
      });
    });

    await this.emit(user.organizationId, 'return.inspected', { returnId });
    return res;
  }

  // ============================================================================
  // EXCHANGES (PHASE 7.7, 7.8, 7.9)
  // ============================================================================
  listExchanges(user: AuthenticatedUser) {
    return this.prisma.exchangeRequest.findMany({
      where: { organizationId: user.organizationId },
      include: {
        returnRequest: {
          select: { rmaNumber: true, orderNumber: true, customerName: true, customerPhone: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createExchange(
    user: AuthenticatedUser,
    body: {
      returnRequestId: string;
      originalOrderItemId: string;
      replacementVariantId: string;
      exchangeType?: 'SIZE' | 'COLOR' | 'PRODUCT' | 'DEFECTIVE';
      quantity?: number;
      exchangeShippingFee?: number;
      waiveShipping?: boolean;
      idempotencyKey?: string;
    },
  ) {
    if (body.idempotencyKey) {
      const ex = await this.prisma.exchangeRequest.findUnique({
        where: {
          organizationId_idempotencyKey: {
            organizationId: user.organizationId,
            idempotencyKey: body.idempotencyKey,
          },
        },
      });
      if (ex) return ex;
    }

    const ret = await this.prisma.returnRequest.findFirst({
      where: { id: body.returnRequestId, organizationId: user.organizationId },
      include: { items: true },
    });
    if (!ret) throw new NotFoundException('Return request not found');
    const origItem = ret.items.find(
      (i) => i.orderItemId === body.originalOrderItemId || i.id === body.originalOrderItemId,
    );
    if (!origItem) throw new NotFoundException('Original return item not found');

    const replacement = await this.prisma.productVariant.findFirst({
      where: { id: body.replacementVariantId, organizationId: user.organizationId },
      include: { product: { select: { id: true, name: true, sellingPrice: true } } },
    });
    if (!replacement) throw new NotFoundException('Replacement variant not found');

    const wh = await this.prisma.warehouse.findFirst({
      where: { organizationId: user.organizationId, isActive: true },
      orderBy: { isDefault: 'desc' },
    });
    if (!wh) throw new BadRequestException('No active warehouse');

    const qty = Math.max(1, body.quantity ?? origItem.requestedQty);
    const diff = calculateExchangeDifference({
      originalPaidCredit: new Decimal(origItem.unitPrice).times(qty),
      replacementPrice: new Decimal(
        replacement.sellingPrice ?? replacement.product.sellingPrice,
      ).times(qty),
      exchangeShippingFee: body.exchangeShippingFee ?? 250,
      waiveShipping: body.waiveShipping,
    });

    const created = await this.prisma.$transaction(async (tx) => {
      const exchangeNumber = await this.nextRef(tx, user.organizationId, 'EXC');
      const aff = await tx.$executeRaw`
        UPDATE inv_balances
        SET reserved = reserved + ${qty}, version = version + 1, updatedAt = NOW()
        WHERE organizationId = ${user.organizationId}
          AND variantId = ${replacement.id}
          AND warehouseId = ${wh.id}
          AND (onHand - reserved - damaged - quarantined - blocked) >= ${qty}
      `;
      if (Number(aff) === 0) {
        throw new ConflictException(`Insufficient replacement stock for ${replacement.sku}`);
      }

      const res = await tx.inventoryReservation.create({
        data: {
          organizationId: user.organizationId,
          variantId: replacement.id,
          warehouseId: wh.id,
          quantity: qty,
          status: 'ACTIVE',
          referenceId: exchangeNumber,
          idempotencyKey: `EXC-RES:${exchangeNumber}`,
          expiresAt: new Date(Date.now() + 7 * 86_400_000),
        },
      });

      return tx.exchangeRequest.create({
        data: {
          organizationId: user.organizationId,
          exchangeNumber,
          returnRequestId: ret.id,
          exchangeType: body.exchangeType ?? 'SIZE',
          status: diff.priceDifference.gt(0) ? 'PAYMENT_PENDING' : 'STOCK_RESERVED',
          originalOrderId: ret.orderId,
          originalOrderItemId: origItem.orderItemId,
          originalVariantId: origItem.variantId,
          originalSku: origItem.sku,
          originalSize: origItem.size,
          originalColor: origItem.color,
          replacementVariantId: replacement.id,
          replacementProductId: replacement.product.id,
          replacementTitle: `${replacement.product.name} (${replacement.title})`,
          replacementSku: replacement.sku,
          warehouseId: wh.id,
          quantity: qty,
          exchangeCredit: diff.exchangeCredit,
          replacementAmount: diff.replacementAmount,
          exchangeShippingFee: diff.shipping,
          priceDifference: diff.priceDifference,
          reservationId: res.id,
          reservationExpiresAt: res.expiresAt,
          idempotencyKey: body.idempotencyKey ?? null,
        },
      });
    });

    await this.emit(user.organizationId, 'exchange.stock_reserved', { exchangeId: created.id });
    return created;
  }

  // ============================================================================
  // REFUNDS & STORE CREDIT (PHASE 7.14 & 7.15)
  // ============================================================================
  listRefunds(user: AuthenticatedUser) {
    return this.prisma.refundRequest.findMany({
      where: { organizationId: user.organizationId },
      include: {
        returnRequest: { select: { rmaNumber: true, orderNumber: true, customerName: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createRefund(
    user: AuthenticatedUser,
    body: {
      orderId: string;
      returnRequestId?: string;
      method: string;
      amount: number;
      bankReference?: string;
      notes?: string;
      idempotencyKey?: string;
    },
  ) {
    if (body.amount <= 0) throw new BadRequestException('Refund amount must be positive');
    if (body.idempotencyKey) {
      const ex = await this.prisma.refundRequest.findUnique({
        where: {
          organizationId_idempotencyKey: {
            organizationId: user.organizationId,
            idempotencyKey: body.idempotencyKey,
          },
        },
      });
      if (ex) return ex;
    }

    const created = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM ord_orders WHERE id = ${body.orderId} FOR UPDATE`;
      const order = await tx.order.findFirst({
        where: { id: body.orderId, organizationId: user.organizationId },
      });
      if (!order) throw new NotFoundException('Order not found');

      const committed = await tx.refundRequest.aggregate({
        where: {
          orderId: order.id,
          status: {
            in: [
              'REQUESTED',
              'CALCULATED',
              'UNDER_REVIEW',
              'APPROVED',
              'PROCESSING',
              'PROVIDER_PENDING',
              'SUCCEEDED',
              'PARTIALLY_SUCCEEDED',
              'UNKNOWN',
              'RECONCILED',
            ],
          },
        },
        _sum: { requestedAmount: true },
      });
      const alreadyCommitted = new Decimal(committed._sum.requestedAmount ?? 0);
      const maxEligible = new Decimal(order.paidAmount).minus(alreadyCommitted);
      if (new Decimal(body.amount).gt(maxEligible)) {
        throw new ConflictException(
          `Refund PKR ${body.amount} exceeds remaining refundable paid balance PKR ${maxEligible.toFixed(2)}`,
        );
      }

      const refundNumber = await this.nextRef(tx, user.organizationId, 'REF');
      const refund = await tx.refundRequest.create({
        data: {
          organizationId: user.organizationId,
          refundNumber,
          returnRequestId: body.returnRequestId ?? null,
          orderId: order.id,
          method: body.method,
          status: 'SUCCEEDED',
          requestedAmount: body.amount,
          approvedAmount: body.amount,
          processedAmount: body.amount,
          bankReference: body.bankReference ?? null,
          notes: body.notes ?? null,
          approvedById: user.id,
          idempotencyKey: body.idempotencyKey ?? null,
          processedAt: new Date(),
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: { refundedAmount: { increment: body.amount } },
      });

      if (body.method === 'STORE_CREDIT') {
        await this.issueStoreCreditTx(tx, user.organizationId, {
          customerPhone: order.customerPhone,
          customerName: order.customerName,
          customerEmail: order.customerEmail ?? undefined,
          amount: body.amount,
          referenceType: 'REFUND',
          referenceId: refundNumber,
          reason: `Refund ${refundNumber} issued as store credit`,
          actorId: user.id,
        });
      }

      return refund;
    });

    await this.emit(user.organizationId, 'refund.succeeded', { refundId: created.id });
    return created;
  }

  private async issueStoreCreditTx(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    orgId: string,
    body: {
      customerPhone: string;
      customerName: string;
      customerEmail?: string;
      amount: number;
      referenceType?: string;
      referenceId?: string;
      reason?: string;
      idempotencyKey?: string;
      actorId?: string;
    },
  ) {
    const account = await tx.storeCreditAccount.upsert({
      where: {
        organizationId_customerPhone: { organizationId: orgId, customerPhone: body.customerPhone },
      },
      update: { balance: { increment: body.amount }, version: { increment: 1 } },
      create: {
        organizationId: orgId,
        customerPhone: body.customerPhone,
        customerName: body.customerName,
        customerEmail: body.customerEmail ?? null,
        balance: body.amount,
      },
    });
    await tx.storeCreditLedger.create({
      data: {
        accountId: account.id,
        type: 'ISSUE',
        amount: body.amount,
        balanceAfter: account.balance,
        referenceType: body.referenceType ?? 'MANUAL',
        referenceId: body.referenceId ?? null,
        reason: body.reason ?? 'Store credit issued',
        idempotencyKey: body.idempotencyKey ?? null,
        actorId: body.actorId ?? null,
      },
    });
    return account;
  }

  listStoreCredits(user: AuthenticatedUser) {
    return this.prisma.storeCreditAccount.findMany({
      where: { organizationId: user.organizationId },
      include: { ledger: { orderBy: { createdAt: 'desc' }, take: 5 } },
      orderBy: { balance: 'desc' },
    });
  }

  async issueStoreCredit(
    user: AuthenticatedUser,
    body: {
      customerPhone: string;
      customerName: string;
      amount: number;
      reason?: string;
      idempotencyKey?: string;
    },
  ) {
    if (body.amount <= 0) throw new BadRequestException('Amount must be positive');
    return this.prisma.$transaction((tx) =>
      this.issueStoreCreditTx(tx, user.organizationId, { ...body, actorId: user.id }),
    );
  }

  async redeemStoreCredit(
    user: AuthenticatedUser,
    accountId: string,
    amount: number,
    referenceId?: string,
  ) {
    if (amount <= 0) throw new BadRequestException('Amount must be positive');
    return this.prisma.$transaction(async (tx) => {
      const aff = await tx.$executeRaw`
        UPDATE ret_store_credit_accounts
        SET balance = balance - ${amount}, version = version + 1, updatedAt = NOW()
        WHERE id = ${accountId} AND organizationId = ${user.organizationId} AND balance >= ${amount}
      `;
      if (Number(aff) === 0) {
        throw new ConflictException('Insufficient store credit balance');
      }
      const updated = await tx.storeCreditAccount.findUniqueOrThrow({ where: { id: accountId } });
      await tx.storeCreditLedger.create({
        data: {
          accountId,
          type: 'REDEEM',
          amount: -amount,
          balanceAfter: updated.balance,
          referenceType: 'ORDER',
          referenceId: referenceId ?? null,
          reason: 'Store credit redeemed',
          actorId: user.id,
        },
      });
      return updated;
    });
  }

  // ============================================================================
  // PUBLIC TOKEN-SCOPED TRACKING & AI ASSISTANT
  // ============================================================================
  async trackReturnPublic(token: string) {
    if (!token || token.length < 10) throw new NotFoundException('Invalid tracking token');
    const r = await this.prisma.returnRequest.findUnique({
      where: { trackingToken: token.trim() },
      include: {
        items: {
          select: {
            productTitle: true,
            variantTitle: true,
            requestedQty: true,
            receivedQty: true,
            reason: true,
          },
        },
        statusHistory: {
          orderBy: { createdAt: 'desc' },
          select: { field: true, newStatus: true, createdAt: true },
        },
      },
    });
    if (!r) throw new NotFoundException('Return tracking record not found');
    return {
      rmaNumber: r.rmaNumber,
      orderNumber: r.orderNumber,
      status: r.status,
      inspectionStatus: r.inspectionStatus,
      refundStatus: r.refundStatus,
      resolutionType: r.resolutionType,
      netRefundAmount: Number(r.netRefundAmount),
      items: r.items,
      timeline: r.statusHistory,
      createdAt: r.createdAt,
    };
  }

  async queryReturnsAi(user: AuthenticatedUser, question: string) {
    const dash = await this.getDashboard(user);
    const q = question.toLowerCase();
    if (q.includes('size') || q.includes('exchange')) {
      const top = dash.charts.sizeTransitionMatrix[0];
      return {
        tool: 'analyze_size_exchanges',
        answer: top
          ? `Top size transition: ${top.transition} (${top.count} unit(s)). Total exchanges: ${dash.kpis.totalExchanges}.`
          : `No size exchange transitions recorded yet across ${dash.kpis.totalExchanges} exchange(s).`,
        data: dash.charts.sizeTransitionMatrix,
      };
    }
    if (q.includes('refund') || q.includes('credit')) {
      return {
        tool: 'get_pending_refunds',
        answer: `Pending refunds: PKR ${dash.kpis.pendingRefundAmount.toLocaleString()} · Processed refunds: PKR ${dash.kpis.processedRefundAmount.toLocaleString()} · Store credit liability: PKR ${dash.kpis.storeCreditLiability.toLocaleString()}.`,
        data: dash.kpis,
      };
    }
    return {
      tool: 'get_return_summary',
      answer: `Returns summary: ${dash.kpis.totalReturns} requests · ${dash.kpis.pendingApproval} pending approval · ${dash.kpis.pendingInspection} pending inspection · Recovered cost PKR ${dash.kpis.restoredCostValue.toLocaleString()} · Return rate ${dash.kpis.returnRatePct}%.`,
      data: dash.kpis,
    };
  }

  // ============================================================================
  // GUEST / CUSTOMER SELF-SERVICE RETURN PORTAL (PHASE 7.21.3 / 7.21.4)
  // ============================================================================
  async getPublicPolicy() {
    const org = await this.prisma.organization.findFirst({ where: { isActive: true } });
    if (!org) throw new NotFoundException('No active organization');
    const policy = await this.getDefaultPolicy(org.id);
    return {
      name: policy.name,
      version: policy.version,
      returnWindowDays: policy.returnWindowDays,
      exchangeWindowDays: policy.exchangeWindowDays,
      allowRefund: policy.allowRefund,
      allowSizeExchange: policy.allowSizeExchange,
      allowColorExchange: policy.allowColorExchange,
      allowProductExchange: policy.allowProductExchange,
      allowStoreCredit: policy.allowStoreCredit,
      freeFirstExchange: policy.freeFirstExchange,
      requireOriginalTags: policy.requireOriginalTags,
      returnShippingFee: Number(policy.returnShippingFee),
      exchangeShippingFee: Number(policy.exchangeShippingFee),
    };
  }

  async lookupOrderForPublicReturn(orderNumber: string, phone: string) {
    if (!orderNumber?.trim() || !phone?.trim()) {
      throw new BadRequestException('Both order number and phone number are required.');
    }
    const normalizedPhone = normalizePakistanPhone(phone);
    const order = await this.prisma.order.findFirst({
      where: {
        orderNumber: orderNumber.trim().toUpperCase(),
        customerPhone: normalizedPhone,
      },
      include: { items: true },
    });
    if (!order) {
      throw new NotFoundException('Order not found or phone number does not match.');
    }

    const policy = await this.getDefaultPolicy(order.organizationId);
    const windowCheck = validateReturnWindow({
      deliveredAt: order.deliveredAt ?? (order.shipmentStatus === 'DELIVERED' ? order.updatedAt : null),
      windowDays: policy.returnWindowDays,
    });

    const activeClaims = await this.prisma.returnItem.groupBy({
      by: ['orderItemId'],
      where: {
        orderItemId: { in: order.items.map((i) => i.id) },
        returnRequest: { status: { notIn: ['REJECTED', 'CANCELLED'] } },
      },
      _sum: { requestedQty: true },
    });
    const claimMap = new Map(activeClaims.map((c) => [c.orderItemId, c._sum.requestedQty ?? 0]));

    return {
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerName: order.customerName,
      shipmentStatus: order.shipmentStatus,
      window: windowCheck,
      returnShippingFee: Number(policy.returnShippingFee),
      exchangeShippingFee: Number(policy.exchangeShippingFee),
      items: order.items.map((item) => {
        const activeClaimQty = claimMap.get(item.id) ?? 0;
        const deliveredQty = item.dispatchedQty || item.quantity;
        const returnableQty = calculateReturnableQuantity({
          deliveredQty,
          previouslyReturnedQty: item.returnedQty,
          activeClaimQty,
        });
        return {
          orderItemId: item.id,
          productTitle: item.productTitle,
          variantTitle: item.variantTitle,
          sku: item.sku,
          thumbnailUrl: item.thumbnailUrl,
          deliveredQty,
          activeClaimQty,
          returnableQty,
          unitPrice: Number(item.unitPrice),
          eligible: returnableQty > 0,
        };
      }),
    };
  }

  async submitPublicReturn(body: {
    orderNumber: string;
    customerPhone: string;
    resolutionType?: string;
    customerNotes?: string;
    idempotencyKey?: string;
    items: Array<{ orderItemId: string; quantity: number; reason: string }>;
  }) {
    const normalizedPhone = normalizePakistanPhone(body.customerPhone);
    const order = await this.prisma.order.findFirst({
      where: { orderNumber: body.orderNumber.trim().toUpperCase(), customerPhone: normalizedPhone },
    });
    if (!order) {
      throw new NotFoundException('Order not found or phone number does not match.');
    }
    const pseudoUser = { id: 'customer-portal', organizationId: order.organizationId } as AuthenticatedUser;
    return this.createReturn(pseudoUser, {
      orderId: order.id,
      resolutionType: body.resolutionType ?? 'REFUND',
      returnMethod: 'COURIER_PICKUP',
      customerNotes: body.customerNotes,
      idempotencyKey: body.idempotencyKey,
      items: body.items,
    });
  }

  // ============================================================================
  // CREDIT NOTE PDF (PHASE 7.21.15)
  // ============================================================================
  async generateCreditNotePdf(user: AuthenticatedUser, id: string): Promise<Buffer> {
    const ret = await this.getReturn(user, id);
    return new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 40 });
      const chunks: Buffer[] = [];
      doc.on('data', (c) => chunks.push(c as Buffer));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(22).font('Helvetica-Bold').text('FORME', 40, 40);
      doc.fontSize(10).font('Helvetica').fillColor('#666666').text('Luxury Apparel & Atelier', 40, 66);
      doc.fontSize(16).font('Helvetica-Bold').fillColor('#111111').text('CREDIT NOTE', 380, 40, { align: 'right' });
      doc.fontSize(10).font('Helvetica').text(`Ref: ${ret.rmaNumber}`, 360, 62, { align: 'right' });
      doc.text(`Order: ${ret.orderNumber}`, 360, 76, { align: 'right' });
      doc.text(`Date: ${new Date(ret.createdAt).toLocaleDateString()}`, 360, 90, { align: 'right' });
      doc.moveTo(40, 112).lineTo(555, 112).strokeColor('#e5e7eb').stroke();

      doc.fillColor('#111111').fontSize(10).font('Helvetica-Bold').text('Customer:', 40, 128);
      doc.font('Helvetica').text(`${ret.customerName} (${ret.customerPhone})`, 40, 144);
      doc.text(`Resolution: ${ret.resolutionType} | Status: ${ret.status}`, 40, 158);

      let y = 192;
      doc.font('Helvetica-Bold').text('Returned Item', 40, y);
      doc.text('Qty', 340, y, { width: 50, align: 'right' });
      doc.text('Unit', 400, y, { width: 70, align: 'right' });
      doc.text('Credit', 480, y, { width: 75, align: 'right' });
      y += 18;
      doc.moveTo(40, y).lineTo(555, y).stroke();
      y += 8;

      doc.font('Helvetica');
      for (const item of ret.items) {
        doc.text(`${item.productTitle} (${item.variantTitle})`, 40, y, { width: 290 });
        doc.text(String(item.requestedQty), 340, y, { width: 50, align: 'right' });
        doc.text(Number(item.unitPrice).toLocaleString(), 400, y, { width: 70, align: 'right' });
        doc.text(Number(item.refundableAmount).toLocaleString(), 480, y, { width: 75, align: 'right' });
        y += 22;
      }

      y += 12;
      doc.moveTo(350, y).lineTo(555, y).stroke();
      y += 10;
      doc.text(`Merchandise Credit: PKR ${ret.merchandiseCredit.toLocaleString()}`, 330, y, { width: 225, align: 'right' });
      y += 16;
      doc.text(`Return Fee: -PKR ${ret.returnShippingFee.toLocaleString()}`, 330, y, { width: 225, align: 'right' });
      y += 18;
      doc.font('Helvetica-Bold').fontSize(12).text(`Net Credit: PKR ${ret.netRefundAmount.toLocaleString()}`, 330, y, { width: 225, align: 'right' });
      doc.end();
    });
  }

  // ============================================================================
  // REFUND UNKNOWN TIMEOUT RECOVERY & PHASE 8 CRM CONTRACT
  // ============================================================================
  async markRefundUnknown(user: AuthenticatedUser, refundId: string, reason = 'Provider timeout') {
    const f = await this.prisma.refundRequest.findFirst({
      where: { id: refundId, organizationId: user.organizationId },
    });
    if (!f) throw new NotFoundException('Refund not found');
    const updated = await this.prisma.refundRequest.update({
      where: { id: f.id },
      data: { status: 'UNKNOWN', failureReason: reason },
    });
    await this.emit(user.organizationId, 'refund.unknown', { refundId });
    return updated;
  }

  async reconcileRefund(
    user: AuthenticatedUser,
    refundId: string,
    outcome: 'SUCCEEDED' | 'FAILED',
    providerReference?: string,
  ) {
    const f = await this.prisma.refundRequest.findFirst({
      where: { id: refundId, organizationId: user.organizationId },
    });
    if (!f) throw new NotFoundException('Refund not found');
    if (f.status === 'RECONCILED') return f;
    const updated = await this.prisma.refundRequest.update({
      where: { id: f.id },
      data: {
        status: outcome === 'SUCCEEDED' ? 'RECONCILED' : 'FAILED',
        processedAmount: outcome === 'SUCCEEDED' ? f.approvedAmount : 0,
        providerReference: providerReference ?? f.providerReference,
        processedAt: new Date(),
      },
    });
    await this.emit(user.organizationId, 'refund.reconciled', { refundId, outcome });
    return updated;
  }

  async getCustomerCrmSummary(user: AuthenticatedUser, phoneInput: string) {
    const phone = normalizePakistanPhone(phoneInput);
    const orgId = user.organizationId;
    const [orders, returns, exchanges, refunds, credit] = await Promise.all([
      this.prisma.order.findMany({ where: { organizationId: orgId, customerPhone: phone } }),
      this.prisma.returnRequest.findMany({ where: { organizationId: orgId, customerPhone: phone } }),
      this.prisma.exchangeRequest.findMany({
        where: { organizationId: orgId, returnRequest: { customerPhone: phone } },
      }),
      this.prisma.refundRequest.findMany({
        where: { organizationId: orgId, orderId: { in: (await this.prisma.order.findMany({ where: { organizationId: orgId, customerPhone: phone }, select: { id: true } })).map((o) => o.id) } },
      }),
      this.prisma.storeCreditAccount.findUnique({
        where: { organizationId_customerPhone: { organizationId: orgId, customerPhone: phone } },
      }),
    ]);

    const lifetimePaid = orders
      .filter((o) => o.orderStatus !== 'CANCELLED')
      .reduce((s, o) => s.plus(o.paidAmount), new Decimal(0));
    const processedRefunds = refunds
      .filter((r) => ['SUCCEEDED', 'RECONCILED'].includes(r.status))
      .reduce((s, r) => s.plus(r.processedAmount), new Decimal(0));
    return {
      customerPhone: phone,
      orderCount: orders.length,
      returnCount: returns.length,
      exchangeCount: exchanges.length,
      refundCount: refunds.length,
      lifetimePurchaseValue: lifetimePaid.toDecimalPlaces(2).toNumber(),
      processedRefunds: processedRefunds.toDecimalPlaces(2).toNumber(),
      netPurchaseValue: Decimal.max(0, lifetimePaid.minus(processedRefunds)).toDecimalPlaces(2).toNumber(),
      storeCreditBalance: credit ? Number(credit.balance) : 0,
      references: {
        orders: orders.slice(0, 10).map((o) => o.orderNumber),
        returns: returns.slice(0, 10).map((r) => r.rmaNumber),
        exchanges: exchanges.slice(0, 10).map((e) => e.exchangeNumber),
      },
    };
  }

  // Expose constants for audit/tests
  static readonly MACHINES = { RETURN_TRANSITIONS, EXCHANGE_TRANSITIONS, REFUND_TRANSITIONS };
}
