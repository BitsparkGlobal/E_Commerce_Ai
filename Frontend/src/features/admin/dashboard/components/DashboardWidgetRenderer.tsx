'use client';

import {
  AlertTriangle,
  BarChart3,
  Clock,
  CreditCard,
  DollarSign,
  Filter,
  Layers,
  MapPin,
  Package,
  Palette,
  RotateCcw,
  Ruler,
  ShoppingBag,
  Sparkles,
  Truck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import Link from 'next/link';
import {
  DimensionalBarChart,
  SegmentedDonutChart,
  SmoothLineChart,
} from '@/components/admin/analytics/Charts';
import { MetricIcon, StatCard } from '@/components/admin/dashboard/StatCard';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { DataTable, type DataTableColumn } from '@/components/admin/data-table/DataTable';
import type { DashboardDataSnapshot, DashboardOrderRow } from '../types/dashboard.types';

const ORDER_COLUMNS: DataTableColumn<DashboardOrderRow>[] = [
  { key: 'orderNumber', header: 'Order ID', sortable: true },
  { key: 'customer', header: 'Customer', sortable: true },
  { key: 'city', header: 'City', sortable: true },
  { key: 'paymentMethod', header: 'Payment' },
  {
    key: 'paymentStatus',
    header: 'Pay Status',
    render: (row) => (
      <StatusBadge
        label={row.paymentStatus}
        tone={
          row.paymentStatus === 'Paid'
            ? 'green'
            : row.paymentStatus === 'Pending'
              ? 'yellow'
              : 'red'
        }
      />
    ),
  },
  {
    key: 'fulfillmentStatus',
    header: 'Fulfillment',
    render: (row) => (
      <StatusBadge
        label={row.fulfillmentStatus}
        tone={
          row.fulfillmentStatus === 'Delivered'
            ? 'green'
            : row.fulfillmentStatus === 'Shipped'
              ? 'blue'
              : row.fulfillmentStatus === 'Processing'
                ? 'pink'
                : 'neutral'
        }
      />
    ),
  },
  { key: 'total', header: 'Total', align: 'right', sortable: true },
];

function UnavailableCard({
  title,
  reason,
  icon,
  showPreviewCta,
}: {
  title: string;
  reason: string;
  icon: React.ReactNode;
  showPreviewCta: boolean;
}) {
  return (
    <div className="admin-card flex h-full flex-col justify-between p-[22px]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-[16px] font-medium text-[var(--admin-text-primary)]">{title}</h2>
        <StatusBadge label="Unavailable" tone="yellow" />
      </div>
      <EmptyState
        icon={icon}
        title="Data source not yet active"
        description={reason}
        action={
          showPreviewCta ? (
            <Link
              href="/admin/dev/dashboard-preview"
              className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[#202024] px-3.5 text-[12px] font-medium text-white hover:bg-[#101012]"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Preview design
            </Link>
          ) : undefined
        }
      />
    </div>
  );
}

export function DashboardWidgetRenderer({
  widgetId,
  snapshot,
  isLoading,
  onRequestExport,
}: {
  widgetId: string;
  snapshot: DashboardDataSnapshot;
  isLoading?: boolean;
  onRequestExport?: () => void;
}) {
  const showPreviewCta = snapshot.mode === 'live' && process.env.NODE_ENV !== 'production';

  switch (widgetId) {
    case 'kpi_revenue':
      return (
        <StatCard
          index={0}
          title="Total Revenue"
          value={isLoading ? '…' : snapshot.kpis.totalRevenue.value ?? '—'}
          icon={DollarSign}
          accent="green"
          trend={snapshot.kpis.totalRevenue.growthRate ?? undefined}
          footerLabel={
            snapshot.kpis.totalRevenue.status === 'unavailable'
              ? 'Orders module pending'
              : snapshot.kpis.totalRevenue.subtitle ?? 'Dynamic of changes'
          }
          periodLabel={snapshot.kpis.totalRevenue.periodLabel ?? snapshot.currency}
          href="/admin/finance"
        />
      );

    case 'kpi_orders':
      return (
        <StatCard
          index={1}
          title="Total Orders"
          value={isLoading ? '…' : snapshot.kpis.totalOrders.value ?? '—'}
          icon={ShoppingBag}
          accent="blue"
          trend={snapshot.kpis.totalOrders.growthRate ?? undefined}
          footerLabel={
            snapshot.kpis.totalOrders.status === 'unavailable'
              ? 'M07 Orders pending'
              : snapshot.kpis.totalOrders.subtitle ?? 'Dynamic of changes'
          }
          periodLabel={snapshot.kpis.totalOrders.periodLabel ?? 'Status'}
          href="/admin/orders"
        />
      );

    case 'kpi_customers':
      return (
        <StatCard
          index={2}
          title="Total Customers"
          value={isLoading ? '…' : snapshot.kpis.totalCustomers.value ?? '0'}
          icon={Users}
          accent="pink"
          trend={snapshot.kpis.totalCustomers.growthRate ?? undefined}
          footerLabel={
            snapshot.mode === 'live'
              ? `Live DB · ${snapshot.liveFoundation?.activeSessions ?? 0} active sessions`
              : snapshot.kpis.totalCustomers.subtitle ?? 'Manage Customers'
          }
          periodLabel={snapshot.mode === 'live' ? 'Live' : snapshot.periodLabel}
          href="/admin/customers"
        />
      );

    case 'kpi_gross_profit':
      return (
        <StatCard
          index={3}
          title="Gross Profit"
          value={isLoading ? '…' : snapshot.kpis.grossProfit.value ?? '—'}
          icon={DollarSign}
          accent="green"
          trend={snapshot.kpis.grossProfit.growthRate ?? undefined}
          footerLabel={snapshot.kpis.grossProfit.subtitle ?? snapshot.kpis.grossProfit.reason ?? 'COGS pending'}
          periodLabel={snapshot.currency}
          href="/admin/finance"
        />
      );

    case 'kpi_net_profit':
      return (
        <StatCard
          index={4}
          title="Net Profit"
          value={isLoading ? '…' : snapshot.kpis.netProfit.value ?? '—'}
          icon={Wallet}
          accent="blue"
          trend={snapshot.kpis.netProfit.growthRate ?? undefined}
          footerLabel={snapshot.kpis.netProfit.subtitle ?? snapshot.kpis.netProfit.reason ?? 'Ledger pending'}
          periodLabel={snapshot.currency}
          href="/admin/finance"
        />
      );

    case 'chart_sales_by_category':
      return snapshot.salesByCategory.status === 'available' ? (
        <DimensionalBarChart
          title="Sales by Category"
          headlineValue={snapshot.salesByCategory.headlineValue}
          headlineLabel={snapshot.salesByCategory.headlineLabel}
          items={snapshot.salesByCategory.items}
        />
      ) : (
        <UnavailableCard
          title="Sales by Category"
          reason={snapshot.salesByCategory.reason ?? 'Catalog & Order modules (M02/M07) are not yet populated.'}
          icon={<BarChart3 className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'chart_order_status':
      return snapshot.orderStatus.status === 'available' ? (
        <SegmentedDonutChart
          title="Order Status"
          centerValue={snapshot.orderStatus.centerValue}
          centerLabel={snapshot.orderStatus.centerLabel}
          segments={snapshot.orderStatus.segments}
        />
      ) : (
        <UnavailableCard
          title="Order Status"
          reason={snapshot.orderStatus.reason ?? 'Order lifecycle records will appear once M07 is active.'}
          icon={<ShoppingBag className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'chart_revenue_trend':
      return snapshot.revenueTrend.status === 'available' ? (
        <SmoothLineChart
          title="Revenue Trend"
          labels={snapshot.revenueTrend.labels}
          primarySeriesName={snapshot.revenueTrend.primarySeriesName}
          primarySeries={snapshot.revenueTrend.primarySeries}
          secondarySeriesName={snapshot.revenueTrend.secondarySeriesName}
          secondarySeries={snapshot.revenueTrend.secondarySeries}
          primaryStatLabel={snapshot.revenueTrend.primaryStatLabel}
          primaryStatValue={snapshot.revenueTrend.primaryStatValue}
          primaryTrend={snapshot.revenueTrend.primaryTrend}
          secondaryStatLabel={snapshot.revenueTrend.secondaryStatLabel}
          secondaryStatValue={snapshot.revenueTrend.secondaryStatValue}
          secondaryTrend={snapshot.revenueTrend.secondaryTrend}
          periodLabel={snapshot.periodLabel}
        />
      ) : (
        <UnavailableCard
          title="Revenue Trend"
          reason={snapshot.revenueTrend.reason ?? 'Financial time-series require committed Orders & Finance records.'}
          icon={<DollarSign className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'widget_recent_orders':
      return snapshot.recentOrders.status === 'available' ? (
        <DataTable
          data={snapshot.recentOrders.rows}
          columns={ORDER_COLUMNS}
          searchPlaceholder="Search orders or cities..."
          searchKeys={['orderNumber', 'customer', 'city']}
          onExportCsv={onRequestExport}
        />
      ) : (
        <UnavailableCard
          title="Recent Orders"
          reason={snapshot.recentOrders.reason ?? 'Order Management module (M07) is not yet enabled.'}
          icon={<ShoppingBag className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'widget_top_products':
      return snapshot.topProducts.status === 'available' ? (
        <div className="admin-card flex h-full flex-col justify-between p-[22px]">
          <div>
            <h2 className="text-[16px] font-medium text-[var(--admin-text-primary)]">
              Top Selling Products
            </h2>
            <p className="mt-0.5 text-[12px] text-[var(--admin-text-muted)]">
              Ranked by revenue
            </p>
            <div className="mt-4 divide-y divide-[var(--admin-divider)]">
              {snapshot.topProducts.items.map((p) => (
                <div key={p.sku} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-medium text-[var(--admin-text-primary)]">
                      {p.name}
                    </div>
                    <div className="text-[11.5px] text-[var(--admin-text-muted)]">
                      {p.sku} · {p.units} sold · {p.stock} left
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="admin-tabular text-[13px] font-medium">{p.revenue}</div>
                    <div
                      className={`admin-tabular text-[11px] font-medium ${
                        p.trend >= 0 ? 'text-[var(--admin-green-dark)]' : 'text-[var(--admin-red-dark)]'
                      }`}
                    >
                      {p.trend >= 0 ? `↑ ${p.trend}%` : `↓ ${Math.abs(p.trend)}%`}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <UnavailableCard
          title="Top Selling Products"
          reason={snapshot.topProducts.reason ?? 'Requires M02 Product Management & M07 Order items.'}
          icon={<Package className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'widget_inventory_health':
      return snapshot.inventoryHealth.status === 'available' ? (
        <div className="admin-card p-[22px]">
          <h2 className="text-[16px] font-medium">Inventory Health</h2>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-[var(--admin-surface-secondary)] p-3">
              <div className="admin-tabular text-[22px] font-medium text-[var(--admin-green-dark)]">
                {snapshot.inventoryHealth.inStock}
              </div>
              <div className="text-[11px] text-[var(--admin-text-muted)]">In Stock</div>
            </div>
            <div className="rounded-xl bg-[var(--admin-surface-secondary)] p-3">
              <div className="admin-tabular text-[22px] font-medium text-[var(--admin-orange)]">
                {snapshot.inventoryHealth.lowStock}
              </div>
              <div className="text-[11px] text-[var(--admin-text-muted)]">Low Stock</div>
            </div>
            <div className="rounded-xl bg-[var(--admin-surface-secondary)] p-3">
              <div className="admin-tabular text-[22px] font-medium text-[var(--admin-red-dark)]">
                {snapshot.inventoryHealth.outOfStock}
              </div>
              <div className="text-[11px] text-[var(--admin-text-muted)]">Out of Stock</div>
            </div>
          </div>
        </div>
      ) : (
        <UnavailableCard
          title="Inventory Health"
          reason={snapshot.inventoryHealth.reason ?? 'Requires M05 Inventory Management.'}
          icon={<Package className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'chart_customer_growth':
      return snapshot.customerGrowth.status === 'available' ? (
        <SmoothLineChart
          title="Customer Growth"
          labels={snapshot.customerGrowth.labels}
          primarySeriesName="New"
          primarySeries={snapshot.customerGrowth.newCustomers}
          secondarySeriesName="Returning"
          secondarySeries={snapshot.customerGrowth.returningCustomers}
          primaryStatLabel="New customers"
          primaryStatValue={String(snapshot.customerGrowth.newCustomers.at(-1) ?? 0)}
          primaryTrend={12}
          secondaryStatLabel="Returning"
          secondaryStatValue={String(snapshot.customerGrowth.returningCustomers.at(-1) ?? 0)}
          secondaryTrend={8}
          periodLabel={snapshot.periodLabel}
        />
      ) : (
        <UnavailableCard
          title="Customer Growth"
          reason={snapshot.customerGrowth.reason ?? 'Customer cohort data populates as registrations grow.'}
          icon={<UserPlus className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'chart_conversion_funnel':
      return snapshot.conversionFunnel.status === 'available' ? (
        <div className="admin-card p-[22px]">
          <h2 className="text-[16px] font-medium">Conversion Funnel</h2>
          <div className="mt-4 space-y-2.5">
            {snapshot.conversionFunnel.steps.map((s) => (
              <div key={s.label} className="flex items-center justify-between text-[13px]">
                <span className="text-[var(--admin-text-secondary)]">{s.label}</span>
                <span className="admin-tabular font-medium">
                  {s.count.toLocaleString()} ({s.rate})
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <UnavailableCard
          title="Conversion Funnel"
          reason={snapshot.conversionFunnel.reason ?? 'Requires storefront telemetry & checkout events.'}
          icon={<Filter className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'chart_geo_sales':
      return snapshot.geoSales.status === 'available' ? (
        <div className="admin-card p-[22px]">
          <h2 className="text-[16px] font-medium">Geographical Sales</h2>
          <div className="mt-4 space-y-2.5">
            {snapshot.geoSales.cities.map((c) => (
              <div key={c.city} className="flex items-center justify-between text-[13px]">
                <span className="font-medium">{c.city}</span>
                <span className="admin-tabular text-[12px] text-[var(--admin-text-secondary)]">
                  {c.orders} orders · {c.revenue} ({c.share}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <UnavailableCard
          title="Geographical Sales"
          reason={snapshot.geoSales.reason ?? 'Requires order shipping addresses.'}
          icon={<MapPin className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'chart_payment_methods':
      return snapshot.paymentMethods.status === 'available' ? (
        <div className="admin-card p-[22px]">
          <h2 className="text-[16px] font-medium">Payment Methods</h2>
          <div className="mt-4 space-y-2.5">
            {snapshot.paymentMethods.items.map((m) => (
              <div key={m.method} className="space-y-1">
                <div className="flex justify-between text-[12.5px]">
                  <span>{m.method}</span>
                  <span className="admin-tabular font-medium">
                    {m.amount} ({m.share}%)
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[var(--admin-surface-secondary)]">
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${m.share}%`, backgroundColor: m.color }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <UnavailableCard
          title="Payment Method Distribution"
          reason={snapshot.paymentMethods.reason ?? 'Requires M18 Payment transactions.'}
          icon={<CreditCard className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'widget_cod_settlements':
      return snapshot.codSettlements.status === 'available' ? (
        <div className="admin-card p-[22px]">
          <h2 className="text-[16px] font-medium">COD Settlements</h2>
          <div className="mt-4 space-y-2.5 text-[13px]">
            <div className="flex justify-between">
              <span className="text-[var(--admin-text-secondary)]">Pending</span>
              <span className="admin-tabular font-medium">{snapshot.codSettlements.pendingAmount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--admin-text-secondary)]">Settled</span>
              <span className="admin-tabular font-medium text-[var(--admin-green-dark)]">
                {snapshot.codSettlements.settledAmount}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--admin-text-secondary)]">Overdue</span>
              <span className="admin-tabular font-medium text-[var(--admin-red-dark)]">
                {snapshot.codSettlements.overdueAmount}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <UnavailableCard
          title="COD Settlements"
          reason={snapshot.codSettlements.reason ?? 'Requires M18 Payments & Courier reconciliation.'}
          icon={<Wallet className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'widget_courier_perf':
      return snapshot.courierPerf.status === 'available' ? (
        <div className="admin-card p-[22px]">
          <h2 className="text-[16px] font-medium">Courier Performance</h2>
          <div className="mt-4 divide-y divide-[var(--admin-divider)]">
            {snapshot.courierPerf.couriers.map((c) => (
              <div key={c.name} className="flex items-center justify-between py-2.5 text-[13px]">
                <span className="font-medium">{c.name}</span>
                <span className="admin-tabular text-[12px] text-[var(--admin-text-secondary)]">
                  {c.onTimeRate}% on-time · {c.rtoRate}% RTO · {c.shipments} shipments
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <UnavailableCard
          title="Courier Performance"
          reason={snapshot.courierPerf.reason ?? 'Requires M08 Shipping & Carrier integrations.'}
          icon={<Truck className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'widget_returns_analysis':
      return snapshot.returnsAnalysis.status === 'available' ? (
        <div className="admin-card p-[22px]">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-medium">Returns Analysis</h2>
            <StatusBadge label={`${snapshot.returnsAnalysis.returnRate}% rate`} tone="yellow" />
          </div>
          <div className="mt-4 space-y-2 text-[13px]">
            {snapshot.returnsAnalysis.reasons.map((r) => (
              <div key={r.reason} className="flex justify-between">
                <span>{r.reason}</span>
                <span className="admin-tabular font-medium">
                  {r.count} ({r.share}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <UnavailableCard
          title="Returns Analysis"
          reason={snapshot.returnsAnalysis.reason ?? 'Requires M09 Returns & RMA records.'}
          icon={<RotateCcw className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'widget_size_perf':
      return snapshot.sizePerf.status === 'available' ? (
        <div className="admin-card p-[22px]">
          <h2 className="text-[16px] font-medium">Size Performance</h2>
          <div className="mt-4 space-y-2.5">
            {snapshot.sizePerf.items.map((s) => (
              <div key={s.size} className="flex items-center justify-between text-[12.5px]">
                <span className="w-10 font-mono font-medium">{s.size}</span>
                <div className="mx-3 h-2 flex-1 overflow-hidden rounded-full bg-[var(--admin-surface-secondary)]">
                  <div
                    className="h-full rounded-full bg-[#2878ff]"
                    style={{ width: `${Math.min(100, Math.round((s.sold / 180) * 100))}%` }}
                  />
                </div>
                <span className="admin-tabular text-[var(--admin-text-secondary)]">
                  {s.sold} sold · {s.returnRate} ret
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <UnavailableCard
          title="Size Performance"
          reason={snapshot.sizePerf.reason ?? 'Requires M03 Variant sales.'}
          icon={<Ruler className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'widget_color_perf':
      return snapshot.colorPerf.status === 'available' ? (
        <div className="admin-card p-[22px]">
          <h2 className="text-[16px] font-medium">Color Performance</h2>
          <div className="mt-4 space-y-3">
            {snapshot.colorPerf.items.map((c) => (
              <div key={c.name} className="flex items-center justify-between text-[13px]">
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-4 w-4 rounded-full border border-black/10"
                    style={{ backgroundColor: c.hex }}
                  />
                  <span className="font-medium">{c.name}</span>
                </div>
                <span className="admin-tabular text-[12px] text-[var(--admin-text-secondary)]">
                  {c.units} units · {c.share}%
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <UnavailableCard
          title="Color Performance"
          reason={snapshot.colorPerf.reason ?? 'Requires M03 Variant sales.'}
          icon={<Palette className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'widget_collections':
      return snapshot.collections.status === 'available' ? (
        <div className="admin-card p-[22px]">
          <h2 className="text-[16px] font-medium">Collection Performance</h2>
          <div className="mt-4 divide-y divide-[var(--admin-divider)]">
            {snapshot.collections.items.map((col) => (
              <div key={col.name} className="py-3">
                <div className="flex items-center justify-between text-[13.5px]">
                  <span className="font-medium">{col.name}</span>
                  <span className="admin-tabular font-medium">{col.revenue}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11.5px] text-[var(--admin-text-muted)]">
                  <span>
                    {col.products} items · {col.sold} sold
                  </span>
                  <span className="text-[var(--admin-green-dark)]">{col.sellThrough}% sell-through</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <UnavailableCard
          title="Collection Performance"
          reason={snapshot.collections.reason ?? 'Requires M04 Collections catalog data.'}
          icon={<Layers className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'widget_inventory_aging':
      return snapshot.inventoryAging.status === 'available' ? (
        <div className="admin-card p-[22px]">
          <h2 className="text-[16px] font-medium">Inventory Aging</h2>
          <div className="mt-4 space-y-2.5">
            {snapshot.inventoryAging.buckets.map((b) => (
              <div key={b.bucket} className="flex items-center justify-between text-[13px]">
                <span className="font-medium">{b.bucket}</span>
                <span className="admin-tabular text-[12px] text-[var(--admin-text-secondary)]">
                  {b.units} units · {b.value} ({b.percent}%)
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <UnavailableCard
          title="Inventory Aging"
          reason={snapshot.inventoryAging.reason ?? 'Requires M05 Warehouse stock history.'}
          icon={<Clock className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'widget_product_spotlight':
      return snapshot.productSpotlight.status === 'available' && snapshot.productSpotlight.item ? (
        <div className="admin-card p-[22px]">
          <div className="flex items-center justify-between">
            <h2 className="text-[16px] font-medium">Product Spotlight</h2>
            <StatusBadge label="Top Performer" tone="green" />
          </div>
          <div className="mt-4 space-y-1.5">
            <div className="text-[18px] font-medium text-[var(--admin-text-primary)]">
              {snapshot.productSpotlight.item.name}
            </div>
            <div className="text-[12px] text-[var(--admin-text-muted)]">
              {snapshot.productSpotlight.item.sku} · {snapshot.productSpotlight.item.collection}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 pt-2 text-[12.5px]">
              <div className="rounded-xl bg-[var(--admin-surface-secondary)] p-2.5">
                <div className="text-[var(--admin-text-muted)]">Price</div>
                <div className="admin-tabular font-medium">{snapshot.productSpotlight.item.price}</div>
              </div>
              <div className="rounded-xl bg-[var(--admin-surface-secondary)] p-2.5">
                <div className="text-[var(--admin-text-muted)]">Sell-through</div>
                <div className="admin-tabular font-medium">{snapshot.productSpotlight.item.sellThrough}%</div>
              </div>
              <div className="rounded-xl bg-[var(--admin-surface-secondary)] p-2.5">
                <div className="text-[var(--admin-text-muted)]">Rating</div>
                <div className="admin-tabular font-medium">{snapshot.productSpotlight.item.rating}</div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <UnavailableCard
          title="Interactive Product Spotlight"
          reason={snapshot.productSpotlight.reason ?? 'Requires M02 Product Management.'}
          icon={<Package className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    case 'widget_business_alerts':
      return (
        <div className="admin-card p-[22px]">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <MetricIcon icon={AlertTriangle} accent="orange" className="h-9 w-9" />
              <div>
                <h2 className="text-[15.5px] font-medium text-[var(--admin-text-primary)]">
                  Live Business & Security Alerts
                </h2>
                <p className="text-[12px] text-[var(--admin-text-muted)]">
                  Authoritative events from MySQL audit & security logs
                </p>
              </div>
            </div>
            <Link
              href="/admin/security/events"
              className="rounded-full bg-[var(--admin-surface-secondary)] px-3 py-1 text-[12px] font-medium text-[var(--admin-text-primary)] hover:bg-[var(--admin-surface-hover)]"
            >
              View all
            </Link>
          </div>

          {snapshot.alerts.length === 0 ? (
            <EmptyState
              title="No active alerts"
              description="Your platform is healthy. New security or operational alerts will stream here in real time."
            />
          ) : (
            <div className="divide-y divide-[var(--admin-divider)]">
              {snapshot.alerts.map((alert) => (
                <div
                  key={alert.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-[13px]"
                >
                  <div>
                    <span className="font-medium text-[var(--admin-text-primary)]">{alert.title}</span>
                    <span className="ml-2 text-[var(--admin-text-secondary)]">{alert.description}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      label={alert.severity}
                      tone={alert.severity === 'CRITICAL' ? 'red' : alert.severity === 'WARN' ? 'orange' : 'blue'}
                    />
                    <span className="text-[11.5px] text-[var(--admin-text-muted)]">
                      {new Date(alert.timestamp).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );

    case 'widget_ai_insights':
      return snapshot.aiInsights.status === 'available' ? (
        <div className="admin-card p-[22px]">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--admin-purple)]" />
            <h2 className="text-[16px] font-medium">AI Business Insights</h2>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {snapshot.aiInsights.items.map((ins) => (
              <div key={ins.id} className="rounded-2xl border border-[var(--admin-border)] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-medium">{ins.title}</span>
                  <StatusBadge
                    label={ins.impact}
                    tone={ins.impact === 'high' ? 'red' : ins.impact === 'medium' ? 'yellow' : 'blue'}
                  />
                </div>
                <p className="mt-1.5 text-[12px] text-[var(--admin-text-secondary)]">{ins.summary}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <UnavailableCard
          title="AI Business Insights"
          reason={snapshot.aiInsights.reason ?? 'AI service recommendations will appear once sales history exists.'}
          icon={<Sparkles className="h-5 w-5" />}
          showPreviewCta={showPreviewCta}
        />
      );

    default:
      return null;
  }
}
