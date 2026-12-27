import type { DashboardLayoutConfig, WidgetHeight, WidgetSpan } from '../types/dashboard.types';

export type GridBreakpoint = 'desktop' | 'tablet' | 'smallTablet' | 'mobile';

export const BREAKPOINT_COLS: Record<GridBreakpoint, number> = {
  desktop: 12,
  tablet: 8,
  smallTablet: 4,
  mobile: 1,
};

export interface GridWidgetRect {
  instanceId: string;
  widgetDefinitionId: string;
  x: number;
  y: number;
  w: number;
  h: number;
  minW: number;
  minH: number;
  maxW: number;
  maxH: number;
  visible: boolean;
  locked?: boolean;
}

export interface DashboardLayoutV3 {
  schemaVersion: 3;
  layoutId: string;
  name: string;
  revision: number;
  breakpoints: Record<GridBreakpoint, GridWidgetRect[]>;
  updatedAt: string;
}

/**
 * Exact responsive column width formula:
 * ColumnWidth = (W - (C - 1) * G) / C
 */
export function calculateColumnWidth(
  containerWidth: number,
  cols: number,
  gapPx: number,
): number {
  const safeCols = Math.max(1, cols);
  return Math.max(0, (containerWidth - (safeCols - 1) * gapPx) / safeCols);
}

export function calculateWidgetWidth(
  containerWidth: number,
  cols: number,
  gapPx: number,
  span: number,
): number {
  const cw = calculateColumnWidth(containerWidth, cols, gapPx);
  return span * cw + Math.max(0, span - 1) * gapPx;
}

export function resolveBreakpointForWidth(width: number): GridBreakpoint {
  if (width >= 1024) return 'desktop';
  if (width >= 768) return 'tablet';
  if (width >= 480) return 'smallTablet';
  return 'mobile';
}

/** Algorithm A: Axis-aligned rectangle intersection test */
export function rectsCollide(a: GridWidgetRect, b: GridWidgetRect): boolean {
  if (a.instanceId === b.instanceId) return false;
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function clampRect(rect: GridWidgetRect, cols: number): GridWidgetRect {
  const w = Math.max(1, Math.min(cols, Math.min(rect.maxW, Math.max(rect.minW, rect.w))));
  const h = Math.max(rect.minH, Math.min(rect.maxH, rect.h));
  const x = Math.max(0, Math.min(cols - w, rect.x));
  const y = Math.max(0, rect.y);
  return { ...rect, x, y, w, h };
}

/** Algorithm B: First-fit placement without overlapping existing visible widgets */
export function findFirstFitPosition(
  existing: GridWidgetRect[],
  w: number,
  h: number,
  cols: number,
): { x: number; y: number } {
  const visible = existing.filter((i) => i.visible);
  const clampedW = Math.max(1, Math.min(cols, w));
  const maxY = visible.reduce((m, i) => Math.max(m, i.y + i.h), 0);

  for (let y = 0; y <= maxY + 2; y++) {
    for (let x = 0; x <= cols - clampedW; x++) {
      const probe: GridWidgetRect = {
        instanceId: '__probe__',
        widgetDefinitionId: '__probe__',
        x,
        y,
        w: clampedW,
        h,
        minW: 1,
        minH: 1,
        maxW: cols,
        maxH: 12,
        visible: true,
      };
      if (!visible.some((item) => rectsCollide(probe, item))) {
        return { x, y };
      }
    }
  }
  return { x: 0, y: maxY };
}

/** Algorithm C: Deterministic collision resolution + vertical compaction */
export function resolveAndCompact(
  items: GridWidgetRect[],
  cols: number,
  compactVertical = true,
): GridWidgetRect[] {
  const locked = items.filter((i) => i.visible && i.locked).map((i) => clampRect(i, cols));
  const hidden = items.filter((i) => !i.visible);
  const movable = items
    .filter((i) => i.visible && !i.locked)
    .map((i) => clampRect(i, cols))
    .sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));

  const placed: GridWidgetRect[] = [...locked];

  for (const item of movable) {
    let targetY = item.y;
    if (compactVertical) {
      // Pull upward as far as legally possible without colliding
      while (targetY > 0) {
        const up = { ...item, y: targetY - 1 };
        if (placed.some((p) => rectsCollide(up, p))) break;
        targetY--;
      }
    }
    let candidate = { ...item, y: targetY };
    // Push down until collision-free
    while (placed.some((p) => rectsCollide(candidate, p))) {
      candidate = { ...candidate, y: candidate.y + 1 };
    }
    placed.push(candidate);
  }

  return [...placed, ...hidden];
}

