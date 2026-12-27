import type {
  DashboardCategoryBar,
  DashboardDataSnapshot,
  DashboardDonutSegment,
  DashboardOrderRow,
} from '../types/dashboard.types';

export interface SampleLedgerOrder {
  id: string;
  orderNumber: string;
  customerId: string;
  customer: string;
  storeId: 'store_khi' | 'store_lhr';
  city: string;
  createdAt: string; // ISO UTC
  category: "Women's" | "Men's" | 'Accessories';
  paymentMethod: 'Card' | 'COD' | 'Bank Transfer';
  paymentStatus: 'Paid' | 'Pending' | 'Refunded';
  fulfillmentStatus: 'Delivered' | 'Shipped' | 'Processing' | 'Cancelled';
  grossMerchandisePkr: number;
  discountPkr: number;
  shippingCollectedPkr: number;
  refundedPkr: number;
  cogsPkr: number;
  restoredCogsPkr: number;
  units: number;
}

function isoDaysAgo(daysAgo: number, hourUtc = 10): string {
  const d = new Date();
  d.setUTCHours(hourUtc, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - daysAgo);
  return d.toISOString();
}

/**
 * Deterministic timestamped synthetic ledger used ONLY by /admin/dev/dashboard-preview
 * when Sample Data mode is selected. Never imported or used by /admin/dashboard.
 */
