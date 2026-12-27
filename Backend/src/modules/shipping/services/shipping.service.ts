import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import Decimal from 'decimal.js';
import { PrismaService } from '../../../database/prisma.service';
import type { AuthenticatedUser } from '../../auth/decorators/auth.decorators';
import { DashboardCacheService } from '../../dashboard/services/dashboard-cache.service';
import { DashboardGateway } from '../../dashboard/gateways/dashboard.gateway';
import {
  calculateCodSettlement,
  calculateShippingRate,
  computeTrackingFingerprint,
  rankCouriers,
  shouldAdvanceShipmentStatus,
  type SelectionStrategy,
} from '../algorithms/shipping-algorithms';

export const PAKISTAN_COURIER_CATALOG = [
  { providerCode: 'TCS', name: 'TCS Express', website: 'https://pk.tcsexpress.com', priority: 'HIGH', codSupported: true, trackingSupported: true },
  { providerCode: 'LEOPARDS', name: 'Leopards Courier', website: 'https://www.leopardscourier.com', priority: 'HIGH', codSupported: true, trackingSupported: true },
  { providerCode: 'POSTEX', name: 'PostEx', website: 'https://postex.pk', priority: 'HIGH', codSupported: true, trackingSupported: true },
  { providerCode: 'MNP', name: 'M&P Express Logistics', website: 'https://www.mulphilog.com', priority: 'HIGH', codSupported: true, trackingSupported: true },
  { providerCode: 'TRAX', name: 'Trax Logistics', website: 'https://trax.pk', priority: 'HIGH', codSupported: true, trackingSupported: true },
  { providerCode: 'BLUEEX', name: 'BlueEX', website: 'https://www.blue-ex.com', priority: 'HIGH', codSupported: true, trackingSupported: true },
  { providerCode: 'CALL_COURIER', name: 'Call Courier', website: 'https://callcourier.com.pk', priority: 'MEDIUM', codSupported: true, trackingSupported: true },
  { providerCode: 'PAKISTAN_POST', name: 'Pakistan Post', website: 'https://ep.gov.pk', priority: 'MEDIUM', codSupported: true, trackingSupported: false },
  { providerCode: 'INTERNAL_RIDER', name: 'Internal Riders (Fleet)', website: '', priority: 'HIGH', codSupported: true, trackingSupported: true },
  { providerCode: 'CUSTOM', name: 'Custom Courier', website: '', priority: 'HIGH', codSupported: true, trackingSupported: false },
];

