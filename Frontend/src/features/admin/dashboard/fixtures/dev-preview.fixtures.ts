import type {
  DashboardCategoryBar,
  DashboardDataSnapshot,
  DashboardDonutSegment,
  DashboardOrderRow,
} from '../types/dashboard.types';

export type DevOrderRow = DashboardOrderRow;

export const DEV_CATEGORY_BARS: DashboardCategoryBar[] = [
  { label: "Women's", value: 205, countLabel: '205', percent: 87, color: 'pink' },
  { label: "Men's", value: 106, countLabel: '106', percent: 36, color: 'blue' },
  { label: 'Accessories', value: 168, countLabel: '168', percent: 78, color: 'green' },
];

export const DEV_ORDER_SEGMENTS: DashboardDonutSegment[] = [
  { label: 'Completed', value: 215, total: 426, color: '#10b83f' },
  { label: 'Processing', value: 68, total: 426, color: '#ff398b' },
  { label: 'Pending', value: 143, total: 426, color: '#2878ff' },
];

export const DEV_RECENT_ORDERS: DevOrderRow[] = [
  {
    id: 'ord-1',
    orderNumber: 'FRM-20481',
    customer: 'Ayesha Siddiqui',
    city: 'Lahore',
    date: '2026-12-24',
    paymentMethod: 'Card',
    paymentStatus: 'Paid',
    fulfillmentStatus: 'Shipped',
    total: 'PKR 48,500',
  },
  {
    id: 'ord-2',
    orderNumber: 'FRM-20480',
    customer: 'Hamza Tariq',
    city: 'Karachi',
    date: '2026-12-24',
    paymentMethod: 'COD',
    paymentStatus: 'Pending',
    fulfillmentStatus: 'Processing',
    total: 'PKR 29,900',
  },
  {
    id: 'ord-3',
    orderNumber: 'FRM-20479',
    customer: 'Zara Mahmood',
    city: 'Islamabad',
    date: '2026-12-23',
    paymentMethod: 'Card',
    paymentStatus: 'Paid',
    fulfillmentStatus: 'Delivered',
    total: 'PKR 64,200',
  },
  {
    id: 'ord-4',
    orderNumber: 'FRM-20478',
    customer: 'Bilal Ahmed',
    city: 'Rawalpindi',
    date: '2026-12-23',
    paymentMethod: 'Bank Transfer',
    paymentStatus: 'Paid',
    fulfillmentStatus: 'Delivered',
    total: 'PKR 37,000',
  },
  {
    id: 'ord-5',
    orderNumber: 'FRM-20477',
    customer: 'Hina Qureshi',
    city: 'Faisalabad',
    date: '2026-12-22',
    paymentMethod: 'COD',
    paymentStatus: 'Refunded',
    fulfillmentStatus: 'Cancelled',
    total: 'PKR 18,400',
  },
];

export const DEV_TOP_PRODUCTS = [
  { name: 'Ivory Tailored Blazer', sku: 'FRM-BLZ-001', category: "Women's", units: 142, stock: 28, revenue: 'PKR 1.84M', trend: 18 },
  { name: 'Silk Draped Blouse', sku: 'FRM-TOP-014', category: "Women's", units: 118, stock: 19, revenue: 'PKR 1.12M', trend: 12 },
  { name: 'Oat Merino Knit', sku: 'FRM-KNT-007', category: "Men's", units: 96, stock: 41, revenue: 'PKR 864K', trend: 7 },
  { name: 'Sand Cotton Overshirt', sku: 'FRM-OVR-022', category: "Men's", units: 84, stock: 14, revenue: 'PKR 756K', trend: -4 },
];

export const DEV_SIZE_PERFORMANCE = [
  { size: 'XS', sold: 54, stock: 31, returnRate: '2.1%' },
  { size: 'S', sold: 118, stock: 45, returnRate: '3.4%' },
  { size: 'M', sold: 164, stock: 52, returnRate: '4.1%' },
  { size: 'L', sold: 132, stock: 38, returnRate: '3.8%' },
  { size: 'XL', sold: 76, stock: 22, returnRate: '5.0%' },
  { size: 'XXL', sold: 34, stock: 18, returnRate: '4.2%' },
];

