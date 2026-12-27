'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { adminApi } from '@/features/admin/api/admin.api';
import { adminQueryKeys } from '@/features/admin/api/query-keys';
import { dashboardApi, dashboardKeys } from '@/features/admin/dashboard/api/dashboard.api';
import { ExecutiveDashboard } from '@/features/admin/dashboard/components/ExecutiveDashboard';
import {
  DEFAULT_TIMEZONE,
  resolveDateRange,
  type DateRangePresetKey,
} from '@/features/admin/dashboard/config/date-ranges';
import { useDashboardRealtime } from '@/features/admin/dashboard/hooks/useDashboardRealtime';
import type {
  DashboardDataSnapshot,
  DashboardLayoutConfig,
} from '@/features/admin/dashboard/types/dashboard.types';
import { useAdminUIStore } from '@/stores/admin-ui.store';

export default function AdminDashboardPage() {
  const qc = useQueryClient();
  const activeStoreId = useAdminUIStore((s) => s.activeStoreId);
  const [preset, setPreset] = useState<DateRangePresetKey>('last_30_days');

  const range = resolveDateRange(preset);
  const { status: realtimeStatus } = useDashboardRealtime(true);

  const { data: bootstrap } = useQuery({
    queryKey: adminQueryKeys.bootstrap(),
    queryFn: adminApi.bootstrap,
    staleTime: 60_000,
  });

  const {
    data: overview,
    isLoading,
    isFetching,
  } = useQuery({
    queryKey: dashboardKeys.overview({
      ...range,
      timezone: DEFAULT_TIMEZONE,
      storeId: activeStoreId ?? undefined,
    }),
    queryFn: () =>
      dashboardApi.getOverview({
        ...range,
        timezone: DEFAULT_TIMEZONE,
        storeId: activeStoreId ?? undefined,
      }),
    staleTime: 20_000,
  });

  const { data: layout } = useQuery({
    queryKey: dashboardKeys.layout(),
    queryFn: dashboardApi.getLayout,
    staleTime: 60_000,
  });

  const snapshot = useMemo<DashboardDataSnapshot>(
    () => ({
      mode: 'live',
      generatedAt: overview?.generatedAt ?? new Date().toISOString(),
      timezone: overview?.timezone ?? DEFAULT_TIMEZONE,
      currency: overview?.currency ?? 'PKR',
      periodLabel: preset.replace(/_/g, ' '),
      liveFoundation: overview?.liveFoundation ?? {
        registeredCustomers: 0,
        activeSessions: 0,
        activeStores: 0,
        unreadNotifications: 0,
      },
      kpis: {
        totalRevenue: {
          metric: 'totalRevenue',
          value: overview?.kpis.totalRevenue.value ?? null,
          previousValue: null,
          growthRate: overview?.kpis.totalRevenue.growthRate ?? null,
          currency: overview?.currency ?? 'PKR',
          status: (overview?.kpis.totalRevenue.status as DashboardDataSnapshot['kpis']['totalRevenue']['status']) ?? 'unavailable',
          reason: overview?.kpis.totalRevenue.reason,
        },
        totalOrders: {
          metric: 'totalOrders',
          value: overview?.kpis.totalOrders.value ?? null,
          previousValue: null,
          growthRate: overview?.kpis.totalOrders.growthRate ?? null,
          status: (overview?.kpis.totalOrders.status as DashboardDataSnapshot['kpis']['totalOrders']['status']) ?? 'unavailable',
          reason: overview?.kpis.totalOrders.reason,
        },
        totalCustomers: {
          metric: 'totalCustomers',
          value: overview?.kpis.totalCustomers.value ?? '0',
          previousValue: null,
          growthRate: overview?.kpis.totalCustomers.growthRate ?? null,
          status: (overview?.kpis.totalCustomers.status as DashboardDataSnapshot['kpis']['totalCustomers']['status']) ?? 'empty',
        },
        grossProfit: {
          metric: 'grossProfit',
          value: overview?.kpis.grossProfit.value ?? null,
          previousValue: null,
          growthRate: overview?.kpis.grossProfit.growthRate ?? null,
          currency: overview?.currency ?? 'PKR',
          status: 'unavailable',
          reason: overview?.kpis.grossProfit.reason,
        },
        netProfit: {
          metric: 'netProfit',
          value: null,
          previousValue: null,
          growthRate: null,
          currency: overview?.currency ?? 'PKR',
          status: 'unavailable',
          reason: 'Requires complete Finance ledger (M17).',
        },
      },
      salesByCategory: {
        status: 'unavailable',
        reason: overview?.charts.salesByCategory.reason ?? 'Catalog & Order modules (M02/M07) are not yet populated.',
        headlineValue: '—',
        headlineLabel: 'Pending module',
        items: [],
      },
      orderStatus: {
        status: 'unavailable',
        reason: overview?.charts.orderStatus.reason ?? 'Order Management module (M07) is not yet enabled.',
        centerValue: '0',
        centerLabel: 'orders',
        segments: [],
      },
      revenueTrend: {
        status: 'unavailable',
        reason: overview?.charts.revenueTrend.reason ?? 'Finance & Order modules (M07/M17) are not yet enabled.',
        labels: [],
        primarySeriesName: 'Revenue',
        primarySeries: [],
        secondarySeriesName: 'Gross profit',
        secondarySeries: [],
        primaryStatLabel: 'Revenue',
        primaryStatValue: '—',
        secondaryStatLabel: 'Gross profit',
        secondaryStatValue: '—',
      },
      recentOrders: { status: 'unavailable', rows: [] },
      topProducts: { status: 'unavailable', items: [] },
      inventoryHealth: { status: 'unavailable', inStock: 0, lowStock: 0, outOfStock: 0, turnoverDays: null },
      customerGrowth: { status: 'unavailable', labels: [], newCustomers: [], returningCustomers: [] },
      conversionFunnel: { status: 'unavailable', steps: [] },
      geoSales: { status: 'unavailable', cities: [] },
      paymentMethods: { status: 'unavailable', items: [] },
      codSettlements: { status: 'unavailable', pendingAmount: null, settledAmount: null, overdueAmount: null },
      courierPerf: { status: 'unavailable', couriers: [] },
      returnsAnalysis: { status: 'unavailable', returnRate: null, reasons: [] },
      sizePerf: { status: 'unavailable', items: [] },
      colorPerf: { status: 'unavailable', items: [] },
      collections: { status: 'unavailable', items: [] },
      inventoryAging: { status: 'unavailable', buckets: [] },
      productSpotlight: { status: 'unavailable', item: null },
      alerts: overview?.alerts ?? [],
      aiInsights: { status: 'unavailable', items: [] },
    }),
    [overview, preset],
  );

  const handleRefresh = async () => {
    await qc.invalidateQueries({ queryKey: dashboardKeys.all });
    toast.success('Dashboard refreshed.');
  };

  const handleSaveLayout = async (next: DashboardLayoutConfig) => {
    await dashboardApi.saveLayout(next);
    await qc.invalidateQueries({ queryKey: dashboardKeys.layout() });
  };

  const handleResetLayout = async () => {
    await dashboardApi.resetLayout();
    await qc.invalidateQueries({ queryKey: dashboardKeys.layout() });
  };

  return (
    <ExecutiveDashboard
      snapshot={snapshot}
      isLoading={isLoading}
      isFetching={isFetching}
      preset={preset}
      onPresetChange={setPreset}
      onRefresh={handleRefresh}
      realtimeStatus={realtimeStatus}
      permissions={bootstrap?.admin.permissions ?? []}
      initialLayout={layout}
      onSaveLayout={handleSaveLayout}
      onResetLayout={handleResetLayout}
      storeId={activeStoreId ?? undefined}
      startDate={range.startDate}
      endDate={range.endDate}
    />
  );
}
