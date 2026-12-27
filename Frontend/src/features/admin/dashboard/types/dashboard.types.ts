export type WidgetAvailability =
  | 'available'
  | 'empty'
  | 'unavailable'
  | 'restricted'
  | 'partial'
  | 'stale';

export type WidgetCategory =
  | 'overview'
  | 'sales'
  | 'customers'
  | 'inventory'
  | 'finance'
  | 'fashion'
  | 'logistics'
  | 'intelligence';

export type WidgetSpan = 4 | 6 | 8 | 12;
export type WidgetHeight = 'compact' | 'standard' | 'tall';

export interface DashboardWidgetLayoutItem {
  id: string;
  span: WidgetSpan;
  height: WidgetHeight;
  visible: boolean;
}

export interface DashboardLayoutConfig {
  version: number;
  visibleWidgets: string[];
  widgetOrder: string[];
  widgetSpans: Record<string, WidgetSpan>;
  widgetHeights: Record<string, WidgetHeight>;
  defaultDateRange?: string;
}

export interface DashboardKpiValue {
  metric: string;
  value: string | null;
  previousValue: string | null;
  growthRate: number | null;
  currency?: string;
  status: WidgetAvailability;
  reason?: string;
  subtitle?: string;
  periodLabel?: string;
}

export interface DashboardCategoryBar {
  label: string;
  value: number;
  countLabel: string;
  percent: number;
  color: 'pink' | 'blue' | 'green';
}

export interface DashboardDonutSegment {
  label: string;
  value: number;
  total: number;
  color: string;
}

export interface DashboardOrderRow {
  id: string;
  orderNumber: string;
  customer: string;
  city: string;
  date: string;
  paymentMethod: string;
  paymentStatus: 'Paid' | 'Pending' | 'Refunded';
  fulfillmentStatus: 'Delivered' | 'Shipped' | 'Processing' | 'Cancelled';
  total: string;
}

export interface DashboardTopProduct {
  name: string;
  sku: string;
  category: string;
  units: number;
  stock: number;
  revenue: string;
  trend: number;
}

export interface DashboardAlertItem {
  id: string;
  severity: 'INFO' | 'WARN' | 'CRITICAL' | string;
  title: string;
  description: string;
  timestamp: string;
  href?: string;
}

export interface DashboardDataSnapshot {
  mode: 'live' | 'preview';
  generatedAt: string;
  timezone: string;
  currency: string;
  periodLabel: string;
  liveFoundation: {
    registeredCustomers: number;
    activeSessions: number;
    activeStores: number;
    unreadNotifications: number;
  };
  kpis: {
    totalRevenue: DashboardKpiValue;
    totalOrders: DashboardKpiValue;
    totalCustomers: DashboardKpiValue;
    grossProfit: DashboardKpiValue;
    netProfit: DashboardKpiValue;
  };
  salesByCategory: {
    status: WidgetAvailability;
    reason?: string;
    headlineValue: string;
    headlineLabel: string;
    items: DashboardCategoryBar[];
  };
  orderStatus: {
    status: WidgetAvailability;
    reason?: string;
    centerValue: string;
    centerLabel: string;
    segments: DashboardDonutSegment[];
  };
  revenueTrend: {
    status: WidgetAvailability;
    reason?: string;
    labels: string[];
    primarySeriesName: string;
    primarySeries: number[];
    secondarySeriesName: string;
    secondarySeries: number[];
    primaryStatLabel: string;
    primaryStatValue: string;
    primaryTrend?: number;
    secondaryStatLabel: string;
    secondaryStatValue: string;
    secondaryTrend?: number;
  };
  recentOrders: {
    status: WidgetAvailability;
    reason?: string;
    rows: DashboardOrderRow[];
  };
  topProducts: {
    status: WidgetAvailability;
    reason?: string;
    items: DashboardTopProduct[];
  };
  inventoryHealth: {
    status: WidgetAvailability;
    reason?: string;
    inStock: number;
    lowStock: number;
    outOfStock: number;
    turnoverDays: number | null;
  };
  customerGrowth: {
    status: WidgetAvailability;
    reason?: string;
    labels: string[];
    newCustomers: number[];
    returningCustomers: number[];
  };
  conversionFunnel: {
    status: WidgetAvailability;
    reason?: string;
    steps: Array<{ label: string; count: number; rate: string }>;
  };
  geoSales: {
    status: WidgetAvailability;
    reason?: string;
    cities: Array<{ city: string; orders: number; revenue: string; share: number }>;
  };
  paymentMethods: {
    status: WidgetAvailability;
    reason?: string;
    items: Array<{ method: string; share: number; amount: string; color: string }>;
  };
  codSettlements: {
    status: WidgetAvailability;
    reason?: string;
    pendingAmount: string | null;
    settledAmount: string | null;
    overdueAmount: string | null;
  };
  courierPerf: {
    status: WidgetAvailability;
    reason?: string;
    couriers: Array<{ name: string; onTimeRate: number; rtoRate: number; shipments: number }>;
  };
  returnsAnalysis: {
    status: WidgetAvailability;
    reason?: string;
    returnRate: number | null;
    reasons: Array<{ reason: string; count: number; share: number }>;
  };
  sizePerf: {
    status: WidgetAvailability;
    reason?: string;
    items: Array<{ size: string; sold: number; stock: number; returnRate: string }>;
  };
  colorPerf: {
    status: WidgetAvailability;
    reason?: string;
    items: Array<{ name: string; hex: string; units: number; share: number }>;
  };
  collections: {
    status: WidgetAvailability;
    reason?: string;
    items: Array<{ name: string; products: number; sold: number; revenue: string; sellThrough: number }>;
  };
  inventoryAging: {
    status: WidgetAvailability;
    reason?: string;
    buckets: Array<{ bucket: string; units: number; value: string; percent: number }>;
  };
  productSpotlight: {
    status: WidgetAvailability;
    reason?: string;
    item: {
      name: string;
      sku: string;
      collection: string;
      price: string;
      sellThrough: number;
      stock: number;
      rating: string;
    } | null;
  };
  alerts: DashboardAlertItem[];
  aiInsights: {
    status: WidgetAvailability;
    reason?: string;
    items: Array<{ id: string; title: string; summary: string; impact: 'high' | 'medium' | 'low' }>;
  };
}
