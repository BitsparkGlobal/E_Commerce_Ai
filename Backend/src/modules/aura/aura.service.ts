import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';
import { RedisService } from '../../infrastructure/redis.service';
import type { AuthenticatedUser } from '../auth/decorators/auth.decorators';
import { AuraApprovalService } from './aura-approval.service';
import { AuraToolRegistryService } from './aura-tool-registry.service';

@Injectable()
export class AuraService {
  private readonly logger = new Logger(AuraService.name);
  private readonly aiBaseUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly config: ConfigService,
    private readonly tools: AuraToolRegistryService,
    private readonly approvals: AuraApprovalService,
  ) {
    this.aiBaseUrl = this.config
      .get<string>('AI_SERVICE_URL', 'http://127.0.0.1:8000')
      .replace(/\/+$/, '')
      .replace(/\/api\/v1$/i, '');
  }

  private async fetchAi<T>(path: string, init?: RequestInit, timeoutMs = 30000): Promise<T | null> {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      const res = await fetch(`${this.aiBaseUrl}/api/v1/aura${path}`, {
        ...init,
        headers: {
          'content-type': 'application/json',
          ...(init?.headers ?? {}),
        },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!res.ok) return null;
      return (await res.json()) as T;
    } catch {
      return null;
    }
  }

  async getBusinessSummary(user: AuthenticatedUser) {
    const orgId = user.organizationId;
    const [
      products,
      variants,
      invAgg,
      warehouses,
      orders,
      pendingOrders,
      shipments,
      returnsCount,
      customers,
      lowStockBalances,
      automations,
    ] = await Promise.all([
      this.prisma.product.count({ where: { organizationId: orgId } }),
      this.prisma.productVariant.count({ where: { product: { organizationId: orgId } } }),
      this.prisma.inventoryBalance.aggregate({
        where: { warehouse: { organizationId: orgId } },
        _sum: { onHand: true, reserved: true },
      }),
      this.prisma.warehouse.count({ where: { organizationId: orgId } }),
      this.prisma.order.count({ where: { organizationId: orgId } }),
      this.prisma.order.count({
        where: { organizationId: orgId, orderStatus: 'PENDING_CONFIRMATION' },
      }),
      this.prisma.shipment.count({ where: { organizationId: orgId } }),
      this.prisma.returnRequest.count({ where: { organizationId: orgId } }),
      this.prisma.customer.count({ where: { organizationId: orgId, status: { not: 'MERGED' } } }),
      this.prisma.inventoryBalance.count({
        where: { warehouse: { organizationId: orgId }, onHand: { lte: 10 } },
      }),
      this.prisma.customerAutomationRule.count({ where: { organizationId: orgId } }),
    ]);

    const onHand = invAgg._sum.onHand ?? 0;
    const reserved = invAgg._sum.reserved ?? 0;

    return {
      currency: 'PKR',
      timezone: 'Asia/Karachi',
      timestamp: new Date().toISOString(),
      source: 'authoritative_mysql',
      metrics: {
        products,
        variants,
        onHandUnits: onHand,
        reservedUnits: reserved,
        availableUnits: Math.max(onHand - reserved, 0),
        lowStockCount: lowStockBalances,
        warehouses,
        totalOrders: orders,
        pendingOrders,
        shipments,
        returns: returnsCount,
        customers,
        automationRules: automations,
      },
      proactiveAlerts: this.buildProactiveAlerts({
        lowStockBalances,
        pendingOrders,
        returnsCount,
        orders,
      }),
    };
  }

  private buildProactiveAlerts(stats: {
    lowStockBalances: number;
    pendingOrders: number;
    returnsCount: number;
    orders: number;
  }) {
    const alerts: Array<{
      id: string;
      severity: 'INFO' | 'WARNING' | 'CRITICAL';
      module: string;
      title: string;
      detail: string;
      route: string;
    }> = [];
    if (stats.lowStockBalances > 0) {
      alerts.push({
        id: 'alert_low_stock',
        severity: 'WARNING',
        module: 'M05',
        title: `${stats.lowStockBalances} SKU balances at or below 10 units`,
        detail: 'Review Inventory Explorer for replenishment priorities.',
        route: '/admin/inventory/stock',
      });
    }
    if (stats.pendingOrders > 0) {
      alerts.push({
        id: 'alert_pending_orders',
        severity: 'INFO',
        module: 'M07',
        title: `${stats.pendingOrders} pending orders awaiting confirmation`,
        detail: 'Confirm COD verification or payment status to begin fulfillment.',
        route: '/admin/orders/all',
      });
    }
    if (stats.returnsCount > 0) {
      alerts.push({
        id: 'alert_open_returns',
        severity: 'INFO',
        module: 'M09',
        title: `${stats.returnsCount} return requests recorded`,
        detail: 'Inspect quarantine and refund ceiling eligibility.',
        route: '/admin/returns/all',
      });
    }
    if (stats.orders === 0) {
      alerts.push({
        id: 'alert_no_orders',
        severity: 'INFO',
        module: 'M01',
        title: 'Storefront ready — zero live orders recorded yet',
        detail: 'Forecasting and RFM models will report INSUFFICIENT_DATA until orders exist.',
        route: '/admin/dashboard',
      });
    }
    return alerts;
  }

  async getStatus(user: AuthenticatedUser) {
    const [aiHealth, redisStatus, business] = await Promise.all([
      this.fetchAi<Record<string, unknown>>('/health'),
      this.redis.isHealthy(),
      this.getBusinessSummary(user),
    ]);
    return {
      status: aiHealth ? 'operational' : 'degraded_ai_offline',
      aiServiceConnected: Boolean(aiHealth),
      aiServiceUrl: this.aiBaseUrl,
      redis: redisStatus,
      database: 'up',
      toolsCount: this.tools.listAll().length,
      pendingApprovals: this.approvals
        .listApprovals(user.organizationId)
        .filter((a) => a.status === 'PENDING').length,
      ai: aiHealth,
      business,
    };
  }

  async orchestrate(
    user: AuthenticatedUser,
    body: {
      prompt: string;
      currentRoute?: string;
      activeFilters?: Record<string, unknown>;
      privacyMode?: boolean;
    },
  ) {
    const liveSummary = await this.getBusinessSummary(user);
    const aiResp = await this.fetchAi<Record<string, unknown>>(
      '/orchestrate',
      {
        method: 'POST',
        body: JSON.stringify({
          prompt: body.prompt,
          organization_id: user.organizationId,
          user_id: user.id,
          user_permissions: user.permissions.length ? user.permissions : user.roles,
          current_route: body.currentRoute ?? '/admin/dashboard',
          active_filters: body.activeFilters ?? {},
          privacy_mode: Boolean(body.privacyMode),
          business_context: liveSummary.metrics,
        }),
      },
      45000,
    );

    const response = aiResp ?? this.deterministicFallback(body.prompt, liveSummary);

    // If approval is required, register a real cryptographically bound approval item
    let approvalItem = null;
    if (response.requires_approval) {
      approvalItem = this.approvals.createApproval({
        organizationId: user.organizationId,
        requestedByUserId: user.id,
        toolId:
          (Array.isArray(response.planned_tools) && response.planned_tools[0]?.name) ||
          'approval_gated_action',
        title: String(response.intent ?? 'AURA Action'),
        summary: String(response.display_summary ?? body.prompt),
        riskLevel: (response.risk_level as 'LEVEL_3' | 'LEVEL_5') ?? 'LEVEL_4',
        payload: {
          prompt: body.prompt,
          calculations: response.deterministic_calculations ?? {},
          workflowDraft: response.workflow_draft ?? null,
        },
      });
    }

    this.approvals.recordAudit({
      organizationId: user.organizationId,
      userId: user.id,
      action: String(response.intent ?? 'command'),
      agent: String(response.selected_agent ?? 'executive'),
      riskLevel: (response.risk_level as 'LEVEL_1') ?? 'LEVEL_1',
      status: approvalItem ? 'APPROVAL_REQUIRED' : 'EXECUTED',
      traceId: String(response.trace_id ?? `local_${Date.now()}`),
      summary: body.prompt.slice(0, 160),
    });

    return {
      ...response,
      liveBusinessSummary: liveSummary.metrics,
      proactiveAlerts: liveSummary.proactiveAlerts,
      approvalItem,
    };
  }

  private deterministicFallback(
    prompt: string,
    summary: Awaited<ReturnType<AuraService['getBusinessSummary']>>,
  ): Record<string, unknown> {
    const m = summary.metrics;
    const lower = prompt.toLowerCase();
    const isInv = /stock|inventory|low stock|reorder/.test(lower);
    const isOrder = /order|cod|pending/.test(lower);
    const isCrm = /customer|vip|rfm|crm/.test(lower);
    const isReturns = /return|refund|exchange/.test(lower);

    const route = isInv
      ? '/admin/inventory/stock'
      : isOrder
        ? '/admin/orders/all'
        : isCrm
          ? '/admin/customers/all'
          : isReturns
            ? '/admin/returns/all'
            : '/admin/dashboard';

    const display = `AI service offline — using authoritative NestJS data: ${m.products} products, ${m.variants} variants, ${m.availableUnits} available units across ${m.warehouses} warehouse(s), ${m.totalOrders} orders (${m.pendingOrders} pending), ${m.returns} returns, ${m.customers} customers.`;
    return {
      trace_id: `nest_${Date.now()}`,
      intent: isInv ? 'INVENTORY_QUERY' : isOrder ? 'ORDER_QUERY' : 'EXECUTIVE_SUMMARY',
      language: 'en',
      selected_agent: isInv ? 'inventory' : isOrder ? 'order' : isCrm ? 'crm' : 'executive',
      risk_level: 'LEVEL_1',
      requires_approval: false,
      state: 'SUCCESS',
      spoken_summary: display,
      display_summary: display,
      planned_tools: [{ name: 'get_business_summary', args: {}, risk: 'LEVEL_1' }],
      ui_commands: [{ type: 'NAVIGATE', route, filters: {} }],
      citations: [],
      deterministic_calculations: {},
      llm_mode: 'nestjs_offline_fallback',
      latency_ms: 0,
    };
  }

  listAgents() {
    return this.fetchAi<{ items: unknown[] }>('/agents');
  }

  toggleAgent(agentId: string, enabled: boolean) {
    return this.fetchAi(`/agents/${encodeURIComponent(agentId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ enabled }),
    });
  }

  listDocuments(user: AuthenticatedUser) {
    return this.fetchAi(
      `/knowledge/documents?organization_id=${encodeURIComponent(user.organizationId)}`,
    );
  }

  ingestDocument(user: AuthenticatedUser, body: Record<string, unknown>) {
    return this.fetchAi('/knowledge/ingest', {
      method: 'POST',
      body: JSON.stringify({
        ...body,
        organization_id: user.organizationId,
      }),
    });
  }

  searchKnowledge(user: AuthenticatedUser, body: { query: string; top_k?: number }) {
    return this.fetchAi('/knowledge/search', {
      method: 'POST',
      body: JSON.stringify({
        query: body.query,
        top_k: body.top_k ?? 5,
        organization_id: user.organizationId,
        user_permissions: user.permissions.length ? user.permissions : user.roles,
      }),
    });
  }

  deleteDocument(user: AuthenticatedUser, documentId: string) {
    return this.fetchAi(
      `/knowledge/documents/${encodeURIComponent(documentId)}?organization_id=${encodeURIComponent(user.organizationId)}`,
      { method: 'DELETE' },
    );
  }

  getResources() {
    return this.fetchAi('/resources');
  }

  getModels() {
    return this.fetchAi('/models');
  }

  getVoiceCapabilities() {
    return this.fetchAi('/voice/capabilities');
  }
}