@Injectable()
export class ShippingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: DashboardCacheService,
    private readonly gateway: DashboardGateway,
  ) {}

  private async emit(orgId: string, event: string, payload: Record<string, unknown> = {}) {
    await this.cache.invalidateOrganization(orgId);
    this.gateway.emitToOrganization(orgId, 'dashboard.updated', { event, ...payload });
  }

  private async nextShipmentNumber(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    orgId: string,
  ) {
    const year = new Date().getUTCFullYear();
    const seq = await tx.shipmentSequence.upsert({
      where: { organizationId_year: { organizationId: orgId, year } },
      update: { lastValue: { increment: 1 } },
      create: { organizationId: orgId, year, lastValue: 1 },
    });
    return `FRM-SHP-${year}-${String(seq.lastValue).padStart(6, '0')}`;
  }

  // ============================================================================
  // DASHBOARD ANALYTICS (PHASE 6.3)
  // ============================================================================
  async getDashboard(user: AuthenticatedUser) {
    const orgId = user.organizationId;
    const [shipments, couriers, settlements, riders] = await Promise.all([
      this.prisma.shipment.findMany({
        where: { organizationId: orgId },
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
      this.prisma.courierAccount.findMany({ where: { organizationId: orgId } }),
      this.prisma.courierSettlement.findMany({ where: { organizationId: orgId } }),
      this.prisma.deliveryRider.count({ where: { organizationId: orgId, isActive: true } }),
    ]);

    let booked = 0;
    let inTransit = 0;
    let outForDelivery = 0;
    let delivered = 0;
    let failed = 0;
    let rto = 0;
    let shippingExpenses = new Decimal(0);
    let codOutstanding = new Decimal(0);
    let codReceivable = new Decimal(0);
    let totalDiscrepancy = new Decimal(0);

    const byCourier = new Map<string, { courier: string; count: number; cost: number }>();
    const byCity = new Map<string, { city: string; count: number }>();

    for (const s of shipments) {
      if (['BOOKED', 'LABEL_GENERATED', 'AWAITING_PICKUP'].includes(s.status)) booked++;
      if (['HANDED_OVER', 'IN_TRANSIT', 'ARRIVED_AT_DESTINATION'].includes(s.status)) inTransit++;
      if (s.status === 'OUT_FOR_DELIVERY') outForDelivery++;
      if (s.status === 'DELIVERED') delivered++;
      if (s.status === 'DELIVERY_FAILED') failed++;
      if (s.status.startsWith('RTO') || s.status === 'RETURN_RECEIVED') rto++;

      shippingExpenses = shippingExpenses.plus(s.shippingCost);
      if (s.codAmount.gt(0) && !s.codSettled && s.status !== 'CANCELLED') {
        codOutstanding = codOutstanding.plus(Decimal.max(0, new Decimal(s.codAmount).minus(s.codCollected)));
        if (s.codCollected.gt(0)) {
          codReceivable = codReceivable.plus(s.expectedSettlement);
        }
      }
      totalDiscrepancy = totalDiscrepancy.plus(s.discrepancyAmount);

      const cPrev = byCourier.get(s.providerCode) ?? { courier: s.providerCode, count: 0, cost: 0 };
      cPrev.count += 1;
      cPrev.cost += Number(s.shippingCost);
      byCourier.set(s.providerCode, cPrev);

      const cityPrev = byCity.get(s.destinationCity) ?? { city: s.destinationCity, count: 0 };
      cityPrev.count += 1;
      byCity.set(s.destinationCity, cityPrev);
    }

    const attempts = delivered + failed + rto;
    const deliverySuccessRate = attempts > 0 ? Number(((delivered / attempts) * 100).toFixed(1)) : null;

    return {
      kpis: {
        totalShipments: shipments.length,
        booked,
        inTransit,
        outForDelivery,
        delivered,
        failed,
        rto,
        shippingExpenses: shippingExpenses.toDecimalPlaces(2).toNumber(),
        codOutstanding: codOutstanding.toDecimalPlaces(2).toNumber(),
        codReceivable: codReceivable.toDecimalPlaces(2).toNumber(),
        totalDiscrepancy: totalDiscrepancy.toDecimalPlaces(2).toNumber(),
        deliverySuccessRate,
        activeCouriers: couriers.filter((c) => c.isActive).length,
        settlementsCount: settlements.length,
        activeRiders: riders,
      },
      charts: {
        byCourier: Array.from(byCourier.values()),
        byCity: Array.from(byCity.values()).sort((a, b) => b.count - a.count).slice(0, 8),
      },
      recentShipments: shipments.slice(0, 8).map((s) => ({
        ...s,
        shippingCost: Number(s.shippingCost),
        codAmount: Number(s.codAmount),
        chargeableWeightKg: Number(s.chargeableWeightKg),
      })),
    };
  }

  // ============================================================================
  // COURIERS, RATE CARDS & INTELLIGENT SELECTION (PHASE 6.5, 6.7, 6.8)
  // ============================================================================
  listProviderCatalog() {
    return PAKISTAN_COURIER_CATALOG;
  }

  listCourierAccounts(user: AuthenticatedUser) {
    return this.prisma.courierAccount.findMany({
      where: { organizationId: user.organizationId },
      include: { _count: { select: { rateCards: true, shipments: true } } },
      orderBy: [{ isActive: 'desc' }, { providerCode: 'asc' }],
    });
  }

  async upsertCourierAccount(
    user: AuthenticatedUser,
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
    const data = {
      providerCode: body.providerCode.trim().toUpperCase(),
      accountName: body.accountName.trim(),
      connectionMode: body.connectionMode ?? 'MANUAL',
      accountNumber: body.accountNumber ?? null,
      originCity: body.originCity ?? 'Karachi',
      codEnabled: body.codEnabled ?? true,
      maxWeightKg: body.maxWeightKg ?? 30,
      pickupCutoff: body.pickupCutoff ?? null,
      isActive: body.isActive ?? true,
    };
    if (body.id) {
      const existing = await this.prisma.courierAccount.findFirst({
        where: { id: body.id, organizationId: user.organizationId },
      });
      if (!existing) throw new NotFoundException('Courier account not found in this organization');
      return this.prisma.courierAccount.update({ where: { id: existing.id }, data });
    }
    return this.prisma.courierAccount.create({
      data: { organizationId: user.organizationId, ...data },
    });
  }

  listRateCards(user: AuthenticatedUser) {
    return this.prisma.shippingRateCard.findMany({
      where: { organizationId: user.organizationId },
      include: { courierAccount: { select: { id: true, providerCode: true, accountName: true, codEnabled: true, maxWeightKg: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  createRateCard(
    user: AuthenticatedUser,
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
    return this.prisma.shippingRateCard.create({
      data: {
        organizationId: user.organizationId,
        courierAccountId: body.courierAccountId,
        serviceName: body.serviceName,
        originCity: body.originCity,
        destinationCity: body.destinationCity,
        includedWeightKg: body.includedWeightKg ?? 1,
        baseCharge: body.baseCharge,
        incrementKg: body.incrementKg ?? 0.5,
        incrementCharge: body.incrementCharge ?? 50,
        volumetricDivisor: body.volumetricDivisor ?? 5000,
        fuelSurchargePct: body.fuelSurchargePct ?? 0,
        codFeeFixed: body.codFeeFixed ?? 0,
        rtoCharge: body.rtoCharge ?? 0,
        minDeliveryDays: body.minDeliveryDays ?? 2,
        maxDeliveryDays: body.maxDeliveryDays ?? 4,
        successRatePct: body.successRatePct ?? 92,
        rtoRatePct: body.rtoRatePct ?? 6,
      },
      include: { courierAccount: true },
    });
  }

  async quoteAndRecommend(
    user: AuthenticatedUser,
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
    const cards = await this.prisma.shippingRateCard.findMany({
      where: {
        organizationId: user.organizationId,
        isActive: true,
        originCity: body.originCity,
        destinationCity: body.destinationCity,
      },
      include: { courierAccount: true },
    });

    if (cards.length === 0) {
      // Pure formula calculator fallback (TEST 01 transparent preview)
      const calc = calculateShippingRate({
        actualWeightKg: body.actualWeightKg,
        lengthCm: body.lengthCm,
        widthCm: body.widthCm,
        heightCm: body.heightCm,
        volumetricDivisor: 5000,
        includedWeightKg: 1,
        baseCharge: 200,
        incrementKg: 0.5,
        incrementCharge: 50,
      });
      return {
        source: 'DEFAULT_FORMULA_SIMULATOR',
        ranked: [],
        formulaPreview: {
          actualWeightKg: calc.actualWeightKg,
          volumetricWeightKg: calc.volumetricWeightKg,
          chargeableWeightKg: calc.chargeableWeightKg,
          additionalIncrements: calc.additionalIncrements,
          totalCharge: calc.totalCharge.toNumber(),
        },
      };
    }

    const candidates = cards.map((card) => {
      const calc = calculateShippingRate({
        actualWeightKg: body.actualWeightKg,
        lengthCm: body.lengthCm,
        widthCm: body.widthCm,
        heightCm: body.heightCm,
        volumetricDivisor: card.volumetricDivisor,
        includedWeightKg: Number(card.includedWeightKg),
        baseCharge: card.baseCharge,
        incrementKg: Number(card.incrementKg),
        incrementCharge: card.incrementCharge,
        fuelSurchargePct: Number(card.fuelSurchargePct),
        codFeeFixed: body.requiresCod ? card.codFeeFixed : 0,
      });
      return {
        id: card.id,
        providerCode: card.courierAccount.providerCode,
        serviceName: card.serviceName,
        shippingCost: calc.totalCharge.toNumber(),
        estimatedDays: (card.minDeliveryDays + card.maxDeliveryDays) / 2,
        successRatePct: Number(card.successRatePct),
        rtoRatePct: Number(card.rtoRatePct),
        sampleSize: card.sampleSize,
        codEligible: card.courierAccount.codEnabled,
        maxWeightKg: Number(card.courierAccount.maxWeightKg),
        requiresCod: Boolean(body.requiresCod),
        actualWeightKg: calc.chargeableWeightKg,
      };
    });

    const ranked = rankCouriers(candidates, body.strategy ?? 'BALANCED');
    return { source: 'CONFIGURED_RATE_CARDS', ranked };
  }

  // ============================================================================
  // SHIPMENTS, TRACKING, MANIFESTS & COD SETTLEMENTS
  // ============================================================================
  async listShipments(
    user: AuthenticatedUser,
    query: { search?: string; status?: string; provider?: string; page?: number; limit?: number },
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const where = {
      organizationId: user.organizationId,
      ...(query.status ? { status: query.status } : {}),
      ...(query.provider ? { providerCode: query.provider } : {}),
      ...(query.search
        ? {
            OR: [
              { shipmentNumber: { contains: query.search } },
              { trackingNumber: { contains: query.search } },
              { orderNumber: { contains: query.search } },
              { customerName: { contains: query.search } },
              { destinationCity: { contains: query.search } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.shipment.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
        include: { trackingEvents: { orderBy: { eventTimestamp: 'desc' }, take: 3 } },
      }),
      this.prisma.shipment.count({ where }),
    ]);
    return {
      items: items.map((s) => ({
        ...s,
        shippingCost: Number(s.shippingCost),
        codAmount: Number(s.codAmount),
        codCollected: Number(s.codCollected),
        expectedSettlement: Number(s.expectedSettlement),
        actualSettlement: Number(s.actualSettlement),
        discrepancyAmount: Number(s.discrepancyAmount),
      })),
      meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) },
    };
  }

  async bookShipment(
    user: AuthenticatedUser,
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
    if (body.idempotencyKey) {
      const existing = await this.prisma.shipment.findUnique({
        where: {
          organizationId_idempotencyKey: {
            organizationId: user.organizationId,
            idempotencyKey: body.idempotencyKey,
          },
        },
      });
      if (existing) return existing;
    }

    const rateCalc = calculateShippingRate({
      actualWeightKg: body.actualWeightKg ?? 0.5,
      lengthCm: body.lengthCm ?? 25,
      widthCm: body.widthCm ?? 20,
      heightCm: body.heightCm ?? 8,
      volumetricDivisor: 5000,
      includedWeightKg: 1,
      baseCharge: body.shippingCost ?? 250,
      incrementKg: 0.5,
      incrementCharge: 0,
      codFeeFixed: body.codFee ?? 0,
    });

    let shipment;
    try {
      shipment = await this.prisma.$transaction(async (tx) => {
        const shipmentNumber = await this.nextShipmentNumber(tx, user.organizationId);
        const trackingNumber = `${body.providerCode ?? 'MAN'}-${shipmentNumber.replace(/[^0-9]/g, '')}`;
        // IMPORTANT: Courier booking NEVER deducts inventory!
        return tx.shipment.create({
          data: {
            organizationId: user.organizationId,
            shipmentNumber,
            trackingNumber,
            orderId: body.orderId ?? null,
            orderNumber: body.orderNumber ?? null,
            warehouseId: body.warehouseId ?? null,
            courierAccountId: body.courierAccountId ?? null,
            providerCode: body.providerCode ?? 'MANUAL',
            status: 'BOOKED',
            customerName: body.customerName,
            customerPhone: body.customerPhone,
            originCity: body.originCity ?? 'Karachi',
            destinationCity: body.destinationCity,
            actualWeightKg: rateCalc.actualWeightKg,
            volumetricWeightKg: rateCalc.volumetricWeightKg,
            chargeableWeightKg: rateCalc.chargeableWeightKg,
            lengthCm: body.lengthCm ?? 25,
            widthCm: body.widthCm ?? 20,
            heightCm: body.heightCm ?? 8,
            shippingCost: body.shippingCost ?? 250,
            codFee: body.codFee ?? 0,
            codAmount: body.codAmount ?? 0,
            idempotencyKey: body.idempotencyKey ?? null,
          },
        });
      });
    } catch (err) {
      if ((err as { code?: string })?.code === 'P2002' && body.idempotencyKey) {
        const existing = await this.prisma.shipment.findUnique({
          where: {
            organizationId_idempotencyKey: {
              organizationId: user.organizationId,
              idempotencyKey: body.idempotencyKey,
            },
          },
        });
        if (existing) return existing;
      }
      throw err;
    }

    await this.emit(user.organizationId, 'shipment.booked', { shipmentId: shipment.id });
    return shipment;
  }

  async ingestTrackingEvent(
    user: AuthenticatedUser,
    shipmentId: string,
    body: {
      providerStatus: string;
      normalizedStatus: string;
      location?: string;
      remarks?: string;
      eventTimestamp?: string;
      source?: string;
    },
  ) {
    const shipment = await this.prisma.shipment.findFirst({
      where: { id: shipmentId, organizationId: user.organizationId },
    });
    if (!shipment) throw new NotFoundException('Shipment not found');

    const ts = body.eventTimestamp ? new Date(body.eventTimestamp) : new Date();
    const fp = computeTrackingFingerprint(
      shipment.trackingNumber ?? shipment.shipmentNumber,
      body.providerStatus,
      ts.toISOString(),
      body.location ?? '',
    );

    // Deduplicate identical tracking events idempotently (race-safe on P2002)
    let event;
    try {
      event = await this.prisma.shipmentTrackingEvent.create({
        data: {
          shipmentId,
          eventFingerprint: fp,
          providerStatus: body.providerStatus,
          normalizedStatus: body.normalizedStatus,
          location: body.location ?? null,
          remarks: body.remarks ?? null,
          source: body.source ?? 'MANUAL',
          eventTimestamp: ts,
        },
      });
    } catch (err) {
      if ((err as { code?: string })?.code === 'P2002') {
        const existing = await this.prisma.shipmentTrackingEvent.findUnique({
          where: { eventFingerprint: fp },
        });
        return { deduplicated: true, event: existing, statusChanged: false };
      }
      throw err;
    }

    let statusChanged = false;
    if (shouldAdvanceShipmentStatus(shipment.status, body.normalizedStatus)) {
      await this.prisma.shipment.update({
        where: { id: shipmentId },
        data: {
          status: body.normalizedStatus,
          ...(body.normalizedStatus === 'DELIVERED' ? { deliveredAt: ts } : {}),
        },
      });
      statusChanged = true;
    }

    await this.emit(user.organizationId, 'shipment.tracking_updated', { shipmentId, statusChanged });
    return { deduplicated: false, event, statusChanged };
  }

  async recordSettlement(
    user: AuthenticatedUser,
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
    if (body.bankReference?.trim()) {
      const dup = await this.prisma.courierSettlement.findFirst({
        where: {
          organizationId: user.organizationId,
          courierAccountId: body.courierAccountId,
          bankReference: body.bankReference.trim(),
        },
        include: { courierAccount: true },
      });
      if (dup) {
        return {
          ...dup,
          expectedAmount: Number(dup.expectedAmount),
          actualAmount: Number(dup.actualAmount),
          deductions: Number(dup.deductions),
          variance: Number(dup.variance),
          deduplicated: true,
        };
      }
    }

    const calc = calculateCodSettlement(body);
    const num = `STL-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;
    const row = await this.prisma.courierSettlement.create({
      data: {
        organizationId: user.organizationId,
        settlementNumber: num,
        courierAccountId: body.courierAccountId,
        expectedAmount: calc.expectedSettlement,
        actualAmount: calc.actualSettlement,
        deductions: calc.deductions,
        variance: calc.variance,
        bankReference: body.bankReference?.trim() ?? null,
        status: calc.hasDiscrepancy ? 'DISCREPANCY' : 'RECONCILED',
      },
      include: { courierAccount: true },
    });
    return {
      ...row,
      expectedAmount: Number(row.expectedAmount),
      actualAmount: Number(row.actualAmount),
      deductions: Number(row.deductions),
      variance: Number(row.variance),
      deduplicated: false,
    };
  }

  listSettlements(user: AuthenticatedUser) {
    return this.prisma.courierSettlement.findMany({
      where: { organizationId: user.organizationId },
      include: { courierAccount: { select: { providerCode: true, accountName: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ---- Internal Riders ----
  listRiders(user: AuthenticatedUser) {
    return this.prisma.deliveryRider.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { name: 'asc' },
    });
  }

  createRider(
    user: AuthenticatedUser,
    body: { name: string; phone: string; vehicleType?: string; zone?: string; maxParcels?: number; codLimit?: number },
  ) {
    if (!body.name?.trim() || !body.phone?.trim()) {
      throw new BadRequestException('Rider name and phone are required');
    }
    return this.prisma.deliveryRider.create({
      data: {
        organizationId: user.organizationId,
        name: body.name.trim(),
        phone: body.phone.trim(),
        vehicleType: body.vehicleType ?? 'MOTORBIKE',
        zone: body.zone ?? null,
        maxParcels: body.maxParcels ?? 25,
        codLimit: body.codLimit ?? 50000,
      },
    });
  }

  async queryLogisticsAi(user: AuthenticatedUser, question: string) {
    const dash = await this.getDashboard(user);
    const q = question.toLowerCase();
    if (q.includes('cod') || q.includes('settlement')) {
      return {
        tool: 'get_cod_outstanding',
        answer: `COD outstanding: PKR ${dash.kpis.codOutstanding.toLocaleString()} · Receivable: PKR ${dash.kpis.codReceivable.toLocaleString()} · Discrepancy variance: PKR ${dash.kpis.totalDiscrepancy.toLocaleString()}.`,
        data: dash.kpis,
      };
    }
    if (q.includes('courier') || q.includes('rate')) {
      return {
        tool: 'analyze_courier_performance',
        answer: `${dash.kpis.activeCouriers} active courier account(s) configured across ${dash.kpis.totalShipments} shipment(s). Delivery success rate: ${dash.kpis.deliverySuccessRate !== null ? `${dash.kpis.deliverySuccessRate}%` : 'Insufficient completed delivery data'}.`,
        data: dash.charts.byCourier,
      };
    }
    return {
      tool: 'get_shipping_summary',
      answer: `Shipping summary: ${dash.kpis.totalShipments} shipments · ${dash.kpis.inTransit} in transit · ${dash.kpis.delivered} delivered · ${dash.kpis.rto} RTO · Expenses PKR ${dash.kpis.shippingExpenses.toLocaleString()}.`,
      data: dash.kpis,
    };
  }
}
