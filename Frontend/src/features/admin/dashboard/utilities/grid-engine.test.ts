import { describe, expect, it } from 'vitest';
import {
  aggregateSampleSnapshot,
  buildSampleLedger,
  calculateFinancialSummary,
  computeGrowthPercent,
} from '../fixtures/sample-ledger';
import { buildDevPreviewSnapshot } from '../fixtures/dev-preview.fixtures';
import {
  BREAKPOINT_COLS,
  calculateColumnWidth,
  calculateWidgetWidth,
  findFirstFitPosition,
  migrateV2ToV3,
  projectLayoutToBreakpoint,
  rectsCollide,
  resolveAndCompact,
  type GridWidgetRect,
} from './grid-engine';

describe('Dashboard 2D grid engine (M01-D2.10 & M01-D2.11)', () => {
  it('computes exact responsive column and widget widths', () => {
    const cw = calculateColumnWidth(1200, 12, 20);
    expect(cw).toBeCloseTo(81.6667, 3);
    const w4 = calculateWidgetWidth(1200, 12, 20, 4);
    expect(w4).toBeCloseTo(386.6667, 3);
  });

  it('detects collisions and resolves deterministically respecting locked widgets', () => {
    const locked: GridWidgetRect = {
      instanceId: 'a',
      widgetDefinitionId: 'kpi_revenue',
      x: 0,
      y: 0,
      w: 4,
      h: 2,
      minW: 4,
      minH: 2,
      maxW: 12,
      maxH: 6,
      visible: true,
      locked: true,
    };
    const overlapping: GridWidgetRect = {
      instanceId: 'b',
      widgetDefinitionId: 'kpi_orders',
      x: 2,
      y: 0,
      w: 4,
      h: 2,
      minW: 4,
      minH: 2,
      maxW: 12,
      maxH: 6,
      visible: true,
    };
    expect(rectsCollide(locked, overlapping)).toBe(true);
    const resolved = resolveAndCompact([locked, overlapping], 12, true);
    const rA = resolved.find((r) => r.instanceId === 'a')!;
    const rB = resolved.find((r) => r.instanceId === 'b')!;
    expect(rA.x).toBe(0);
    expect(rA.y).toBe(0);
    expect(rectsCollide(rA, rB)).toBe(false);
  });

  it('handles 500 randomized layout operations with zero overlaps, negatives, or lost widgets', () => {
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0x100000000;
    };

    const items: GridWidgetRect[] = Array.from({ length: 8 }, (_, idx) => ({
      instanceId: `w${idx}`,
      widgetDefinitionId: `w${idx}`,
      x: (idx * 4) % 12,
      y: Math.floor(idx / 3) * 2,
      w: 4,
      h: 2,
      minW: 2,
      minH: 1,
      maxW: 12,
      maxH: 8,
      visible: true,
    }));

    for (let step = 0; step < 500; step++) {
      const targetIdx = Math.floor(rand() * items.length);
      const cols = step % 3 === 0 ? BREAKPOINT_COLS.tablet : BREAKPOINT_COLS.desktop;
      const mutated = items.map((it, i) =>
        i === targetIdx
          ? {
              ...it,
              x: Math.floor(rand() * cols),
              y: Math.floor(rand() * 10),
              w: Math.max(2, Math.min(cols, Math.floor(rand() * 6) + 2)),
            }
          : it,
      );
      const next = resolveAndCompact(mutated, cols, true);
      expect(next.length).toBe(8);
      for (let i = 0; i < next.length; i++) {
        const a = next[i];
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.y).toBeGreaterThanOrEqual(0);
        expect(a.x + a.w).toBeLessThanOrEqual(cols);
        for (let j = i + 1; j < next.length; j++) {
          expect(rectsCollide(a, next[j])).toBe(false);
        }
      }
    }
  });

  it('migrates v2 layouts to v3 preserving widgets and projecting responsive breakpoints', () => {
    const v3 = migrateV2ToV3({
      version: 2,
      visibleWidgets: ['kpi_revenue', 'kpi_orders', 'revenue_trend'],
      widgetOrder: ['kpi_revenue', 'kpi_orders', 'revenue_trend'],
      widgetSpans: { kpi_revenue: 4, kpi_orders: 4, revenue_trend: 12 },
      widgetHeights: { kpi_revenue: 'compact', kpi_orders: 'compact', revenue_trend: 'tall' },
    });
    expect(v3.schemaVersion).toBe(3);
    expect(v3.breakpoints.desktop).toHaveLength(3);
    expect(v3.breakpoints.mobile.every((m) => m.w === 1)).toBe(true);
    const projected = projectLayoutToBreakpoint(v3.breakpoints.desktop, 'tablet');
    expect(projected.every((p) => p.x + p.w <= 8)).toBe(true);
    const pos = findFirstFitPosition(v3.breakpoints.desktop, 4, 2, 12);
    expect(pos.x).toBe(8);
    expect(pos.y).toBe(0);
  });
});

describe('Financial & timestamped sample aggregation (M01-D2.04 & M01-D2.06)', () => {
  it('reconciles exact FORME financial reference transaction', () => {
    const fin = calculateFinancialSummary([
      {
        id: 'ref-1',
        orderNumber: 'FRM-REF-1',
        customerId: 'c1',
        customer: 'Ref Customer',
        storeId: 'store_khi',
        city: 'Karachi',
        createdAt: new Date().toISOString(),
        category: "Women's",
        paymentMethod: 'COD',
        paymentStatus: 'Paid',
        fulfillmentStatus: 'Delivered',
        grossMerchandisePkr: 9180,
        discountPkr: 0,
        shippingCollectedPkr: 250,
        refundedPkr: 1620,
        cogsPkr: 5500,
        restoredCogsPkr: 1000,
        units: 3,
      },
    ]);
    expect(fin.netMerchandise).toBe(9180);
    expect(fin.totalCollected).toBe(9430);
    expect(fin.remainingMerchandise).toBe(7560);
    expect(fin.remainingCollected).toBe(7810);
    expect(fin.remainingCogs).toBe(4500);
    expect(fin.grossProfit).toBe(3060);
  });

  it('computes growth safely with zero previous baseline returning null (never Infinity)', () => {
    expect(computeGrowthPercent(100000, 80000)).toBe(25);
    expect(computeGrowthPercent(50000, 0)).toBeNull();
  });

  it('aggregates distinct totals for Today vs Last 30 Days vs This Year from real timestamps', () => {
    const base = buildDevPreviewSnapshot('today');
    const today = aggregateSampleSnapshot('today', base);
    const month = aggregateSampleSnapshot('last_30_days', base);
    const year = aggregateSampleSnapshot('this_year', base);
    expect(today.kpis.totalOrders.value).not.toBe(month.kpis.totalOrders.value);
    expect(month.kpis.totalRevenue.value).not.toBe(year.kpis.totalRevenue.value);
    expect(buildSampleLedger().length).toBeGreaterThan(10);
  });
});
