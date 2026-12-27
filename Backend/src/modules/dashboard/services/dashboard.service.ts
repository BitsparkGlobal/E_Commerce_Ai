import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma.service';
import type { AuthenticatedUser } from '../../auth/decorators/auth.decorators';
import { MetricCalculator, type CalculatedMetric } from '../calculators/metric.calculator';
import type {
  CreateFilterPresetDto,
  DashboardQueryDto,
  SaveDashboardLayoutDto,
} from '../dto/dashboard.dto';
import { DashboardCacheService } from './dashboard-cache.service';
import { DashboardExportService, type ExportRow } from './dashboard-export.service';

export const ALLOWED_WIDGET_IDS = new Set([
  'kpi_revenue',
  'kpi_orders',
  'kpi_customers',
  'chart_sales_by_category',
  'chart_order_status',
  'chart_revenue_trend',
  'widget_recent_orders',
  'widget_top_products',
  'kpi_gross_profit',
  'kpi_net_profit',
  'widget_inventory_health',
  'chart_customer_growth',
  'chart_conversion_funnel',
  'chart_geo_sales',
  'chart_payment_methods',
  'widget_cod_settlements',
  'widget_courier_perf',
  'widget_returns_analysis',
  'widget_size_perf',
  'widget_color_perf',
  'widget_collections',
  'widget_inventory_aging',
  'widget_product_spotlight',
  'widget_business_alerts',
  'widget_ai_insights',
]);

