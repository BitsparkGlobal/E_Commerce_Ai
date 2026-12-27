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
import { normalizePakistanPhone } from '../../orders/algorithms/order-algorithms';
import {
  calculateCustomerContribution,
  calculateRfmScores,
  evaluateSegmentRule,
  recommendSizeFromMeasurements,
  sanitizeCsvCell,
  scoreDuplicateCandidate,
  toCanonicalCm,
  type SegmentRuleCondition,
} from '../algorithms/crm-algorithms';

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: DashboardCacheService,
    private readonly gateway: DashboardGateway,
  ) {}

  private async emit(orgId: string, event: string, payload: Record<string, unknown> = {}) {
    await this.cache.invalidateOrganization(orgId);
    this.gateway.emitToOrganization(orgId, 'dashboard.updated', { event, ...payload });
  }

  private async nextCustomerCode(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    orgId: string,
  ): Promise<string> {
    const year = new Date().getUTCFullYear();
    const seq = await tx.customerSequence.upsert({
      where: { organizationId_year: { organizationId: orgId, year } },
      update: { lastValue: { increment: 1 } },
      create: { organizationId: orgId, year, lastValue: 1 },
    });
    return `FRM-CUS-${year}-${String(seq.lastValue).padStart(6, '0')}`;
  }

  // Compute live M07/M08/M09 metrics per customer by normalized phone (org-scoped)
  private async computeCustomerMetricsMap(orgId: string, phones: string[]) {
    const uniquePhones = Array.from(new Set(phones.filter(Boolean)));
    const map = new Map<
      string,
      {
        orderCount: number;
        deliveredOrders: number;
        cancelledOrders: number;
        grossMerch: Decimal;
        refunds: Decimal;
        netMerch: Decimal;
        paid: Decimal;
        cogs: Decimal;
        storeCredit: Decimal;
        lastOrderAt: Date | null;
        returnCount: number;
      }
    >();
    if (uniquePhones.length === 0) return map;

    const [orders, refunds, credits, returns] = await Promise.all([
      this.prisma.order.findMany({
        where: { organizationId: orgId, customerPhone: { in: uniquePhones } },
        select: {
          id: true,
          customerPhone: true,
          orderStatus: true,
          shipmentStatus: true,
          grossSubtotal: true,
          grandTotal: true,
          paidAmount: true,
          estimatedCost: true,
          createdAt: true,
        },
      }),
      this.prisma.refundRequest.findMany({
        where: {
          organizationId: orgId,
          status: { in: ['SUCCEEDED', 'RECONCILED'] },
        },
        select: { orderId: true, processedAmount: true },
      }),
      this.prisma.storeCreditAccount.findMany({
        where: { organizationId: orgId, customerPhone: { in: uniquePhones } },
        select: { customerPhone: true, balance: true },
      }),
      this.prisma.returnRequest.findMany({
        where: { organizationId: orgId, customerPhone: { in: uniquePhones } },
        select: { customerPhone: true },
      }),
    ]);

    const orderPhoneMap = new Map(orders.map((o) => [o.id, o.customerPhone]));
    for (const p of uniquePhones) {
      map.set(p, {
        orderCount: 0,
        deliveredOrders: 0,
        cancelledOrders: 0,
        grossMerch: new Decimal(0),
        refunds: new Decimal(0),
        netMerch: new Decimal(0),
        paid: new Decimal(0),
        cogs: new Decimal(0),
        storeCredit: new Decimal(0),
        lastOrderAt: null,
        returnCount: 0,
      });
    }

    for (const o of orders) {
      const m = map.get(o.customerPhone);
      if (!m) continue;
      m.orderCount += 1;
      if (o.orderStatus === 'CANCELLED') {
        m.cancelledOrders += 1;
        continue;
      }
      if (o.shipmentStatus === 'DELIVERED' || o.orderStatus === 'COMPLETED') m.deliveredOrders += 1;
      m.grossMerch = m.grossMerch.plus(o.grandTotal);
      m.paid = m.paid.plus(o.paidAmount);
      m.cogs = m.cogs.plus(o.estimatedCost);
      if (!m.lastOrderAt || o.createdAt > m.lastOrderAt) m.lastOrderAt = o.createdAt;
    }

    for (const r of refunds) {
      const phone = orderPhoneMap.get(r.orderId);
      if (!phone) continue;
      const m = map.get(phone);
      if (m) m.refunds = m.refunds.plus(r.processedAmount);
    }

    for (const c of credits) {
      const m = map.get(c.customerPhone);
      if (m) m.storeCredit = new Decimal(c.balance);
    }

    for (const ret of returns) {
      const m = map.get(ret.customerPhone);
      if (m) m.returnCount += 1;
    }

    for (const m of map.values()) {
      m.netMerch = Decimal.max(0, m.grossMerch.minus(m.refunds));
    }
    return map;
  }

  // ============================================================================
  // DASHBOARD (PHASE 8.3)
  // ============================================================================
  async getDashboard(user: AuthenticatedUser) {
    const orgId = user.organizationId;
    const customers = await this.prisma.customer.findMany({
      where: { organizationId: orgId, status: { not: 'MERGED' } },
      orderBy: { createdAt: 'desc' },
      take: 1000,
    });
    const phones = customers.map((c) => c.primaryPhone).filter((p): p is string => Boolean(p));
    const metricsMap = await this.computeCustomerMetricsMap(orgId, phones);

    const nowMs = Date.now();
    const rfmInputs = customers.map((c) => {
      const m = c.primaryPhone ? metricsMap.get(c.primaryPhone) : undefined;
      const recencyDays = m?.lastOrderAt
        ? Math.floor((nowMs - m.lastOrderAt.getTime()) / 86_400_000)
        : null;
      return {
        customerId: c.id,
        recencyDays,
        frequency: m?.orderCount ?? 0,
        monetary: m ? m.netMerch.toNumber() : 0,
      };
    });
    const rfmRows = calculateRfmScores(rfmInputs);

    const rfmDist = new Map<string, number>();
    for (const r of rfmRows) rfmDist.set(r.segment, (rfmDist.get(r.segment) ?? 0) + 1);

    const byCity = new Map<string, number>();
    const byType = new Map<string, number>();
    let totalNetValue = new Decimal(0);
    let totalRefunds = new Decimal(0);
    let totalStoreCredit = new Decimal(0);
    let repeatCustomers = 0;
    let buyers = 0;

    for (const c of customers) {
      const city = c.city || 'Unspecified';
      byCity.set(city, (byCity.get(city) ?? 0) + 1);
      byType.set(c.customerType, (byType.get(c.customerType) ?? 0) + 1);
      const m = c.primaryPhone ? metricsMap.get(c.primaryPhone) : undefined;
      if (m) {
        totalNetValue = totalNetValue.plus(m.netMerch);
        totalRefunds = totalRefunds.plus(m.refunds);
        totalStoreCredit = totalStoreCredit.plus(m.storeCredit);
        if (m.orderCount >= 1) buyers++;
        if (m.orderCount >= 2) repeatCustomers++;
      }
    }

    const repeatRatePct = buyers > 0 ? Number(((repeatCustomers / buyers) * 100).toFixed(1)) : 0;
    const avgOrderValue = buyers > 0 ? totalNetValue.dividedBy(buyers).toDecimalPlaces(2).toNumber() : 0;

    return {
      kpis: {
        totalCustomers: customers.length,
        registeredCustomers: customers.filter((c) => c.customerType === 'REGISTERED').length,
        guestCustomers: customers.filter((c) => c.customerType === 'GUEST').length,
        activeCustomers: customers.filter((c) => c.status === 'ACTIVE').length,
        repeatCustomers,
        repeatPurchaseRatePct: repeatRatePct,
        vipCustomers: rfmRows.filter((r) => r.segment === 'Champions' || r.segment === 'Loyal Customers').length,
        atRiskCustomers: rfmRows.filter((r) => r.segment === 'At Risk' || r.segment === 'Cannot Lose').length,
        historicalNetValue: totalNetValue.toDecimalPlaces(2).toNumber(),
        avgCustomerValue: avgOrderValue,
        totalRefunds: totalRefunds.toDecimalPlaces(2).toNumber(),
        totalStoreCredit: totalStoreCredit.toDecimalPlaces(2).toNumber(),
        cacStatus: 'UNAVAILABLE_NO_MARKETING_SPEND',
        predictedClvStatus: buyers >= 30 ? 'READY' : 'INSUFFICIENT_DATA',
      },
      charts: {
        byRfmSegment: Array.from(rfmDist.entries()).map(([segment, count]) => ({ segment, count })),
        byCity: Array.from(byCity.entries()).map(([city, count]) => ({ city, count })).sort((a, b) => b.count - a.count).slice(0, 8),
        byType: Array.from(byType.entries()).map(([type, count]) => ({ type, count })),
      },
    };
  }

  // ============================================================================
  // EXPLORER & CRUD (PHASE 8.4 & 8.5)
  // ============================================================================
  async listCustomers(
    user: AuthenticatedUser,
    query: { search?: string; customerType?: string; status?: string; city?: string; page?: number; limit?: number },
  ) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 20));
    const where = {
      organizationId: user.organizationId,
      status: query.status ? query.status : { not: 'MERGED' },
      ...(query.customerType ? { customerType: query.customerType } : {}),
      ...(query.city ? { city: query.city } : {}),
      ...(query.search
        ? {
            OR: [
              { customerCode: { contains: query.search } },
              { displayName: { contains: query.search } },
              { primaryEmail: { contains: query.search } },
              { primaryPhone: { contains: query.search } },
              { city: { contains: query.search } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.customer.count({ where }),
    ]);

    const metricsMap = await this.computeCustomerMetricsMap(
      user.organizationId,
      rows.map((r) => r.primaryPhone).filter((p): p is string => Boolean(p)),
    );

    const items = rows.map((c) => {
      const m = c.primaryPhone ? metricsMap.get(c.primaryPhone) : undefined;
      return {
        ...c,
        orderCount: m?.orderCount ?? 0,
        deliveredOrders: m?.deliveredOrders ?? 0,
        netPurchaseValue: m ? m.netMerch.toDecimalPlaces(2).toNumber() : 0,
        refunds: m ? m.refunds.toDecimalPlaces(2).toNumber() : 0,
        storeCredit: m ? m.storeCredit.toDecimalPlaces(2).toNumber() : 0,
        lastOrderAt: m?.lastOrderAt ?? null,
      };
    });

    return { items, meta: { total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) } };
  }

  async createCustomer(
    user: AuthenticatedUser,
    body: {
      firstName: string;
      lastName?: string;
      customerType?: string;
      primaryPhone?: string;
      primaryEmail?: string;
      city?: string;
      province?: string;
      companyName?: string;
      preferredSize?: string;
      preferredCategory?: string;
      preferredFabric?: string;
      preferredPayment?: string;
      marketingEmailConsent?: boolean;
      marketingSmsConsent?: boolean;
      idempotencyKey?: string;
    },
  ) {
    if (!body.firstName?.trim()) throw new BadRequestException('First name is required');
    if (body.idempotencyKey) {
      const ex = await this.prisma.customer.findUnique({
        where: {
          organizationId_idempotencyKey: {
            organizationId: user.organizationId,
            idempotencyKey: body.idempotencyKey,
          },
        },
      });
      if (ex) return ex;
    }

    const phone = body.primaryPhone?.trim() ? normalizePakistanPhone(body.primaryPhone) : null;
    const displayName = [body.firstName.trim(), body.lastName?.trim()].filter(Boolean).join(' ');

    let created;
    try {
      created = await this.prisma.$transaction(async (tx) => {
        const customerCode = await this.nextCustomerCode(tx, user.organizationId);
        const cust = await tx.customer.create({
          data: {
            organizationId: user.organizationId,
            customerCode,
            customerType: body.customerType ?? 'MANUAL',
            firstName: body.firstName.trim(),
            lastName: body.lastName?.trim() || null,
            displayName,
            companyName: body.companyName?.trim() || null,
            primaryPhone: phone,
            primaryEmail: body.primaryEmail?.trim().toLowerCase() || null,
            city: body.city?.trim() || null,
            province: body.province?.trim() || null,
            preferredSize: body.preferredSize?.trim() || null,
            preferredCategory: body.preferredCategory?.trim() || null,
            preferredFabric: body.preferredFabric?.trim() || null,
            preferredPayment: body.preferredPayment?.trim() || null,
            marketingEmailConsent: Boolean(body.marketingEmailConsent),
            marketingSmsConsent: Boolean(body.marketingSmsConsent),
            idempotencyKey: body.idempotencyKey ?? null,
            activities: {
              create: {
                eventType: 'customer.created',
                summary: `Customer profile ${customerCode} created`,
                referenceType: 'CUSTOMER',
                referenceId: customerCode,
                actorId: user.id,
              },
            },
          },
        });
        return cust;
      });
    } catch (err) {
      if ((err as { code?: string })?.code === 'P2002' && body.idempotencyKey) {
        return this.prisma.customer.findUniqueOrThrow({
          where: {
            organizationId_idempotencyKey: {
              organizationId: user.organizationId,
              idempotencyKey: body.idempotencyKey,
            },
          },
        });
      }
      throw err;
    }

    await this.emit(user.organizationId, 'customer.created', { customerId: created.id });
    return created;
  }

  // ============================================================================
  // CUSTOMER 360° PROFILE (PHASE 8.6)
  // ============================================================================
  async getCustomer360(user: AuthenticatedUser, id: string) {
    const customer = await this.prisma.customer.findFirst({
      where: { id, organizationId: user.organizationId },
      include: {
        addresses: { orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }] },
        preferences: { orderBy: { score: 'desc' } },
        measurements: true,
        notes: { orderBy: { createdAt: 'desc' } },
        tasks: { orderBy: { createdAt: 'desc' } },
        activities: { orderBy: { createdAt: 'desc' }, take: 50 },
        consentHistory: { orderBy: { createdAt: 'desc' }, take: 20 },
      },
    });
    if (!customer) throw new NotFoundException('Customer not found');

    const phone = customer.primaryPhone;
    const [orders, returns, exchanges, refunds, credit] = phone
      ? await Promise.all([
          this.prisma.order.findMany({
            where: { organizationId: user.organizationId, customerPhone: phone },
            orderBy: { createdAt: 'desc' },
            take: 30,
          }),
          this.prisma.returnRequest.findMany({
            where: { organizationId: user.organizationId, customerPhone: phone },
            orderBy: { createdAt: 'desc' },
            take: 30,
          }),
          this.prisma.exchangeRequest.findMany({
            where: { organizationId: user.organizationId, returnRequest: { customerPhone: phone } },
            orderBy: { createdAt: 'desc' },
            take: 30,
          }),
          this.prisma.refundRequest.findMany({
            where: { organizationId: user.organizationId, returnRequest: { customerPhone: phone } },
            orderBy: { createdAt: 'desc' },
            take: 30,
          }),
          this.prisma.storeCreditAccount.findUnique({
            where: { organizationId_customerPhone: { organizationId: user.organizationId, customerPhone: phone } },
            include: { ledger: { orderBy: { createdAt: 'desc' }, take: 20 } },
          }),
        ])
      : [[], [], [], [], null];

    const nonCancelled = orders.filter((o) => o.orderStatus !== 'CANCELLED');
    const deliveredMerch = nonCancelled.reduce((s, o) => s.plus(o.grandTotal), new Decimal(0));
    const merchRefunds = refunds
      .filter((r) => ['SUCCEEDED', 'RECONCILED'].includes(r.status))
      .reduce((s, r) => s.plus(r.processedAmount), new Decimal(0));
    const totalCogs = nonCancelled.reduce((s, o) => s.plus(o.estimatedCost), new Decimal(0));
    const contrib = calculateCustomerContribution({
      deliveredMerchandise: deliveredMerch,
      merchandiseRefunds: merchRefunds,
      netFulfillmentCogs: totalCogs,
    });

    const latestOrder = nonCancelled[0];
    const recencyDays = latestOrder
      ? Math.floor((Date.now() - latestOrder.createdAt.getTime()) / 86_400_000)
      : null;
    const rfm = calculateRfmScores([
      {
        customerId: customer.id,
        recencyDays,
        frequency: nonCancelled.length,
        monetary: contrib.netMerchandise.toNumber(),
      },
    ])[0];

    return {
      customer,
      financials: {
        orderCount: orders.length,
        deliveredOrders: orders.filter((o) => o.shipmentStatus === 'DELIVERED').length,
        cancelledOrders: orders.filter((o) => o.orderStatus === 'CANCELLED').length,
        grossMerchandise: deliveredMerch.toDecimalPlaces(2).toNumber(),
        refunds: merchRefunds.toDecimalPlaces(2).toNumber(),
        netMerchandise: contrib.netMerchandise.toNumber(),
        merchandiseGrossProfit: contrib.merchandiseGrossProfit.toNumber(),
        storeCreditBalance: credit ? Number(credit.balance) : 0,
        returnCount: returns.length,
      },
      rfm,
      orders: orders.map((o) => ({ ...o, grandTotal: Number(o.grandTotal), paidAmount: Number(o.paidAmount) })),
      returns: returns.map((r) => ({ ...r, netRefundAmount: Number(r.netRefundAmount) })),
      exchanges: exchanges.map((e) => ({ ...e, priceDifference: Number(e.priceDifference) })),
      refunds: refunds.map((f) => ({ ...f, processedAmount: Number(f.processedAmount) })),
      wallet: credit ? { ...credit, balance: Number(credit.balance) } : null,
    };
  }

  // ---- Notes, Tasks, Measurements & Consent ----
  async addNote(user: AuthenticatedUser, customerId: string, body: string) {
    if (!body?.trim()) throw new BadRequestException('Note body required');
    const c = await this.prisma.customer.findFirst({ where: { id: customerId, organizationId: user.organizationId } });
    if (!c) throw new NotFoundException('Customer not found');
    const note = await this.prisma.customerNote.create({ data: { customerId, body: body.trim(), authorId: user.id } });
    await this.prisma.customerActivity.create({
      data: { customerId, eventType: 'note.added', summary: 'Internal note added', actorId: user.id },
    });
    return note;
  }

  async addTask(user: AuthenticatedUser, customerId: string, body: { title: string; priority?: string; dueDate?: string }) {
    if (!body.title?.trim()) throw new BadRequestException('Task title required');
    const c = await this.prisma.customer.findFirst({ where: { id: customerId, organizationId: user.organizationId } });
    if (!c) throw new NotFoundException('Customer not found');
    return this.prisma.customerTask.create({
      data: {
        customerId,
        title: body.title.trim(),
        priority: body.priority ?? 'MEDIUM',
        dueDate: body.dueDate ? new Date(body.dueDate) : null,
        assignedToId: user.id,
      },
    });
  }

  async upsertMeasurement(
    user: AuthenticatedUser,
    customerId: string,
    body: {
      category: string;
      preferredFit?: string;
      unit?: 'CM' | 'IN';
      chest?: number;
      waist?: number;
      shoulder?: number;
      hip?: number;
      length?: number;
    },
  ) {
    const c = await this.prisma.customer.findFirst({ where: { id: customerId, organizationId: user.organizationId } });
    if (!c) throw new NotFoundException('Customer not found');
    const unit = body.unit ?? 'CM';
    const data = {
      preferredFit: body.preferredFit ?? 'REGULAR',
      chestCm: body.chest ? toCanonicalCm(body.chest, unit) : null,
      waistCm: body.waist ? toCanonicalCm(body.waist, unit) : null,
      shoulderCm: body.shoulder ? toCanonicalCm(body.shoulder, unit) : null,
      hipCm: body.hip ? toCanonicalCm(body.hip, unit) : null,
      lengthCm: body.length ? toCanonicalCm(body.length, unit) : null,
    };
    const saved = await this.prisma.customerMeasurement.upsert({
      where: { customerId_category: { customerId, category: body.category.toUpperCase() } },
      update: data,
      create: { customerId, category: body.category.toUpperCase(), ...data },
    });
    const rec = recommendSizeFromMeasurements(
      { chest: data.chestCm, waist: data.waistCm, shoulder: data.shoulderCm, hip: data.hipCm, length: data.lengthCm },
      [
        { size: 'S', measurementsCm: { chest: 92, waist: 76, shoulder: 42 }, availableStock: 10 },
        { size: 'M', measurementsCm: { chest: 98, waist: 82, shoulder: 44 }, availableStock: 10 },
        { size: 'L', measurementsCm: { chest: 104, waist: 88, shoulder: 46 }, availableStock: 10 },
        { size: 'XL', measurementsCm: { chest: 112, waist: 96, shoulder: 49 }, availableStock: 10 },
      ],
    );
    return { measurement: saved, sizeRecommendation: rec };
  }

  async updateConsent(
    user: AuthenticatedUser,
    customerId: string,
    body: { channel: 'EMAIL' | 'SMS' | 'WHATSAPP'; purpose: 'MARKETING' | 'TRANSACTIONAL'; granted: boolean },
  ) {
    const c = await this.prisma.customer.findFirst({ where: { id: customerId, organizationId: user.organizationId } });
    if (!c) throw new NotFoundException('Customer not found');
    return this.prisma.$transaction(async (tx) => {
      if (body.purpose === 'MARKETING' && body.channel === 'EMAIL') {
        await tx.customer.update({ where: { id: customerId }, data: { marketingEmailConsent: body.granted } });
      }
      if (body.purpose === 'MARKETING' && body.channel === 'SMS') {
        await tx.customer.update({ where: { id: customerId }, data: { marketingSmsConsent: body.granted } });
      }
      return tx.customerConsentHistory.create({
        data: { customerId, channel: body.channel, purpose: body.purpose, granted: body.granted, actorId: user.id },
      });
    });
  }

  // ============================================================================
  // SEGMENTS, RFM, DUPLICATES & MERGE (PHASE 8.12, 8.13, 8.19)
  // ============================================================================
  async listSegments(user: AuthenticatedUser) {
    const [segments, customers] = await Promise.all([
      this.prisma.customerSegment.findMany({ where: { organizationId: user.organizationId }, orderBy: { createdAt: 'desc' } }),
      this.prisma.customer.findMany({ where: { organizationId: user.organizationId, status: { not: 'MERGED' } }, take: 500 }),
    ]);
    const metricsMap = await this.computeCustomerMetricsMap(
      user.organizationId,
      customers.map((c) => c.primaryPhone).filter((p): p is string => Boolean(p)),
    );
    return segments.map((s) => {
      const rules = (Array.isArray(s.rules) ? s.rules : []) as unknown as SegmentRuleCondition[];
      const memberCount = customers.filter((c) => {
        const m = c.primaryPhone ? metricsMap.get(c.primaryPhone) : undefined;
        return evaluateSegmentRule(
          {
            city: c.city,
            province: c.province,
            customerType: c.customerType,
            netSpending: m ? m.netMerch.toNumber() : 0,
            orderCount: m?.orderCount ?? 0,
            storeCredit: m ? m.storeCredit.toNumber() : 0,
          },
          rules,
          s.logic === 'OR' ? 'OR' : 'AND',
        );
      }).length;
      return { ...s, memberCount };
    });
  }

  createSegment(
    user: AuthenticatedUser,
    body: { name: string; description?: string; logic?: 'AND' | 'OR'; rules: SegmentRuleCondition[] },
  ) {
    if (!body.name?.trim()) throw new BadRequestException('Segment name is required');
    return this.prisma.customerSegment.create({
      data: {
        organizationId: user.organizationId,
        name: body.name.trim(),
        description: body.description ?? null,
        logic: body.logic ?? 'AND',
        rules: body.rules as unknown as object,
      },
    });
  }

  async getRfmReport(user: AuthenticatedUser) {
    const customers = await this.prisma.customer.findMany({
      where: { organizationId: user.organizationId, status: { not: 'MERGED' } },
      take: 500,
    });
    const metricsMap = await this.computeCustomerMetricsMap(
      user.organizationId,
      customers.map((c) => c.primaryPhone).filter((p): p is string => Boolean(p)),
    );
    const nowMs = Date.now();
    const scores = calculateRfmScores(
      customers.map((c) => {
        const m = c.primaryPhone ? metricsMap.get(c.primaryPhone) : undefined;
        return {
          customerId: c.id,
          recencyDays: m?.lastOrderAt ? Math.floor((nowMs - m.lastOrderAt.getTime()) / 86_400_000) : null,
          frequency: m?.orderCount ?? 0,
          monetary: m ? m.netMerch.toNumber() : 0,
        };
      }),
    );
    const cMap = new Map(customers.map((c) => [c.id, c]));
    return scores.map((s) => ({
      ...s,
      customerCode: cMap.get(s.customerId)?.customerCode ?? '',
      displayName: cMap.get(s.customerId)?.displayName ?? '',
      city: cMap.get(s.customerId)?.city ?? '',
    }));
  }

  async findDuplicates(user: AuthenticatedUser) {
    const customers = await this.prisma.customer.findMany({
      where: { organizationId: user.organizationId, status: { not: 'MERGED' } },
      take: 300,
    });
    const pairs: Array<{
      score: number;
      signals: string[];
      a: { id: string; customerCode: string; displayName: string; primaryEmail: string | null; primaryPhone: string | null };
      b: { id: string; customerCode: string; displayName: string; primaryEmail: string | null; primaryPhone: string | null };
    }> = [];
    for (let i = 0; i < customers.length; i++) {
      for (let j = i + 1; j < customers.length; j++) {
        const a = customers[i];
        const b = customers[j];
        const scored = scoreDuplicateCandidate(
          { name: a.displayName, email: a.primaryEmail, phone: a.primaryPhone, city: a.city },
          { name: b.displayName, email: b.primaryEmail, phone: b.primaryPhone, city: b.city },
        );
        if (scored.score >= 35) {
          pairs.push({
            score: scored.score,
            signals: scored.signals,
            a: { id: a.id, customerCode: a.customerCode, displayName: a.displayName, primaryEmail: a.primaryEmail, primaryPhone: a.primaryPhone },
            b: { id: b.id, customerCode: b.customerCode, displayName: b.displayName, primaryEmail: b.primaryEmail, primaryPhone: b.primaryPhone },
          });
        }
      }
    }
    return pairs.sort((x, y) => y.score - x.score).slice(0, 50);
  }

  async mergeCustomers(
    user: AuthenticatedUser,
    body: { survivingId: string; mergedId: string; reason: string },
  ) {
    if (body.survivingId === body.mergedId) throw new BadRequestException('Cannot merge a customer with itself');
    if (!body.reason?.trim()) throw new BadRequestException('Merge reason is required');

    return this.prisma.$transaction(async (tx) => {
      const [surv, merged] = await Promise.all([
        tx.customer.findFirst({ where: { id: body.survivingId, organizationId: user.organizationId } }),
        tx.customer.findFirst({ where: { id: body.mergedId, organizationId: user.organizationId } }),
      ]);
      if (!surv || !merged) throw new NotFoundException('One or both customer profiles not found');
      if (merged.status === 'MERGED') throw new ConflictException('Profile is already merged');

      // Re-associate CRM child records while preserving restrictive consent
      await Promise.all([
        tx.customerAddress.updateMany({ where: { customerId: merged.id }, data: { customerId: surv.id } }),
        tx.customerNote.updateMany({ where: { customerId: merged.id }, data: { customerId: surv.id } }),
        tx.customerTask.updateMany({ where: { customerId: merged.id }, data: { customerId: surv.id } }),
        tx.customerActivity.updateMany({ where: { customerId: merged.id }, data: { customerId: surv.id } }),
        tx.customer.update({
          where: { id: surv.id },
          data: {
            marketingEmailConsent: surv.marketingEmailConsent && merged.marketingEmailConsent,
            marketingSmsConsent: surv.marketingSmsConsent && merged.marketingSmsConsent,
          },
        }),
        tx.customer.update({
          where: { id: merged.id },
          data: { status: 'MERGED', mergedIntoCustomerId: surv.id },
        }),
      ]);

      return tx.customerMergeHistory.create({
        data: {
          organizationId: user.organizationId,
          survivingId: surv.id,
          mergedId: merged.id,
          survivingCode: surv.customerCode,
          mergedCode: merged.customerCode,
          reason: body.reason.trim(),
          actorId: user.id,
          snapshotBeforeJson: { mergedEmail: merged.primaryEmail, mergedPhone: merged.primaryPhone },
        },
      });
    });
  }

  async exportCustomersCsv(user: AuthenticatedUser): Promise<string> {
    const customers = await this.prisma.customer.findMany({
      where: { organizationId: user.organizationId, status: { not: 'MERGED' } },
      orderBy: { createdAt: 'desc' },
      take: 2000,
    });
    const header = ['Customer Code', 'Name', 'Type', 'Phone', 'Email', 'City', 'Province', 'Status', 'Email Marketing Consent'].join(',');
    const lines = customers.map((c) =>
      [c.customerCode, c.displayName, c.customerType, c.primaryPhone, c.primaryEmail, c.city, c.province, c.status, c.marketingEmailConsent]
        .map(sanitizeCsvCell)
        .join(','),
    );
    return [header, ...lines].join('\n');
  }

  async queryCustomerAi(user: AuthenticatedUser, question: string) {
    const dash = await this.getDashboard(user);
    const q = question.toLowerCase();
    if (q.includes('vip') || q.includes('rfm') || q.includes('champion')) {
      return {
        tool: 'find_high_value_customers',
        answer: `${dash.kpis.vipCustomers} VIP / Champion-Loyal customer(s), ${dash.kpis.atRiskCustomers} at-risk customer(s). Historical net value: PKR ${dash.kpis.historicalNetValue.toLocaleString()}.`,
        data: dash.charts.byRfmSegment,
      };
    }
    if (q.includes('credit') || q.includes('wallet')) {
      return {
        tool: 'get_customer_credit_balance',
        answer: `Total outstanding customer store credit across ${dash.kpis.totalCustomers} customer(s): PKR ${dash.kpis.totalStoreCredit.toLocaleString()}.`,
        data: dash.kpis,
      };
    }
    return {
      tool: 'get_customer_summary',
      answer: `CRM summary: ${dash.kpis.totalCustomers} customer(s) · Repeat rate ${dash.kpis.repeatPurchaseRatePct}% · Net value PKR ${dash.kpis.historicalNetValue.toLocaleString()} · Refunds PKR ${dash.kpis.totalRefunds.toLocaleString()} · Predictive CLV: ${dash.kpis.predictedClvStatus}.`,
      data: dash.kpis,
    };
  }

  // ============================================================================
  // PHASE 8.26: UPDATE, ARCHIVE, ANONYMIZE & ADDRESSES
  // ============================================================================
  async updateCustomer(
    user: AuthenticatedUser,
    id: string,
    body: {
      firstName?: string;
      lastName?: string;
      customerType?: string;
      primaryPhone?: string;
      primaryEmail?: string;
      city?: string;
      province?: string;
      preferredSize?: string;
      preferredCategory?: string;
      preferredFabric?: string;
      preferredPayment?: string;
    },
  ) {
    const existing = await this.prisma.customer.findFirst({ where: { id, organizationId: user.organizationId } });
    if (!existing) throw new NotFoundException('Customer not found');
    const firstName = body.firstName?.trim() ?? existing.firstName;
    const lastName = body.lastName !== undefined ? (body.lastName.trim() || null) : existing.lastName;
    const displayName = [firstName, lastName].filter(Boolean).join(' ');
    const primaryPhone = body.primaryPhone !== undefined
      ? (body.primaryPhone.trim() ? normalizePakistanPhone(body.primaryPhone) : null)
      : existing.primaryPhone;
    const updated = await this.prisma.customer.update({
      where: { id },
      data: {
        firstName,
        lastName,
        displayName,
        customerType: body.customerType ?? existing.customerType,
        primaryPhone,
        primaryEmail: body.primaryEmail !== undefined ? (body.primaryEmail.trim().toLowerCase() || null) : existing.primaryEmail,
        city: body.city !== undefined ? (body.city.trim() || null) : existing.city,
        province: body.province !== undefined ? (body.province.trim() || null) : existing.province,
        preferredSize: body.preferredSize !== undefined ? (body.preferredSize.trim() || null) : existing.preferredSize,
        preferredCategory: body.preferredCategory !== undefined ? (body.preferredCategory.trim() || null) : existing.preferredCategory,
        preferredFabric: body.preferredFabric !== undefined ? (body.preferredFabric.trim() || null) : existing.preferredFabric,
        preferredPayment: body.preferredPayment !== undefined ? (body.preferredPayment.trim() || null) : existing.preferredPayment,
        version: { increment: 1 },
      },
    });
    await this.prisma.customerActivity.create({
      data: { customerId: id, eventType: 'customer.updated', summary: 'Customer profile updated', actorId: user.id },
    });
    await this.emit(user.organizationId, 'customer.updated', { customerId: id });
    return updated;
  }

  async archiveCustomer(user: AuthenticatedUser, id: string) {
    const existing = await this.prisma.customer.findFirst({ where: { id, organizationId: user.organizationId } });
    if (!existing) throw new NotFoundException('Customer not found');
    const updated = await this.prisma.customer.update({
      where: { id },
      data: { status: 'ARCHIVED', version: { increment: 1 } },
    });
    await this.prisma.customerActivity.create({
      data: { customerId: id, eventType: 'customer.archived', summary: 'Customer profile archived (history preserved)', actorId: user.id },
    });
    return updated;
  }

  async anonymizeCustomer(user: AuthenticatedUser, id: string) {
    const existing = await this.prisma.customer.findFirst({ where: { id, organizationId: user.organizationId } });
    if (!existing) throw new NotFoundException('Customer not found');
    // Scrubs PII while keeping permanent UUID and linked financial/order records intact
    const updated = await this.prisma.customer.update({
      where: { id },
      data: {
        firstName: 'Anonymized',
        lastName: null,
        displayName: `Anonymized (${existing.customerCode})`,
        primaryPhone: null,
        alternatePhone: null,
        primaryEmail: null,
        phoneVerified: false,
        emailVerified: false,
        marketingEmailConsent: false,
        marketingSmsConsent: false,
        status: 'ARCHIVED',
        version: { increment: 1 },
      },
    });
    await this.prisma.customerActivity.create({
      data: { customerId: id, eventType: 'customer.anonymized', summary: 'PII scrubbed per privacy request (financial records retained)', actorId: user.id },
    });
    return updated;
  }

  async addAddress(
    user: AuthenticatedUser,
    customerId: string,
    body: { label?: string; fullName: string; phone: string; province?: string; city: string; area?: string; postalCode?: string; streetLine: string; landmark?: string; isDefault?: boolean },
  ) {
    const c = await this.prisma.customer.findFirst({ where: { id: customerId, organizationId: user.organizationId } });
    if (!c) throw new NotFoundException('Customer not found');
    if (body.isDefault) {
      await this.prisma.customerAddress.updateMany({ where: { customerId }, data: { isDefault: false } });
    }
    return this.prisma.customerAddress.create({
      data: {
        customerId,
        label: body.label ?? 'Home',
        fullName: body.fullName.trim(),
        phone: normalizePakistanPhone(body.phone),
        province: body.province ?? null,
        city: body.city.trim(),
        area: body.area ?? null,
        postalCode: body.postalCode ?? null,
        streetLine: body.streetLine.trim(),
        landmark: body.landmark ?? null,
        isDefault: Boolean(body.isDefault),
      },
    });
  }

  async deleteAddress(user: AuthenticatedUser, customerId: string, addressId: string) {
    const c = await this.prisma.customer.findFirst({ where: { id: customerId, organizationId: user.organizationId } });
    if (!c) throw new NotFoundException('Customer not found');
    await this.prisma.customerAddress.deleteMany({ where: { id: addressId, customerId } });
    return { deleted: true };
  }

  // ============================================================================
  // COHORT RETENTION MATRIX (PHASE 8.15)
  // ============================================================================
  async getCohortRetention(user: AuthenticatedUser) {
    const orders = await this.prisma.order.findMany({
      where: { organizationId: user.organizationId, orderStatus: { not: 'CANCELLED' } },
      select: { customerPhone: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    if (orders.length === 0) {
      return { status: 'INSUFFICIENT_DATA', cohorts: [] };
    }
    const firstMonth = new Map<string, string>();
    const activeByCohortMonth = new Map<string, Map<number, Set<string>>>();
    const cohortSizes = new Map<string, Set<string>>();

    for (const o of orders) {
      const mKey = `${o.createdAt.getUTCFullYear()}-${String(o.createdAt.getUTCMonth() + 1).padStart(2, '0')}`;
      if (!firstMonth.has(o.customerPhone)) {
        firstMonth.set(o.customerPhone, mKey);
        if (!cohortSizes.has(mKey)) cohortSizes.set(mKey, new Set());
        cohortSizes.get(mKey)!.add(o.customerPhone);
      }
      const acq = firstMonth.get(o.customerPhone)!;
      const [ay, am] = acq.split('-').map(Number);
      const [cy, cm] = mKey.split('-').map(Number);
      const delta = (cy - ay) * 12 + (cm - am);
      if (delta >= 0 && delta <= 6) {
        if (!activeByCohortMonth.has(acq)) activeByCohortMonth.set(acq, new Map());
        const dMap = activeByCohortMonth.get(acq)!;
        if (!dMap.has(delta)) dMap.set(delta, new Set());
        dMap.get(delta)!.add(o.customerPhone);
      }
    }

    const cohorts = Array.from(cohortSizes.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([cohort, members]) => {
        const size = members.size;
        const dMap = activeByCohortMonth.get(cohort) ?? new Map();
        const retention = Array.from({ length: 6 }, (_, m) => {
          const active = dMap.get(m)?.size ?? 0;
          return { monthOffset: m, active, pct: size > 0 ? Number(((active / size) * 100).toFixed(1)) : 0 };
        });
        return { cohort, size, retention };
      });
    return { status: 'READY', cohorts };
  }

  // ============================================================================
  // BULK CSV IMPORT (DRY-RUN + DUPLICATE GUARD + NO INFERRED CONSENT)
  // ============================================================================
  async importCustomersBulk(
    user: AuthenticatedUser,
    body: {
      dryRun?: boolean;
      rows: Array<{ firstName?: string; lastName?: string; phone?: string; email?: string; city?: string; province?: string; customerType?: string }>;
    },
  ) {
    if (!Array.isArray(body.rows) || body.rows.length === 0) {
      throw new BadRequestException('Provide at least one row to import.');
    }
    const dryRun = body.dryRun !== false;
    const existing = await this.prisma.customer.findMany({
      where: { organizationId: user.organizationId, status: { not: 'MERGED' } },
      select: { primaryPhone: true, primaryEmail: true },
    });
    const phoneSet = new Set(existing.map((e) => e.primaryPhone).filter(Boolean) as string[]);
    const emailSet = new Set(existing.map((e) => e.primaryEmail?.toLowerCase()).filter(Boolean) as string[]);

    const seenPhones = new Set<string>();
    const seenEmails = new Set<string>();
    const accepted: Array<{ firstName: string; lastName?: string; phone?: string; email?: string; city?: string; province?: string; customerType?: string }> = [];
    const errors: Array<{ row: number; reason: string }> = [];
    let duplicates = 0;

    body.rows.forEach((row, idx) => {
      const firstName = row.firstName?.trim();
      if (!firstName) {
        errors.push({ row: idx + 1, reason: 'Missing firstName' });
        return;
      }
      const normPhone = row.phone?.trim() ? normalizePakistanPhone(row.phone) : undefined;
      const normEmail = row.email?.trim() ? row.email.trim().toLowerCase() : undefined;
      if (normEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail)) {
        errors.push({ row: idx + 1, reason: `Invalid email: ${row.email}` });
        return;
      }
      if ((normEmail && (emailSet.has(normEmail) || seenEmails.has(normEmail))) || (normPhone && (phoneSet.has(normPhone) || seenPhones.has(normPhone)))) {
        duplicates++;
        errors.push({ row: idx + 1, reason: 'Duplicate email or phone detected (skipped)' });
        return;
      }
      if (normEmail) seenEmails.add(normEmail);
      if (normPhone) seenPhones.add(normPhone);
      accepted.push({
        firstName,
        lastName: row.lastName?.trim(),
        phone: normPhone,
        email: normEmail,
        city: row.city?.trim(),
        province: row.province?.trim(),
        customerType: row.customerType?.trim() || 'MANUAL',
      });
    });

    let created = 0;
    if (!dryRun && accepted.length > 0) {
      for (const r of accepted) {
        // Marketing consent is NEVER inferred from imported contact details
        await this.createCustomer(user, {
          firstName: r.firstName,
          lastName: r.lastName,
          primaryPhone: r.phone,
          primaryEmail: r.email,
          city: r.city,
          province: r.province,
          customerType: r.customerType,
          marketingEmailConsent: false,
          marketingSmsConsent: false,
        });
        created++;
      }
    }

    return {
      dryRun,
      totalRows: body.rows.length,
      validCount: accepted.length,
      createdCount: created,
      duplicateCount: duplicates,
      errorCount: errors.length,
      errors: errors.slice(0, 100),
    };
  }

  // ============================================================================
  // VISUAL AUTOMATION RULES & IDEMPOTENT EXECUTION (PHASE 8.22)
  // ============================================================================
  listAutomations(user: AuthenticatedUser) {
    return this.prisma.customerAutomationRule.findMany({
      where: { organizationId: user.organizationId },
      include: { executions: { orderBy: { createdAt: 'desc' }, take: 5 } },
      orderBy: { createdAt: 'desc' },
    });
  }

  createAutomation(
    user: AuthenticatedUser,
    body: {
      name: string;
      triggerEvent: string;
      actionType: string;
      conditionJson?: object;
      actionConfig?: object;
      graphJson?: object;
      isActive?: boolean;
    },
  ) {
    if (!body.name?.trim() || !body.triggerEvent?.trim() || !body.actionType?.trim()) {
      throw new BadRequestException('Name, triggerEvent and actionType are required');
    }
    return this.prisma.customerAutomationRule.create({
      data: {
        organizationId: user.organizationId,
        name: body.name.trim(),
        triggerEvent: body.triggerEvent.trim(),
        actionType: body.actionType.trim(),
        conditionJson: body.conditionJson,
        actionConfig: body.actionConfig,
        graphJson: body.graphJson,
        isActive: Boolean(body.isActive),
      },
    });
  }

  async toggleAutomation(user: AuthenticatedUser, id: string) {
    const rule = await this.prisma.customerAutomationRule.findFirst({
      where: { id, organizationId: user.organizationId },
    });
    if (!rule) throw new NotFoundException('Automation rule not found');
    return this.prisma.customerAutomationRule.update({
      where: { id },
      data: { isActive: !rule.isActive },
    });
  }

  async executeAutomation(
    user: AuthenticatedUser,
    ruleId: string,
    body: { customerId: string; eventId: string },
  ) {
    const rule = await this.prisma.customerAutomationRule.findFirst({
      where: { id: ruleId, organizationId: user.organizationId },
    });
    if (!rule) throw new NotFoundException('Automation rule not found');
    const customer = await this.prisma.customer.findFirst({
      where: { id: body.customerId, organizationId: user.organizationId },
    });
    if (!customer) throw new NotFoundException('Customer not found');

    const fp = `${rule.id}:${customer.id}:${body.eventId}`;
    const suppressed = rule.actionType === 'SEND_EMAIL' && !customer.marketingEmailConsent;
    const status = suppressed ? 'SUPPRESSED_CONSENT' : 'COMPLETED';
    const summary = suppressed
      ? 'Marketing email suppressed — customer has no email marketing consent'
      : `Executed ${rule.actionType} for ${customer.customerCode}`;

    try {
      const exec = await this.prisma.customerAutomationExecution.create({
        data: {
          ruleId: rule.id,
          organizationId: user.organizationId,
          customerId: customer.id,
          eventFingerprint: fp,
          status,
          resultSummary: summary,
        },
      });
      return { deduplicated: false, execution: exec };
    } catch (e) {
      if ((e as { code?: string })?.code === 'P2002') {
        const existing = await this.prisma.customerAutomationExecution.findUniqueOrThrow({
          where: { eventFingerprint: fp },
        });
        return { deduplicated: true, execution: existing };
      }
      throw e;
    }
  }
}