export const DEV_COLOR_PERFORMANCE = [
  { name: 'Ivory', hex: '#F8F5EF', units: 194, share: 32 },
  { name: 'Obsidian', hex: '#18181B', units: 158, share: 26 },
  { name: 'Sand', hex: '#D8C8B4', units: 112, share: 19 },
  { name: 'Powder Blue', hex: '#C8D5E3', units: 86, share: 14 },
  { name: 'Olive', hex: '#5D6644', units: 52, share: 9 },
];

export const DEV_COLLECTIONS = [
  { name: 'Winter Atelier 2026', products: 24, sold: 412, revenue: 'PKR 4.2M', sellThrough: 78 },
  { name: 'Monochrome Essentials', products: 18, sold: 368, revenue: 'PKR 2.9M', sellThrough: 84 },
  { name: 'Architectural Tailoring', products: 14, sold: 195, revenue: 'PKR 2.4M', sellThrough: 67 },
];

export function buildDevPreviewSnapshot(periodKey = 'last_30_days'): DashboardDataSnapshot {
  const periodLabel = periodKey.replace(/_/g, ' ');
  return {
    mode: 'preview',
    generatedAt: new Date().toISOString(),
    timezone: 'Asia/Karachi',
    currency: 'PKR',
    periodLabel,
    liveFoundation: {
      registeredCustomers: 0,
      activeSessions: 0,
      activeStores: 2,
      unreadNotifications: 0,
    },
    kpis: {
      totalRevenue: {
        metric: 'totalRevenue',
        value: 'PKR 0',
        previousValue: 'PKR 0',
        growthRate: null,
        currency: 'PKR',
        status: 'empty',
        subtitle: 'Dynamic of changes',
        periodLabel,
      },
      totalOrders: {
        metric: 'totalOrders',
        value: '0',
        previousValue: '0',
        growthRate: null,
        status: 'empty',
        subtitle: 'Dynamic of changes',
        periodLabel,
      },
      totalCustomers: {
        metric: 'totalCustomers',
        value: '0',
        previousValue: '0',
        growthRate: null,
        status: 'empty',
        subtitle: 'Manage Customers',
        periodLabel,
      },
      grossProfit: {
        metric: 'grossProfit',
        value: 'PKR 0',
        previousValue: 'PKR 0',
        growthRate: null,
        currency: 'PKR',
        status: 'empty',
        subtitle: '0% gross margin',
        periodLabel,
      },
      netProfit: {
        metric: 'netProfit',
        value: 'PKR 940K',
        previousValue: 'PKR 860K',
        growthRate: 9.3,
        currency: 'PKR',
        status: 'available',
        subtitle: '22.0% net margin',
        periodLabel,
      },
    },
    salesByCategory: {
      status: 'available',
      headlineValue: '70%',
      headlineLabel: 'Average sell-through rate',
      items: DEV_CATEGORY_BARS,
    },
    orderStatus: {
      status: 'available',
      centerValue: '426',
      centerLabel: 'orders',
      segments: DEV_ORDER_SEGMENTS,
    },
    revenueTrend: {
      status: 'available',
      labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      primarySeriesName: 'Revenue',
      primarySeries: [42, 56, 49, 68, 62, 75, 81],
      secondarySeriesName: 'Gross profit',
      secondarySeries: [24, 29, 26, 38, 34, 41, 39],
      primaryStatLabel: 'Total revenue',
      primaryStatValue: 'PKR 3.14M',
      primaryTrend: 14,
      secondaryStatLabel: 'Gross profit',
      secondaryStatValue: 'PKR 1.26M',
      secondaryTrend: 9,
    },
    recentOrders: { status: 'available', rows: DEV_RECENT_ORDERS },
    topProducts: { status: 'available', items: DEV_TOP_PRODUCTS },
    inventoryHealth: {
      status: 'available',
      inStock: 1284,
      lowStock: 34,
      outOfStock: 7,
      turnoverDays: 42,
    },
    customerGrowth: {
      status: 'available',
      labels: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
      newCustomers: [18, 24, 29, 35, 42, 51],
      returningCustomers: [12, 16, 21, 28, 31, 39],
    },
    conversionFunnel: {
      status: 'available',
      steps: [
        { label: 'Store Sessions', count: 14820, rate: '100%' },
        { label: 'Product Views', count: 8640, rate: '58.3%' },
        { label: 'Add to Bag', count: 2410, rate: '16.3%' },
        { label: 'Checkout Started', count: 1580, rate: '10.7%' },
        { label: 'Completed Orders', count: 1234, rate: '8.3%' },
      ],
    },
    geoSales: {
      status: 'available',
      cities: [
        { city: 'Lahore', orders: 482, revenue: 'PKR 1.82M', share: 42 },
        { city: 'Karachi', orders: 394, revenue: 'PKR 1.41M', share: 33 },
        { city: 'Islamabad', orders: 218, revenue: 'PKR 740K', share: 17 },
        { city: 'Faisalabad', orders: 140, revenue: 'PKR 310K', share: 8 },
      ],
    },
    paymentMethods: {
      status: 'available',
      items: [
        { method: 'Credit / Debit Card', share: 46, amount: 'PKR 1.97M', color: '#2878ff' },
        { method: 'Cash on Delivery', share: 34, amount: 'PKR 1.45M', color: '#ff398b' },
        { method: 'Bank Transfer', share: 14, amount: 'PKR 600K', color: '#10b83f' },
        { method: 'Digital Wallet', share: 6, amount: 'PKR 260K', color: '#f5b942' },
      ],
    },
    codSettlements: {
      status: 'available',
      pendingAmount: 'PKR 342K',
      settledAmount: 'PKR 1.11M',
      overdueAmount: 'PKR 48K',
    },
    courierPerf: {
      status: 'available',
      couriers: [
        { name: 'TCS Express', onTimeRate: 94.2, rtoRate: 3.1, shipments: 540 },
        { name: 'Leopards', onTimeRate: 91.5, rtoRate: 4.4, shipments: 412 },
        { name: 'PostEx', onTimeRate: 88.9, rtoRate: 5.2, shipments: 282 },
      ],
    },
    returnsAnalysis: {
      status: 'available',
      returnRate: 3.8,
      reasons: [
        { reason: 'Size mismatch', count: 24, share: 51 },
        { reason: 'Color expectation', count: 11, share: 23 },
        { reason: 'Damaged in transit', count: 7, share: 15 },
        { reason: 'Changed mind', count: 5, share: 11 },
      ],
    },
    sizePerf: { status: 'available', items: DEV_SIZE_PERFORMANCE },
    colorPerf: { status: 'available', items: DEV_COLOR_PERFORMANCE },
    collections: { status: 'available', items: DEV_COLLECTIONS },
    inventoryAging: {
      status: 'available',
      buckets: [
        { bucket: '0–30 days', units: 680, value: 'PKR 2.9M', percent: 52 },
        { bucket: '31–60 days', units: 390, value: 'PKR 1.4M', percent: 30 },
        { bucket: '61–90 days', units: 164, value: 'PKR 520K', percent: 12 },
        { bucket: '90+ days', units: 81, value: 'PKR 210K', percent: 6 },
      ],
    },
    productSpotlight: {
      status: 'available',
      item: {
        name: 'Ivory Tailored Blazer',
        sku: 'FRM-BLZ-001',
        collection: 'Winter Atelier 2026',
        price: 'PKR 12,950',
        sellThrough: 84,
        stock: 28,
        rating: '4.9 / 5.0',
      },
    },
    alerts: [
      {
        id: 'dev-alert-1',
        severity: 'WARN',
        title: 'Low stock threshold reached',
        description: 'Sand Cotton Overshirt (FRM-OVR-022) has 14 units left across warehouses.',
        timestamp: '2026-12-24T11:30:00.000Z',
        href: '/admin/inventory',
      },
      {
        id: 'dev-alert-2',
        severity: 'INFO',
        title: 'COD settlement batch ready',
        description: 'TCS Express batch #419 (PKR 184,000) is ready for reconciliation.',
        timestamp: '2026-12-24T10:15:00.000Z',
        href: '/admin/finance',
      },
    ],
    aiInsights: {
      status: 'available',
      items: [
        {
          id: 'ai-1',
          title: 'Restock Ivory Tailored Blazer (Size M)',
          summary: 'Current velocity projects stockout in 9 days. Recommend PO of 120 units.',
          impact: 'high',
        },
        {
          id: 'ai-2',
          title: 'Reduce Size XL return friction',
          summary: 'XL return rate is 5.0% vs 3.4% average. Add garment chest measurement guide.',
          impact: 'medium',
        },
      ],
    },
  };
}
