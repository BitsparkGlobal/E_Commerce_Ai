'use client';

import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { dashboardApi, dashboardKeys } from '@/features/admin/dashboard/api/dashboard.api';
import { ExecutiveDashboard } from '@/features/admin/dashboard/components/ExecutiveDashboard';
import {
  DEFAULT_TIMEZONE,
  resolveDateRange,
  type DateRangePresetKey,
} from '@/features/admin/dashboard/config/date-ranges';
import { buildDevPreviewSnapshot } from '@/features/admin/dashboard/fixtures/dev-preview.fixtures';
import { aggregateSampleSnapshot } from '@/features/admin/dashboard/fixtures/sample-ledger';
import type { DashboardDataSnapshot } from '@/features/admin/dashboard/types/dashboard.types';

/**
 * Pure, strictly typed live snapshot constructor — NEVER spreads or inherits
 * any sample fixture values, and guarantees every widget key is defined.
 */
function buildCleanLiveSnapshot(
  preset: DateRangePresetKey,
  overview: Awaited<ReturnType<typeof dashboardApi.getOverview>> | undefined,
  hasError: boolean,
): DashboardDataSnapshot {
  const currency = overview?.currency ?? 'PKR';
  const fallbackStatus: DashboardDataSnapshot['kpis']['totalRevenue']['status'] = hasError
    ? 'stale'
    : 'unavailable';
  const fallbackReason = hasError
    ? 'Live dashboard API request failed.'
    : overview
      ? 'No recorded transactions in this period.'
      : 'Loading live data…';

  return {
    mode: 'live',
    generatedAt: overview?.generatedAt ?? new Date().toISOString(),
    timezone: overview?.timezone ?? DEFAULT_TIMEZONE,
    currency,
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
        currency,
        status:
          (overview?.kpis.totalRevenue.status as DashboardDataSnapshot['kpis']['totalRevenue']['status']) ??
          fallbackStatus,
        reason: overview?.kpis.totalRevenue.reason ?? fallbackReason,
      },
      totalOrders: {
        metric: 'totalOrders',
        value: overview?.kpis.totalOrders.value ?? null,
        previousValue: null,
        growthRate: overview?.kpis.totalOrders.growthRate ?? null,
        status:
          (overview?.kpis.totalOrders.status as DashboardDataSnapshot['kpis']['totalOrders']['status']) ??
          fallbackStatus,
        reason: overview?.kpis.totalOrders.reason ?? fallbackReason,
      },
      totalCustomers: {
        metric: 'totalCustomers',
        value: overview?.kpis.totalCustomers.value ?? '0',
        previousValue: null,
        growthRate: overview?.kpis.totalCustomers.growthRate ?? null,
        status:
          (overview?.kpis.totalCustomers.status as DashboardDataSnapshot['kpis']['totalCustomers']['status']) ??
          'empty',
      },
      grossProfit: {
        metric: 'grossProfit',
        value: overview?.kpis.grossProfit.value ?? null,
        previousValue: null,
        growthRate: overview?.kpis.grossProfit.growthRate ?? null,
        currency,
        status:
          (overview?.kpis.grossProfit.status as DashboardDataSnapshot['kpis']['grossProfit']['status']) ??
          fallbackStatus,
        reason: overview?.kpis.grossProfit.reason ?? fallbackReason,
      },
      netProfit: {
        metric: 'netProfit',
        value: null,
        previousValue: null,
        growthRate: null,
        currency,
        status: 'unavailable',
        reason: 'Operating expense ledger not yet connected.',
      },
    },
    salesByCategory: {
      status: 'unavailable',
      reason: overview?.charts?.salesByCategory?.reason ?? 'Awaiting live sales aggregation endpoint.',
      headlineValue: '—',
      headlineLabel: 'Pending module',
      items: [],
    },
    orderStatus: {
      status: 'unavailable',
      reason: overview?.charts?.orderStatus?.reason ?? 'Awaiting live order breakdown endpoint.',
      centerValue: '0',
      centerLabel: 'orders',
      segments: [],
    },
    revenueTrend: {
      status: 'unavailable',
      reason: overview?.charts?.revenueTrend?.reason ?? 'Awaiting live trend series endpoint.',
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
    recentOrders: { status: 'unavailable', reason: fallbackReason, rows: [] },
    topProducts: { status: 'unavailable', reason: fallbackReason, items: [] },
    inventoryHealth: { status: 'unavailable', reason: fallbackReason, inStock: 0, lowStock: 0, outOfStock: 0, turnoverDays: null },
    customerGrowth: { status: 'unavailable', reason: fallbackReason, labels: [], newCustomers: [], returningCustomers: [] },
    conversionFunnel: { status: 'unavailable', reason: fallbackReason, steps: [] },
    geoSales: { status: 'unavailable', reason: fallbackReason, cities: [] },
    paymentMethods: { status: 'unavailable', reason: fallbackReason, items: [] },
    codSettlements: { status: 'unavailable', reason: fallbackReason, pendingAmount: null, settledAmount: null, overdueAmount: null },
    courierPerf: { status: 'unavailable', reason: fallbackReason, couriers: [] },
    returnsAnalysis: { status: 'unavailable', reason: fallbackReason, returnRate: null, reasons: [] },
    sizePerf: { status: 'unavailable', reason: fallbackReason, items: [] },
    colorPerf: { status: 'unavailable', reason: fallbackReason, items: [] },
    collections: { status: 'unavailable', reason: fallbackReason, items: [] },
    inventoryAging: { status: 'unavailable', reason: fallbackReason, buckets: [] },
    productSpotlight: { status: 'unavailable', reason: fallbackReason, item: null },
    alerts: overview?.alerts ?? [],
    aiInsights: { status: 'unavailable', reason: fallbackReason, items: [] },
  };
}