export function buildSampleLedger(): SampleLedgerOrder[] {
  const rows: SampleLedgerOrder[] = [
    // Today (0 days ago)
    { id: 's-1', orderNumber: 'FRM-30101', customerId: 'c1', customer: 'Ayesha Siddiqui', storeId: 'store_khi', city: 'Karachi', createdAt: isoDaysAgo(0, 8), category: "Women's", paymentMethod: 'Card', paymentStatus: 'Paid', fulfillmentStatus: 'Processing', grossMerchandisePkr: 48500, discountPkr: 3500, shippingCollectedPkr: 250, refundedPkr: 0, cogsPkr: 26000, restoredCogsPkr: 0, units: 3 },
    { id: 's-2', orderNumber: 'FRM-30102', customerId: 'c2', customer: 'Hamza Tariq', storeId: 'store_lhr', city: 'Lahore', createdAt: isoDaysAgo(0, 11), category: "Men's", paymentMethod: 'COD', paymentStatus: 'Pending', fulfillmentStatus: 'Processing', grossMerchandisePkr: 22000, discountPkr: 0, shippingCollectedPkr: 250, refundedPkr: 0, cogsPkr: 13200, restoredCogsPkr: 0, units: 2 },
    // Yesterday (1 day ago)
    { id: 's-3', orderNumber: 'FRM-30098', customerId: 'c3', customer: 'Zara Mahmood', storeId: 'store_khi', city: 'Karachi', createdAt: isoDaysAgo(1, 9), category: "Women's", paymentMethod: 'Card', paymentStatus: 'Paid', fulfillmentStatus: 'Delivered', grossMerchandisePkr: 64200, discountPkr: 4200, shippingCollectedPkr: 0, refundedPkr: 0, cogsPkr: 34500, restoredCogsPkr: 0, units: 4 },
    { id: 's-4', orderNumber: 'FRM-30097', customerId: 'c4', customer: 'Bilal Ahmed', storeId: 'store_lhr', city: 'Islamabad', createdAt: isoDaysAgo(1, 14), category: 'Accessories', paymentMethod: 'Bank Transfer', paymentStatus: 'Paid', fulfillmentStatus: 'Shipped', grossMerchandisePkr: 18500, discountPkr: 1500, shippingCollectedPkr: 250, refundedPkr: 0, cogsPkr: 9800, restoredCogsPkr: 0, units: 2 },
    // Cancelled (excluded from completed sales)
    { id: 's-5', orderNumber: 'FRM-30096', customerId: 'c5', customer: 'Hina Qureshi', storeId: 'store_khi', city: 'Faisalabad', createdAt: isoDaysAgo(2, 10), category: "Women's", paymentMethod: 'COD', paymentStatus: 'Pending', fulfillmentStatus: 'Cancelled', grossMerchandisePkr: 19900, discountPkr: 0, shippingCollectedPkr: 0, refundedPkr: 0, cogsPkr: 0, restoredCogsPkr: 0, units: 1 },
    // Last 7 days (days 3–6)
    { id: 's-6', orderNumber: 'FRM-30089', customerId: 'c6', customer: 'Omar Farooq', storeId: 'store_lhr', city: 'Lahore', createdAt: isoDaysAgo(3, 12), category: "Men's", paymentMethod: 'Card', paymentStatus: 'Paid', fulfillmentStatus: 'Delivered', grossMerchandisePkr: 54000, discountPkr: 5400, shippingCollectedPkr: 250, refundedPkr: 4860, cogsPkr: 29000, restoredCogsPkr: 2600, units: 3 },
    { id: 's-7', orderNumber: 'FRM-30085', customerId: 'c1', customer: 'Ayesha Siddiqui', storeId: 'store_khi', city: 'Karachi', createdAt: isoDaysAgo(5, 16), category: 'Accessories', paymentMethod: 'Card', paymentStatus: 'Paid', fulfillmentStatus: 'Delivered', grossMerchandisePkr: 31000, discountPkr: 1000, shippingCollectedPkr: 250, refundedPkr: 0, cogsPkr: 16500, restoredCogsPkr: 0, units: 2 },
    { id: 's-8', orderNumber: 'FRM-30081', customerId: 'c7', customer: 'Sana Mir', storeId: 'store_khi', city: 'Karachi', createdAt: isoDaysAgo(6, 11), category: "Women's", paymentMethod: 'COD', paymentStatus: 'Paid', fulfillmentStatus: 'Delivered', grossMerchandisePkr: 72000, discountPkr: 7200, shippingCollectedPkr: 0, refundedPkr: 0, cogsPkr: 38000, restoredCogsPkr: 0, units: 5 },
    // Last 14–30 days
    { id: 's-9', orderNumber: 'FRM-30062', customerId: 'c8', customer: 'Usman Raza', storeId: 'store_lhr', city: 'Rawalpindi', createdAt: isoDaysAgo(10, 10), category: "Men's", paymentMethod: 'Card', paymentStatus: 'Paid', fulfillmentStatus: 'Delivered', grossMerchandisePkr: 88000, discountPkr: 8000, shippingCollectedPkr: 250, refundedPkr: 0, cogsPkr: 47000, restoredCogsPkr: 0, units: 6 },
    { id: 's-10', orderNumber: 'FRM-30051', customerId: 'c9', customer: 'Mahnoor Ali', storeId: 'store_khi', city: 'Karachi', createdAt: isoDaysAgo(15, 13), category: "Women's", paymentMethod: 'Bank Transfer', paymentStatus: 'Paid', fulfillmentStatus: 'Delivered', grossMerchandisePkr: 112000, discountPkr: 12000, shippingCollectedPkr: 0, refundedPkr: 9180, cogsPkr: 59000, restoredCogsPkr: 4500, units: 7 },
    { id: 's-11', orderNumber: 'FRM-30040', customerId: 'c10', customer: 'Hassan Malik', storeId: 'store_lhr', city: 'Multan', createdAt: isoDaysAgo(22, 15), category: 'Accessories', paymentMethod: 'COD', paymentStatus: 'Paid', fulfillmentStatus: 'Delivered', grossMerchandisePkr: 44000, discountPkr: 4000, shippingCollectedPkr: 250, refundedPkr: 0, cogsPkr: 22000, restoredCogsPkr: 0, units: 4 },
    // Previous period / 31–60 days ago (drives REAL growth comparison!)
    { id: 's-12', orderNumber: 'FRM-29980', customerId: 'c3', customer: 'Zara Mahmood', storeId: 'store_khi', city: 'Karachi', createdAt: isoDaysAgo(35, 10), category: "Women's", paymentMethod: 'Card', paymentStatus: 'Paid', fulfillmentStatus: 'Delivered', grossMerchandisePkr: 95000, discountPkr: 5000, shippingCollectedPkr: 250, refundedPkr: 0, cogsPkr: 50000, restoredCogsPkr: 0, units: 5 },
    { id: 's-13', orderNumber: 'FRM-29960', customerId: 'c6', customer: 'Omar Farooq', storeId: 'store_lhr', city: 'Lahore', createdAt: isoDaysAgo(42, 11), category: "Men's", paymentMethod: 'Card', paymentStatus: 'Paid', fulfillmentStatus: 'Delivered', grossMerchandisePkr: 76000, discountPkr: 6000, shippingCollectedPkr: 250, refundedPkr: 0, cogsPkr: 40500, restoredCogsPkr: 0, units: 4 },
    { id: 's-14', orderNumber: 'FRM-29940', customerId: 'c11', customer: 'Nadia Khan', storeId: 'store_khi', city: 'Islamabad', createdAt: isoDaysAgo(50, 12), category: 'Accessories', paymentMethod: 'Bank Transfer', paymentStatus: 'Paid', fulfillmentStatus: 'Delivered', grossMerchandisePkr: 48000, discountPkr: 3000, shippingCollectedPkr: 250, refundedPkr: 0, cogsPkr: 25000, restoredCogsPkr: 0, units: 3 },
    // Quarterly / Yearly historical (days 95–260)
    { id: 's-15', orderNumber: 'FRM-29810', customerId: 'c12', customer: 'Danish Iqbal', storeId: 'store_lhr', city: 'Lahore', createdAt: isoDaysAgo(95, 10), category: "Men's", paymentMethod: 'Card', paymentStatus: 'Paid', fulfillmentStatus: 'Delivered', grossMerchandisePkr: 138000, discountPkr: 13000, shippingCollectedPkr: 0, refundedPkr: 0, cogsPkr: 74000, restoredCogsPkr: 0, units: 8 },
    { id: 's-16', orderNumber: 'FRM-29700', customerId: 'c1', customer: 'Ayesha Siddiqui', storeId: 'store_khi', city: 'Karachi', createdAt: isoDaysAgo(160, 14), category: "Women's", paymentMethod: 'Card', paymentStatus: 'Paid', fulfillmentStatus: 'Delivered', grossMerchandisePkr: 164000, discountPkr: 14000, shippingCollectedPkr: 0, refundedPkr: 0, cogsPkr: 86000, restoredCogsPkr: 0, units: 9 },
    { id: 's-17', orderNumber: 'FRM-29510', customerId: 'c13', customer: 'Faisal Shah', storeId: 'store_lhr', city: 'Karachi', createdAt: isoDaysAgo(260, 9), category: 'Accessories', paymentMethod: 'Bank Transfer', paymentStatus: 'Paid', fulfillmentStatus: 'Delivered', grossMerchandisePkr: 62000, discountPkr: 2000, shippingCollectedPkr: 250, refundedPkr: 0, cogsPkr: 31500, restoredCogsPkr: 0, units: 4 },
  ];
  return rows;
}

