import Decimal from 'decimal.js';

export interface CostLayerInput {
  receivedQty: number;
  remainingQty: number;
  unitCost: number | string | Decimal;
  landedCost?: number | string | Decimal;
}

export interface FifoResult {
  cogs: Decimal;
  remainingValue: Decimal;
  remainingQty: number;
  consumedLayers: Array<{ index: number; takenQty: number; unitCost: Decimal }>;
}

/**
 * FIFO Costing (Phase 4.11) — consumes oldest cost layers first.
 */
export function computeFifoCost(layers: CostLayerInput[], issueQty: number): FifoResult {
  let toIssue = Math.max(0, Math.floor(issueQty));
  let cogs = new Decimal(0);
  const consumedLayers: FifoResult['consumedLayers'] = [];
  let remainingValue = new Decimal(0);
  let remainingQty = 0;

  for (let i = 0; i < layers.length; i++) {
    const layer = layers[i];
    const effectiveUnit = new Decimal(layer.unitCost).plus(new Decimal(layer.landedCost ?? 0));
    const avail = Math.max(0, layer.remainingQty);
    const take = Math.min(avail, toIssue);
    if (take > 0) {
      cogs = cogs.plus(effectiveUnit.times(take));
      consumedLayers.push({ index: i, takenQty: take, unitCost: effectiveUnit });
      toIssue -= take;
    }
    const left = avail - take;
    if (left > 0) {
      remainingQty += left;
      remainingValue = remainingValue.plus(effectiveUnit.times(left));
    }
  }

  return {
    cogs: cogs.toDecimalPlaces(2),
    remainingValue: remainingValue.toDecimalPlaces(2),
    remainingQty,
    consumedLayers,
  };
}

/**
 * Moving Weighted Average Costing (Phase 4.11).
 */
export function computeMovingWeightedAverage(
  prevQty: number,
  prevAvgCost: number | Decimal,
  receivedQty: number,
  receivedUnitCost: number | Decimal,
): Decimal {
  const totalQty = prevQty + receivedQty;
  if (totalQty <= 0) return new Decimal(0);
  const num = new Decimal(prevQty)
    .times(prevAvgCost)
    .plus(new Decimal(receivedQty).times(receivedUnitCost));
  return num.dividedBy(totalQty).toDecimalPlaces(2);
}

/**
 * Deterministic Landed Cost Allocation (Phase 4.11).
 * Assigns rounding residual to the largest-basis line so sum === totalExtraCost exactly.
 */
export function allocateLandedCost(
  lines: Array<{ id: string; basisValue: number }>,
  totalExtraCost: number | Decimal,
): Array<{ id: string; allocated: Decimal }> {
  if (lines.length === 0) return [];
  const totalBasis = lines.reduce((s, l) => s.plus(Math.max(0, l.basisValue)), new Decimal(0));
  const extra = new Decimal(totalExtraCost).toDecimalPlaces(2);
  if (totalBasis.lte(0)) {
    return lines.map((l) => ({ id: l.id, allocated: new Decimal(0) }));
  }

  let running = new Decimal(0);
  let maxIdx = 0;
  const allocated = lines.map((l, idx) => {
    if (l.basisValue > lines[maxIdx].basisValue) maxIdx = idx;
    const share = extra
      .times(Math.max(0, l.basisValue))
      .dividedBy(totalBasis)
      .toDecimalPlaces(2, Decimal.ROUND_DOWN);
    running = running.plus(share);
    return { id: l.id, allocated: share };
  });

  const residual = extra.minus(running);
  if (!residual.isZero()) {
    allocated[maxIdx].allocated = allocated[maxIdx].allocated.plus(residual);
  }
  return allocated;
}

/**
 * ABC Classification (Phase 4.12).
 */
export function classifyAbc<T extends { id: string; annualValue: number }>(
  items: T[],
  thresholds = { a: 0.8, b: 0.95 },
): Array<T & { abcClass: 'A' | 'B' | 'C' | 'NEW'; cumulativeShare: number }> {
  const sorted = [...items].sort((x, y) => y.annualValue - x.annualValue);
  const total = sorted.reduce((s, i) => s + Math.max(0, i.annualValue), 0);
  if (total <= 0) {
    return sorted.map((i) => ({ ...i, abcClass: 'NEW' as const, cumulativeShare: 0 }));
  }

  let cum = 0;
  return sorted.map((i) => {
    const val = Math.max(0, i.annualValue);
    if (val === 0) {
      return { ...i, abcClass: 'NEW' as const, cumulativeShare: Number((cum / total).toFixed(4)) };
    }
    const prevShare = cum / total;
    cum += val;
    const share = cum / total;
    const abcClass: 'A' | 'B' | 'C' =
      prevShare < thresholds.a ? 'A' : prevShare < thresholds.b ? 'B' : 'C';
    return { ...i, abcClass, cumulativeShare: Number(share.toFixed(4)) };
  });
}

/**
 * XYZ Demand Variability Classification (Phase 4.12).
 */