export const DEFAULT_VISIBLE_WIDGETS = [
  'kpi_revenue',
  'kpi_orders',
  'kpi_customers',
  'chart_sales_by_category',
  'chart_order_status',
  'chart_revenue_trend',
  'widget_recent_orders',
  'widget_top_products',
  'widget_business_alerts',
];

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cache: DashboardCacheService,
    private readonly exporter: DashboardExportService,
  ) {}

  private unavailableMetric(metric: string, reason: string, currency?: string): CalculatedMetric & { metric: string } {
    return {
      metric,
      value: null,
      previousValue: null,
      growthRate: null,
      currency,
      status: 'unavailable',
      reason,
    };
  }

  private async resolveOrgCurrency(organizationId: string, requested?: string) {
    if (requested) return requested.toUpperCase();
    const org = await this.prisma.organization.findUnique({
      where: { id: organizationId },
      select: { defaultCurrency: true },
    });
    return org?.defaultCurrency ?? 'PKR';
  }

  private async validateStoreScope(user: AuthenticatedUser, storeId?: string) {
    if (!storeId) return null;
    const store = await this.prisma.store.findFirst({
      where: { id: storeId, organizationId: user.organizationId, isActive: true },
      select: { id: true, name: true, code: true, currency: true },
    });
    if (!store) {
      throw new ForbiddenException('Store not found or unauthorized for this organization');
    }
    return store;
  }

  async getOverview(user: AuthenticatedUser, query: DashboardQueryDto) {
    const store = await this.validateStoreScope(user, query.storeId);
    const currency = store?.currency ?? (await this.resolveOrgCurrency(user.organizationId, query.currency));
    const timezone = query.timezone ?? 'Asia/Karachi';

    const cacheKey = this.cache.buildKey({
      scope: 'overview',
      organizationId: user.organizationId,
      storeId: query.storeId,
      currency,
      startDate: query.startDate,
      endDate: query.endDate,
      timezone,
    });

    const cached = await this.cache.get(cacheKey);
    if (cached) return cached;

    const now = new Date();
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 86_400_000);
    const sixtyDaysAgo = new Date(now.getTime() - 60 * 86_400_000);

    // Real authoritative database counts from Phase 1 + Phase 3 models
    const [
      totalCustomers,
      prevCustomers,
      activeSessions,
      securityAlerts,
      unreadNotifications,
      storesCount,
      totalProducts,
      publishedProducts,
      draftProducts,
      totalVariants,
      categoriesCount,
      collectionsCount,
    ] = await Promise.all([
      this.prisma.user.count({
        where: {
          organizationId: user.organizationId,
          userRoles: { some: { role: { slug: 'USER' } } },
        },
      }),
      this.prisma.user.count({
        where: {
          organizationId: user.organizationId,
          createdAt: { lt: thirtyDaysAgo },
          userRoles: { some: { role: { slug: 'USER' } } },
        },
      }),
      this.prisma.session.count({
        where: {
          organizationId: user.organizationId,
          revokedAt: null,
          expiresAt: { gt: now },
        },
      }),
      this.prisma.securityEvent.findMany({
        where: {
          organizationId: user.organizationId,
          createdAt: { gte: sixtyDaysAgo },
        },
        orderBy: { createdAt: 'desc' },
        take: 6,
        select: { id: true, type: true, severity: true, createdAt: true, ipAddress: true },
      }),
      this.prisma.notificationRecipient.count({
        where: {
          userId: user.id,
          readAt: null,
          notification: { organizationId: user.organizationId },
        },
      }),
      this.prisma.store.count({
        where: { organizationId: user.organizationId, isActive: true },
      }),
      this.prisma.product.count({ where: { organizationId: user.organizationId, archivedAt: null } }),
      this.prisma.product.count({ where: { organizationId: user.organizationId, status: 'PUBLISHED', archivedAt: null } }),
      this.prisma.product.count({ where: { organizationId: user.organizationId, status: 'DRAFT', archivedAt: null } }),
      this.prisma.productVariant.count({ where: { organizationId: user.organizationId, isExcluded: false, archivedAt: null } }),
      this.prisma.category.count({ where: { organizationId: user.organizationId, archivedAt: null } }),
      this.prisma.collection.count({ where: { organizationId: user.organizationId, archivedAt: null } }),
    ]);

    const newCustomersLast30d = await this.prisma.user.count({
      where: {
        organizationId: user.organizationId,
        createdAt: { gte: thirtyDaysAgo },
        userRoles: { some: { role: { slug: 'USER' } } },
      },
    });

    const response = {
      generatedAt: now.toISOString(),
      timezone,
      currency,
      period: {
        startDate: query.startDate ?? thirtyDaysAgo.toISOString().slice(0, 10),
        endDate: query.endDate ?? now.toISOString().slice(0, 10),
      },
      dataMode: 'live-foundation',
      kpis: {
        totalRevenue: this.unavailableMetric(
          'totalRevenue',
          'Orders and Finance modules are not yet enabled.',
          currency,
        ),
        totalOrders: this.unavailableMetric(
          'totalOrders',
          'Order Management module (M07) is not yet enabled.',
        ),
        totalCustomers: {
          metric: 'totalCustomers',
          value: String(totalCustomers),
          previousValue: String(prevCustomers),
          growthRate: MetricCalculator.growthRate(totalCustomers, prevCustomers),
          status: totalCustomers > 0 ? 'available' : 'empty',
          newLast30Days: newCustomersLast30d,
        },
        grossProfit: this.unavailableMetric(
          'grossProfit',
          'Historical COGS and Finance ledger records are not yet available.',
          currency,
        ),
      },
      liveFoundation: {
        registeredCustomers: totalCustomers,
        activeSessions,
        activeStores: storesCount,
        unreadNotifications,
        catalog: {
          totalProducts,
          publishedProducts,
          draftProducts,
          totalVariants,
          categoriesCount,
          collectionsCount,
        },
      },
      charts: {
        salesByCategory: {
          status: 'unavailable',
          reason: 'Catalog & Order modules (M02/M07) are not yet populated.',
          items: [],
        },
        orderStatus: {
          status: 'unavailable',
          reason: 'Order Management module (M07) is not yet enabled.',
          total: 0,
          segments: [],
        },
        revenueTrend: {
          status: 'unavailable',
          reason: 'Finance & Order modules (M07/M17) are not yet enabled.',
          points: [],
        },
      },
      alerts: securityAlerts.map((ev) => ({
        id: ev.id,
        severity: ev.severity,
        title: ev.type.replace(/_/g, ' '),
        description: ev.ipAddress ? `Recorded from IP ${ev.ipAddress}` : 'System security event',
        timestamp: ev.createdAt,
        href: '/admin/security/events',
      })),
    };

    await this.cache.set(cacheKey, response, 20);
    return response;
  }

  async getKpis(user: AuthenticatedUser, query: DashboardQueryDto) {
    const overview = (await this.getOverview(user, query)) as { kpis: unknown; currency: string };
    return { currency: overview.currency, kpis: overview.kpis };
  }

  async getCustomersSummary(user: AuthenticatedUser) {
    const total = await this.prisma.user.count({
      where: {
        organizationId: user.organizationId,
        userRoles: { some: { role: { slug: 'USER' } } },
      },
    });
    const verified = await this.prisma.user.count({
      where: {
        organizationId: user.organizationId,
        emailVerifiedAt: { not: null },
        userRoles: { some: { role: { slug: 'USER' } } },
      },
    });
    return {
      status: total > 0 ? 'available' : 'empty',
      total,
      verified,
      unverified: Math.max(0, total - verified),
    };
  }

  async getRecentActivity(user: AuthenticatedUser, limit = 12) {
    const logs = await this.prisma.auditLog.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: {
        user: { select: { email: true, firstName: true, lastName: true } },
      },
    });
    return {
      status: logs.length > 0 ? 'available' : 'empty',
      items: logs.map((l) => ({
        id: l.id,
        module: l.module,
        action: l.action,
        entityType: l.entityType,
        actor: l.user ? `${l.user.firstName} ${l.user.lastName}` : 'System',
        createdAt: l.createdAt,
      })),
    };
  }

  async getBusinessAlerts(user: AuthenticatedUser) {
    const events = await this.prisma.securityEvent.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { createdAt: 'desc' },
      take: 15,
    });
    return {
      status: events.length > 0 ? 'available' : 'empty',
      items: events.map((ev) => ({
        id: ev.id,
        severity: ev.severity,
        title: ev.type.replace(/_/g, ' '),
        description: ev.ipAddress ? `IP: ${ev.ipAddress}` : 'Security event logged',
        timestamp: ev.createdAt,
        href: '/admin/security/events',
      })),
    };
  }

  unavailableSection(moduleName: string, reason: string) {
    return {
      status: 'unavailable' as const,
      module: moduleName,
      reason,
      items: [],
    };
  }

  async getLayout(user: AuthenticatedUser) {
    const pref = await this.prisma.adminPreference.findUnique({
      where: { userId: user.id },
      select: { dashboardConfig: true },
    });
    const config = (pref?.dashboardConfig as SaveDashboardLayoutDto | null) ?? null;
    return {
      version: config?.version ?? 2,
      visibleWidgets: config?.visibleWidgets ?? DEFAULT_VISIBLE_WIDGETS,
      widgetOrder: config?.widgetOrder ?? [...ALLOWED_WIDGET_IDS],
      widgetSpans: config?.widgetSpans ?? {},
      widgetHeights: config?.widgetHeights ?? {},
      defaultDateRange: config?.defaultDateRange ?? 'last_30_days',
    };
  }

  private validateLayout(dto: SaveDashboardLayoutDto) {
    const seenVisible = new Set<string>();
    for (const id of dto.visibleWidgets) {
      if (!ALLOWED_WIDGET_IDS.has(id)) {
        throw new BadRequestException(`Unknown widget ID: ${id}`);
      }
      if (seenVisible.has(id)) {
        throw new BadRequestException(`Duplicate widget ID in visibleWidgets: ${id}`);
      }
      seenVisible.add(id);
    }

    for (const id of dto.widgetOrder) {
      if (!ALLOWED_WIDGET_IDS.has(id)) {
        throw new BadRequestException(`Unknown widget ID in widgetOrder: ${id}`);
      }
    }

    if (dto.widgetSpans) {
      for (const [id, span] of Object.entries(dto.widgetSpans)) {
        if (!ALLOWED_WIDGET_IDS.has(id)) {
          throw new BadRequestException(`Unknown widget ID in widgetSpans: ${id}`);
        }
        if (![4, 6, 8, 12].includes(span)) {
          throw new BadRequestException(`Invalid span ${span} for widget ${id}`);
        }
      }
    }
  }

  async saveLayout(user: AuthenticatedUser, dto: SaveDashboardLayoutDto) {
    this.validateLayout(dto);
    const normalized: SaveDashboardLayoutDto = { ...dto, version: 2 };
    await this.prisma.adminPreference.upsert({
      where: { userId: user.id },
      update: { dashboardConfig: normalized as any },
      create: {
        organizationId: user.organizationId,
        userId: user.id,
        dashboardConfig: normalized as any,
      },
    });
    await this.cache.invalidateOrganization(user.organizationId);
    return normalized;
  }

  async resetLayout(user: AuthenticatedUser) {
    const defaultLayout: SaveDashboardLayoutDto = {
      version: 2,
      visibleWidgets: DEFAULT_VISIBLE_WIDGETS,
      widgetOrder: [...ALLOWED_WIDGET_IDS],
      widgetSpans: {},
      widgetHeights: {},
      defaultDateRange: 'last_30_days',
    };
    return this.saveLayout(user, defaultLayout);
  }

  async getFilterPresets(user: AuthenticatedUser) {
    return this.prisma.savedView.findMany({
      where: {
        organizationId: user.organizationId,
        userId: user.id,
        moduleId: 'M01',
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  async createFilterPreset(user: AuthenticatedUser, dto: CreateFilterPresetDto) {
    return this.prisma.savedView.create({
      data: {
        organizationId: user.organizationId,
        userId: user.id,
        moduleId: 'M01',
        name: dto.name,
        config: dto.config as any,
      },
    });
  }

  async deleteFilterPreset(user: AuthenticatedUser, id: string) {
    const existing = await this.prisma.savedView.findFirst({
      where: { id, userId: user.id, organizationId: user.organizationId, moduleId: 'M01' },
    });
    if (!existing) throw new NotFoundException('Filter preset not found');
    await this.prisma.savedView.delete({ where: { id: existing.id } });
    return { deleted: true, id };
  }

  async exportReport(user: AuthenticatedUser, format: 'csv' | 'xlsx' | 'pdf', query: DashboardQueryDto) {
    const overview = (await this.getOverview(user, query)) as {
      currency: string;
      generatedAt: string;
      period: { startDate: string; endDate: string };
      kpis: Record<string, CalculatedMetric>;
    };
    const org = await this.prisma.organization.findUnique({
      where: { id: user.organizationId },
      select: { name: true },
    });

    const rows: ExportRow[] = Object.entries(overview.kpis).map(([key, metric]) => ({
      metric: key,
      value: metric.value ?? 'N/A',
      status: metric.status,
      currency: metric.currency ?? overview.currency,
      notes: metric.reason ?? 'Authoritative database value',
    }));

    // Record export activity in AuditLog
    await this.prisma.auditLog.create({
      data: {
        organizationId: user.organizationId,
        userId: user.id,
        module: 'M01',
        action: `dashboard.export.${format}`,
        entityType: 'DashboardReport',
        entityId: user.organizationId,
        metadata: {
          format,
          period: overview.period,
          storeId: query.storeId ?? null,
        },
      },
    });

    if (format === 'pdf') {
      const buffer = await this.exporter.buildPdf(rows, {
        organization: org?.name ?? 'FORME',
        generatedAt: overview.generatedAt,
        period: `${overview.period.startDate} to ${overview.period.endDate}`,
        currency: overview.currency,
      });
      return {
        filename: `forme-dashboard-${overview.period.endDate}.pdf`,
        mimeType: 'application/pdf',
        data: buffer,
      };
    }

    if (format === 'xlsx') {
      const buffer = await this.exporter.buildXlsx(rows, {
        organization: org?.name ?? 'FORME',
        generatedAt: overview.generatedAt,
        period: `${overview.period.startDate} to ${overview.period.endDate}`,
      });
      return {
        filename: `forme-dashboard-${overview.period.endDate}.xlsx`,
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        data: buffer,
      };
    }

    const csv = this.exporter.buildCsv(rows, {
      organization: org?.name ?? 'FORME',
      generatedAt: overview.generatedAt,
    });
    return {
      filename: `forme-dashboard-${overview.period.endDate}.csv`,
      mimeType: 'text/csv; charset=utf-8',
      data: Buffer.from(csv, 'utf8'),
    };
  }
}