export function computeGrowthPercent(current: number, previous: number): number | null {
  if (previous <= 0) return null; // Explicit null — never return Infinity
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export function formatPkr(amount: number): string {
  if (Math.abs(amount) >= 1_000_000) return `PKR ${(amount / 1_000_000).toFixed(2)}M`;
  if (Math.abs(amount) >= 1_000) return `PKR ${(amount / 1_000).toFixed(1)}K`;
  return `PKR ${Math.round(amount).toLocaleString('en-US')}`;
}

export interface FinancialReconciliationResult {
  netMerchandise: number;
  shippingCollected: number;
  totalCollected: number;
  remainingMerchandise: number;
  remainingCollected: number;
  remainingCogs: number;
  grossProfit: number;
  grossMarginPercent: number;
}

export function calculateFinancialSummary(orders: SampleLedgerOrder[]): FinancialReconciliationResult {
  let netMerchandise = 0;
  let shippingCollected = 0;
  let paidMerchandise = 0;
  let refunded = 0;
  let originalCogs = 0;
  let restoredCogs = 0;

  for (const o of orders) {
    // Never count cancelled orders as completed sales
    if (o.fulfillmentStatus === 'Cancelled') continue;
    const orderNetMerch = o.grossMerchandisePkr - o.discountPkr;
    netMerchandise += orderNetMerch;
    // Count cash & shipping strictly when actually paid (never count unpaid/pending COD as collected!)
    if (o.paymentStatus === 'Paid' || o.paymentStatus === 'Refunded') {
      paidMerchandise += orderNetMerch;
      shippingCollected += o.shippingCollectedPkr;
    }
    refunded += o.refundedPkr;
    originalCogs += o.cogsPkr;
    restoredCogs += o.restoredCogsPkr;
  }

  const totalCollected = paidMerchandise + shippingCollected;
  const remainingMerchandise = netMerchandise - refunded;
  const remainingCollected = Math.max(0, totalCollected - refunded);
  const remainingCogs = originalCogs - restoredCogs;
  const grossProfit = remainingMerchandise - remainingCogs;
  const grossMarginPercent =
    remainingMerchandise > 0 ? Math.round((grossProfit / remainingMerchandise) * 1000) / 10 : 0;

  return {
    netMerchandise,
    shippingCollected,
    totalCollected,
    remainingMerchandise,
    remainingCollected,
    remainingCogs,
    grossProfit,
    grossMarginPercent,
  };
}

function windowForPreset(preset: string): { curDays: number; prevStart: number; prevEnd: number } {
  switch (preset) {
    case 'today':
      return { curDays: 1, prevStart: 2, prevEnd: 1 };
    case 'yesterday':
      return { curDays: 2, prevStart: 3, prevEnd: 2 };
    case 'last_7_days':
    case 'this_week':
      return { curDays: 7, prevStart: 14, prevEnd: 7 };
    case 'last_14_days':
      return { curDays: 14, prevStart: 28, prevEnd: 14 };
    case 'this_quarter':
    case 'last_quarter':
      return { curDays: 90, prevStart: 180, prevEnd: 90 };
    case 'this_year':
    case 'last_year':
      return { curDays: 365, prevStart: 730, prevEnd: 365 };
    case 'last_30_days':
    case 'this_month':
    case 'last_month':
    default:
      return { curDays: 30, prevStart: 60, prevEnd: 30 };
  }
}

export function aggregateSampleSnapshot(
  preset: string,
  baseSnapshot: DashboardDataSnapshot,
  storeId?: string,
): DashboardDataSnapshot {
  const all = buildSampleLedger().filter((o) => !storeId || o.storeId === storeId);
  const { curDays, prevStart, prevEnd } = windowForPreset(preset);
  const now = Date.now();
  const msDay = 86_400_000;

  const current = all.filter((o) => {
    const ageDays = (now - new Date(o.createdAt).getTime()) / msDay;
    if (preset === 'yesterday') return ageDays >= 1 && ageDays < 2;
    return ageDays >= 0 && ageDays < curDays;
  });
  const previous = all.filter((o) => {
    const ageDays = (now - new Date(o.createdAt).getTime()) / msDay;
    return ageDays >= prevEnd && ageDays < prevStart;
  });

  const curFin = calculateFinancialSummary(current);
  const prevFin = calculateFinancialSummary(previous);

  const curOrders = current.filter((o) => o.fulfillmentStatus !== 'Cancelled');
  const prevOrders = previous.filter((o) => o.fulfillmentStatus !== 'Cancelled');
  const curCustomers = new Set(curOrders.map((o) => o.customerId)).size;
  const prevCustomers = new Set(prevOrders.map((o) => o.customerId)).size;

  // Real category bar totals
  const catMap = new Map<string, number>();
  for (const o of curOrders) {
    catMap.set(o.category, (catMap.get(o.category) ?? 0) + o.units);
  }
  const maxCat = Math.max(1, ...catMap.values());
  const cats: Array<{ label: "Women's" | "Men's" | 'Accessories'; color: 'pink' | 'blue' | 'green' }> = [
    { label: "Women's", color: 'pink' },
    { label: "Men's", color: 'blue' },
    { label: 'Accessories', color: 'green' },
  ];
  const categoryBars: DashboardCategoryBar[] = cats.map((c) => {
    const v = catMap.get(c.label) ?? 0;
    return {
      label: c.label,
      value: v,
      countLabel: String(v),
      percent: Math.round((v / maxCat) * 100),
      color: c.color,
    };
  });

  // Real order status segments
  const delivered = current.filter((o) => o.fulfillmentStatus === 'Delivered').length;
  const processing = current.filter((o) => o.fulfillmentStatus === 'Processing' || o.fulfillmentStatus === 'Shipped').length;
  const cancelled = current.filter((o) => o.fulfillmentStatus === 'Cancelled').length;
  const totalSeg = Math.max(1, current.length);
  const orderSegments: DashboardDonutSegment[] = [
    { label: 'Delivered', value: delivered, total: totalSeg, color: '#10b83f' },
    { label: 'In Progress', value: processing, total: totalSeg, color: '#2878ff' },
    { label: 'Cancelled', value: cancelled, total: totalSeg, color: '#ff398b' },
  ];

  const recentRows: DashboardOrderRow[] = current.slice(0, 8).map((o) => ({
    id: o.id,
    orderNumber: o.orderNumber,
    customer: o.customer,
    city: o.city,
    date: o.createdAt.slice(0, 10),
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    fulfillmentStatus: o.fulfillmentStatus,
    total: `PKR ${(o.grossMerchandisePkr - o.discountPkr + o.shippingCollectedPkr).toLocaleString('en-US')}`,
  }));

  const periodLabel = preset.replace(/_/g, ' ');
  return {
    ...baseSnapshot,
    mode: 'preview',
    generatedAt: new Date().toISOString(),
    periodLabel,
    kpis: {
      totalRevenue: {
        ...baseSnapshot.kpis.totalRevenue,
        value: formatPkr(curFin.remainingMerchandise),
        previousValue: formatPkr(prevFin.remainingMerchandise),
        growthRate: computeGrowthPercent(curFin.remainingMerchandise, prevFin.remainingMerchandise),
        status: curOrders.length > 0 ? 'available' : 'empty',
        periodLabel,
      },
      totalOrders: {
        ...baseSnapshot.kpis.totalOrders,
        value: String(curOrders.length),
        previousValue: String(prevOrders.length),
        growthRate: computeGrowthPercent(curOrders.length, prevOrders.length),
        status: curOrders.length > 0 ? 'available' : 'empty',
        periodLabel,
      },
      totalCustomers: {
        ...baseSnapshot.kpis.totalCustomers,
        value: String(curCustomers),
        previousValue: String(prevCustomers),
        growthRate: computeGrowthPercent(curCustomers, prevCustomers),
        status: curCustomers > 0 ? 'available' : 'empty',
        periodLabel,
      },
      grossProfit: {
        ...baseSnapshot.kpis.grossProfit,
        value: formatPkr(curFin.grossProfit),
        previousValue: formatPkr(prevFin.grossProfit),
        growthRate: computeGrowthPercent(curFin.grossProfit, prevFin.grossProfit),
        subtitle: `${curFin.grossMarginPercent}% gross margin`,
        status: curOrders.length > 0 ? 'available' : 'empty',
        periodLabel,
      },
      netProfit: baseSnapshot.kpis.netProfit,
    },
    salesByCategory: {
      ...baseSnapshot.salesByCategory,
      headlineValue: formatPkr(curFin.remainingMerchandise),
      items: categoryBars,
      status: curOrders.length > 0 ? 'available' : 'empty',
    },
    orderStatus: {
      ...baseSnapshot.orderStatus,
      centerValue: String(current.length),
      segments: orderSegments,
      status: current.length > 0 ? 'available' : 'empty',
    },
    recentOrders: {
      ...baseSnapshot.recentOrders,
      rows: recentRows,
      status: recentRows.length > 0 ? 'available' : 'empty',
    },
  };
}