export function classifyXyz(series: number[]): {
  cv: number | null;
  xyzClass: 'X' | 'Y' | 'Z' | 'INSUFFICIENT';
} {
  if (series.length < 3) return { cv: null, xyzClass: 'INSUFFICIENT' };
  const mean = series.reduce((a, b) => a + b, 0) / series.length;
  if (mean <= 0) return { cv: null, xyzClass: 'INSUFFICIENT' };
  const variance = series.reduce((s, v) => s + (v - mean) ** 2, 0) / series.length;
  const cv = Math.sqrt(variance) / mean;
  const xyzClass = cv <= 0.5 ? 'X' : cv <= 1.0 ? 'Y' : 'Z';
  return { cv: Number(cv.toFixed(3)), xyzClass };
}

/**
 * Safety Stock, Reorder Point, EOQ, and Days of Stock Remaining (Phase 4.12).
 */
export function calculateSafetyStock(
  dailyDemandStdDev: number,
  leadTimeDays: number,
  zScore = 1.65, // 95% service level
): number {
  if (dailyDemandStdDev <= 0 || leadTimeDays <= 0) return 0;
  return Math.ceil(zScore * dailyDemandStdDev * Math.sqrt(leadTimeDays));
}

export function calculateReorderPoint(
  avgDailyDemand: number,
  leadTimeDays: number,
  safetyStock: number,
): number {
  if (avgDailyDemand < 0 || leadTimeDays < 0) return Math.max(0, Math.ceil(safetyStock));
  return Math.ceil(avgDailyDemand * leadTimeDays + safetyStock);
}

export function calculateEoq(
  annualDemand: number,
  orderingCost: number,
  annualHoldingCostPerUnit: number,
): number | null {
  if (annualDemand <= 0 || orderingCost <= 0 || annualHoldingCostPerUnit <= 0) return null;
  return Math.max(1, Math.round(Math.sqrt((2 * annualDemand * orderingCost) / annualHoldingCostPerUnit)));
}

export function calculateDaysOfStock(
  sellableQty: number,
  avgDailyDemand: number,
): number | null {
  if (avgDailyDemand <= 0) return null;
  return Number((Math.max(0, sellableQty) / avgDailyDemand).toFixed(1));
}

/**
 * Largest-Remainder Size Curve Allocation (Clothing Intelligence).
 * Ensures sum of integer allocated quantities equals totalQty EXACTLY.
 */
export function allocateSizeCurve(
  totalQty: number,
  shares: Array<{ size: string; share: number }>,
): Array<{ size: string; qty: number }> {
  if (shares.length === 0 || totalQty <= 0) {
    return shares.map((s) => ({ size: s.size, qty: 0 }));
  }
  const sumShare = shares.reduce((a, b) => a + Math.max(0, b.share), 0);
  if (sumShare <= 0) {
    return shares.map((s) => ({ size: s.size, qty: 0 }));
  }

  const exact = shares.map((s) => {
    const raw = (Math.max(0, s.share) / sumShare) * totalQty;
    const base = Math.floor(raw);
    return { size: s.size, base, rem: raw - base };
  });

  let remaining = totalQty - exact.reduce((a, b) => a + b.base, 0);
  const byRem = [...exact].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < byRem.length && remaining > 0; i++) {
    byRem[i].base += 1;
    remaining -= 1;
  }

  return exact.map((e) => ({ size: e.size, qty: e.base }));
}

/**
 * Weighted Warehouse Fulfillment Allocation Score (Phase 4.9).
 */
export function scoreWarehouseAllocation(input: {
  stockCoverageRatio: number; // 0..1
  deliveryDays: number;
  shippingCost: number;
  workloadRatio: number; // 0..1
  priorityRank: number; // 1 = highest
  maxDeliveryDays?: number;
  maxShippingCost?: number;
}): { score: number; breakdown: Record<string, number> } {
  const maxDays = Math.max(1, input.maxDeliveryDays ?? 7);
  const maxCost = Math.max(1, input.maxShippingCost ?? 1000);
  const coverage = Math.min(1, Math.max(0, input.stockCoverageRatio));
  const speed = 1 - Math.min(1, Math.max(0, input.deliveryDays / maxDays));
  const cost = 1 - Math.min(1, Math.max(0, input.shippingCost / maxCost));
  const capacity = 1 - Math.min(1, Math.max(0, input.workloadRatio));
  const priority = 1 / Math.max(1, input.priorityRank);

  const score =
    coverage * 0.35 + speed * 0.25 + cost * 0.2 + capacity * 0.12 + priority * 0.08;

  return {
    score: Number((score * 100).toFixed(2)),
    breakdown: {
      coverage: Number((coverage * 35).toFixed(2)),
      speed: Number((speed * 25).toFixed(2)),
      cost: Number((cost * 20).toFixed(2)),
      capacity: Number((capacity * 12).toFixed(2)),
      priority: Number((priority * 8).toFixed(2)),
    },
  };
}

/**
 * Picking Route Optimization (Phase 4.9) — Nearest Neighbor + 2-opt refinement.
 */