export function DashboardDevPreviewClient() {
  const [preset, setPreset] = useState<DateRangePresetKey>('last_30_days');
  const [dataSource, setDataSource] = useState<'sample' | 'live'>('sample');
  const range = resolveDateRange(preset);

  const { data: liveOverview, isFetching, isError, refetch } = useQuery({
    queryKey: dashboardKeys.overview({ ...range, timezone: DEFAULT_TIMEZONE }),
    queryFn: () => dashboardApi.getOverview({ ...range, timezone: DEFAULT_TIMEZONE }),
    enabled: dataSource === 'live',
    staleTime: 20_000,
  });

  const snapshot = useMemo<DashboardDataSnapshot>(() => {
    if (dataSource === 'sample') {
      const baseSample = buildDevPreviewSnapshot(preset);
      return aggregateSampleSnapshot(preset, baseSample);
    }
    return buildCleanLiveSnapshot(preset, liveOverview, isError);
  }, [dataSource, preset, liveOverview, isError]);

  return (
    <div className="space-y-3">
      <div className="flex justify-end">
        <div className="inline-flex rounded-full border border-[var(--admin-border)] bg-white p-0.5 text-[11.5px] shadow-sm">
          <button
            type="button"
            onClick={() => setDataSource('sample')}
            className={`cursor-pointer rounded-full px-3 py-1 font-medium transition ${
              dataSource === 'sample' ? 'bg-[#202024] text-white' : 'text-[var(--admin-text-secondary)]'
            }`}
          >
            Sample Data
          </button>
          <button
            type="button"
            onClick={() => setDataSource('live')}
            className={`cursor-pointer rounded-full px-3 py-1 font-medium transition ${
              dataSource === 'live' ? 'bg-[#202024] text-white' : 'text-[var(--admin-text-secondary)]'
            }`}
          >
            Live Data
          </button>
        </div>
      </div>

      <ExecutiveDashboard
        snapshot={snapshot}
        preset={preset}
        onPresetChange={setPreset}
        isFetching={isFetching}
        onRefresh={dataSource === 'live' ? () => void refetch() : undefined}
        permissions={['platform:manage:all']}
      />
    </div>
  );
}