/** Algorithm D: Project a desktop layout to any smaller breakpoint preserving reading order */
export function projectLayoutToBreakpoint(
  desktopItems: GridWidgetRect[],
  targetBp: GridBreakpoint,
): GridWidgetRect[] {
  const cols = BREAKPOINT_COLS[targetBp];
  const ordered = [...desktopItems].sort((a, b) => (a.y !== b.y ? a.y - b.y : a.x - b.x));
  const placed: GridWidgetRect[] = [];

  for (const item of ordered) {
    const scaledW =
      targetBp === 'mobile'
        ? 1
        : Math.max(1, Math.min(cols, Math.round((item.w / BREAKPOINT_COLS.desktop) * cols)));
    if (!item.visible) {
      placed.push({ ...item, x: 0, y: 0, w: scaledW });
      continue;
    }
    const pos = findFirstFitPosition(placed, scaledW, item.h, cols);
    placed.push({
      ...item,
      x: pos.x,
      y: pos.y,
      w: scaledW,
      minW: Math.min(item.minW, cols),
      maxW: Math.min(item.maxW, cols),
    });
  }
  return placed;
}

const HEIGHT_TO_ROWS: Record<WidgetHeight, number> = {
  compact: 2,
  standard: 4,
  tall: 6,
};

/** Safe backward-compatible v2 -> v3 layout migration */
export function migrateV2ToV3(
  v2: DashboardLayoutConfig,
  layoutId = 'default',
  name = 'Executive Overview',
): DashboardLayoutV3 {
  const visibleSet = new Set(v2.visibleWidgets);
  const desktop: GridWidgetRect[] = [];

  for (const id of v2.widgetOrder) {
    const w = (v2.widgetSpans[id] ?? 4) as WidgetSpan;
    const h = HEIGHT_TO_ROWS[v2.widgetHeights[id] ?? 'standard'] ?? 4;
    const visible = visibleSet.has(id);
    const pos = visible
      ? findFirstFitPosition(desktop, w, h, BREAKPOINT_COLS.desktop)
      : { x: 0, y: 0 };
    desktop.push({
      instanceId: id,
      widgetDefinitionId: id,
      x: pos.x,
      y: pos.y,
      w,
      h,
      minW: 4,
      minH: 2,
      maxW: 12,
      maxH: 8,
      visible,
    });
  }

  return {
    schemaVersion: 3,
    layoutId,
    name,
    revision: 1,
    breakpoints: {
      desktop,
      tablet: projectLayoutToBreakpoint(desktop, 'tablet'),
      smallTablet: projectLayoutToBreakpoint(desktop, 'smallTablet'),
      mobile: projectLayoutToBreakpoint(desktop, 'mobile'),
    },
    updatedAt: new Date().toISOString(),
  };
}

export interface DashboardTemplateDef {
  id: string;
  name: string;
  description: string;
  visibleWidgets: string[];
  spans: Record<string, WidgetSpan>;
}

export const DASHBOARD_TEMPLATES: readonly DashboardTemplateDef[] = [
  {
    id: 'executive-overview',
    name: 'Executive Overview',
    description: 'Balanced KPIs, revenue trends, category breakdown, and recent orders.',
    visibleWidgets: ['kpi_revenue', 'kpi_orders', 'kpi_customers', 'sales_by_category', 'order_status', 'revenue_trend', 'recent_orders', 'top_products'],
    spans: { kpi_revenue: 4, kpi_orders: 4, kpi_customers: 4, sales_by_category: 4, order_status: 4, revenue_trend: 4, recent_orders: 8, top_products: 4 },
  },
  {
    id: 'sales-performance',
    name: 'Sales Performance',
    description: 'Focus on revenue trajectory, gross profit, category mix, and top sellers.',
    visibleWidgets: ['kpi_revenue', 'kpi_gross_profit', 'kpi_orders', 'revenue_trend', 'sales_by_category', 'top_products', 'recent_orders'],
    spans: { kpi_revenue: 4, kpi_gross_profit: 4, kpi_orders: 4, revenue_trend: 8, sales_by_category: 4, top_products: 6, recent_orders: 6 },
  },
  {
    id: 'inventory-focus',
    name: 'Inventory Management',
    description: 'Stock health, low-stock alerts, top products, and size/color demand.',
    visibleWidgets: ['kpi_orders', 'inventory_health', 'low_stock', 'top_products', 'size_performance', 'color_performance'],
    spans: { kpi_orders: 4, inventory_health: 4, low_stock: 4, top_products: 6, size_performance: 6, color_performance: 12 },
  },
  {
    id: 'minimal-overview',
    name: 'Minimal Overview',
    description: 'Focused executive essentials with zero visual clutter.',
    visibleWidgets: ['kpi_revenue', 'kpi_orders', 'kpi_customers', 'revenue_trend'],
    spans: { kpi_revenue: 4, kpi_orders: 4, kpi_customers: 4, revenue_trend: 12 },
  },
];