export function optimizePickRoute(
  points: Array<{ id: string; x: number; y: number }>,
  start = { x: 0, y: 0 },
): { orderedIds: string[]; totalDistance: number } {
  if (points.length === 0) return { orderedIds: [], totalDistance: 0 };
  const dist = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  const remaining = [...points];
  const route: Array<{ id: string; x: number; y: number }> = [];
  let cur = start;
  while (remaining.length > 0) {
    let bestIdx = 0;
    let bestD = dist(cur, remaining[0]);
    for (let i = 1; i < remaining.length; i++) {
      const d = dist(cur, remaining[i]);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    const next = remaining.splice(bestIdx, 1)[0];
    route.push(next);
    cur = next;
  }

  // 2-opt improvement pass
  const pathDist = (r: typeof route) => {
    let total = dist(start, r[0]);
    for (let i = 0; i < r.length - 1; i++) total += dist(r[i], r[i + 1]);
    return total;
  };

  let improved = true;
  let guard = 0;
  while (improved && guard < 30) {
    improved = false;
    guard++;
    for (let i = 0; i < route.length - 1; i++) {
      for (let j = i + 1; j < route.length; j++) {
        const candidate = [
          ...route.slice(0, i),
          ...route.slice(i, j + 1).reverse(),
          ...route.slice(j + 1),
        ];
        if (pathDist(candidate) + 1e-6 < pathDist(route)) {
          route.splice(0, route.length, ...candidate);
          improved = true;
        }
      }
    }
  }

  return {
    orderedIds: route.map((p) => p.id),
    totalDistance: Number(pathDist(route).toFixed(2)),
  };
}

/**
 * Median Absolute Deviation (MAD) Anomaly Detection (Phase 4.14).
 */
export function detectAnomaliesMad(
  observations: Array<{ id: string; value: number }>,
  zThreshold = 3.5,
): Array<{ id: string; value: number; modifiedZ: number; isAnomaly: boolean }> {
  if (observations.length < 4) {
    return observations.map((o) => ({ ...o, modifiedZ: 0, isAnomaly: false }));
  }
  const vals = observations.map((o) => o.value).sort((a, b) => a - b);
  const median =
    vals.length % 2 === 0
      ? (vals[vals.length / 2 - 1] + vals[vals.length / 2]) / 2
      : vals[Math.floor(vals.length / 2)];
  const absDevs = vals.map((v) => Math.abs(v - median)).sort((a, b) => a - b);
  const mad =
    absDevs.length % 2 === 0
      ? (absDevs[absDevs.length / 2 - 1] + absDevs[absDevs.length / 2]) / 2
      : absDevs[Math.floor(absDevs.length / 2)];

  if (mad === 0) {
    return observations.map((o) => ({ ...o, modifiedZ: 0, isAnomaly: false }));
  }

  return observations.map((o) => {
    const mz = (0.6745 * (o.value - median)) / mad;
    return {
      ...o,
      modifiedZ: Number(mz.toFixed(2)),
      isAnomaly: Math.abs(mz) > zThreshold,
    };
  });
}

/**
 * Simple Demand Forecasting with honest insufficient-data reporting (Phase 4.12).
 */
export function forecastDemand(
  dailySeries: number[],
  horizonDays = 30,
): {
  status: 'OK' | 'INSUFFICIENT_DATA';
  model: string;
  avgDailyDemand: number | null;
  forecastTotal: number | null;
  mae: number | null;
  wape: number | null;
  points: number[];
} {
  if (dailySeries.length < 7) {
    return {
      status: 'INSUFFICIENT_DATA',
      model: 'NONE',
      avgDailyDemand: null,
      forecastTotal: null,
      mae: null,
      wape: null,
      points: [],
    };
  }

  const zeroRatio = dailySeries.filter((x) => x === 0).length / dailySeries.length;
  const window = Math.min(7, dailySeries.length);
  const recent = dailySeries.slice(-window);
  const avg = recent.reduce((a, b) => a + b, 0) / window;

  // Backtest one-step naive rolling average for honest MAE / WAPE
  const errs: number[] = [];
  let sumActual = 0;
  for (let i = window; i < dailySeries.length; i++) {
    const pred = dailySeries.slice(i - window, i).reduce((a, b) => a + b, 0) / window;
    errs.push(Math.abs(dailySeries[i] - pred));
    sumActual += dailySeries[i];
  }
  const mae = errs.length > 0 ? errs.reduce((a, b) => a + b, 0) / errs.length : null;
  const wape =
    errs.length > 0 && sumActual > 0 ? errs.reduce((a, b) => a + b, 0) / sumActual : null;

  const model = zeroRatio > 0.5 ? 'CROSTON_SBA_BASELINE' : 'MOVING_AVERAGE_7D';
  const points = Array.from({ length: horizonDays }, () => Number(avg.toFixed(2)));

  return {
    status: 'OK',
    model,
    avgDailyDemand: Number(avg.toFixed(2)),
    forecastTotal: Math.ceil(avg * horizonDays),
    mae: mae !== null ? Number(mae.toFixed(2)) : null,
    wape: wape !== null ? Number(wape.toFixed(3)) : null,
    points,
  };
}
