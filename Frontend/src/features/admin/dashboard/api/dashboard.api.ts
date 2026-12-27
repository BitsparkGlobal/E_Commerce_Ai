import { apiClient } from '@/services/api-client';
import type { WidgetHeight, WidgetSpan } from '../types/dashboard.types';

export interface DashboardQueryParams {
  startDate?: string;
  endDate?: string;
  timezone?: string;
  storeId?: string;
  currency?: string;
  interval?: 'hourly' | 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
}

export interface DashboardOverviewResponse {
  generatedAt: string;
  timezone: string;
  currency: string;
  period: { startDate: string; endDate: string };
  dataMode: 'live-foundation';
  kpis: {
    totalRevenue: { metric: string; value: string | null; growthRate: number | null; currency?: string; status: string; reason?: string };
    totalOrders: { metric: string; value: string | null; growthRate: number | null; status: string; reason?: string };
    totalCustomers: { metric: string; value: string | null; growthRate: number | null; status: string; newLast30Days?: number };
    grossProfit: { metric: string; value: string | null; growthRate: number | null; currency?: string; status: string; reason?: string };
  };
  liveFoundation: {
    registeredCustomers: number;
    activeSessions: number;
    activeStores: number;
    unreadNotifications: number;
  };
  charts: {
    salesByCategory: { status: string; reason?: string; items: unknown[] };
    orderStatus: { status: string; reason?: string; total: number; segments: unknown[] };
    revenueTrend: { status: string; reason?: string; points: unknown[] };
  };
  alerts: Array<{
    id: string;
    severity: string;
    title: string;
    description: string;
    timestamp: string;
    href: string;
  }>;
}

export interface DashboardLayoutPayload {
  version?: number;
  visibleWidgets: string[];
  widgetOrder: string[];
  widgetSpans?: Record<string, WidgetSpan>;
  widgetHeights?: Record<string, WidgetHeight>;
  defaultDateRange?: string;
}

export const dashboardKeys = {
  all: ['admin', 'dashboard'] as const,
  overview: (params?: DashboardQueryParams) => ['admin', 'dashboard', 'overview', params ?? {}] as const,
  layout: () => ['admin', 'dashboard', 'layout'] as const,
  presets: () => ['admin', 'dashboard', 'filter-presets'] as const,
};

function unwrap<T>(payload: unknown): T {
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as { data: T }).data;
  }
  return payload as T;
}

export const dashboardApi = {
  getOverview: async (params?: DashboardQueryParams): Promise<DashboardOverviewResponse> => {
    const res = await apiClient.get('/admin/dashboard/overview', { params });
    return unwrap<DashboardOverviewResponse>(res.data);
  },

  getLayout: async (): Promise<DashboardLayoutPayload> => {
    const res = await apiClient.get('/admin/dashboard/layout');
    return unwrap<DashboardLayoutPayload>(res.data);
  },

  saveLayout: async (payload: DashboardLayoutPayload) => {
    const res = await apiClient.put('/admin/dashboard/layout', payload);
    return unwrap<DashboardLayoutPayload>(res.data);
  },

  resetLayout: async () => {
    const res = await apiClient.post('/admin/dashboard/layout/reset', {});
    return unwrap<DashboardLayoutPayload>(res.data);
  },

  exportReport: async (params: {
    format: 'csv' | 'xlsx' | 'pdf';
    startDate?: string;
    endDate?: string;
    storeId?: string;
  }) => {
    const res = await apiClient.post('/admin/dashboard/export', params, {
      responseType: 'blob',
    });
    const mimeMap = {
      csv: 'text/csv',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      pdf: 'application/pdf',
    };
    const blob = new Blob([res.data], { type: mimeMap[params.format] });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forme-dashboard.${params.format}`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
