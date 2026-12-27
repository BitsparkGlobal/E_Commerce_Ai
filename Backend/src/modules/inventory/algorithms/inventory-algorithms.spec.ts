import {
  allocateLandedCost,
  allocateSizeCurve,
  calculateDaysOfStock,
  calculateEoq,
  calculateReorderPoint,
  calculateSafetyStock,
  classifyAbc,
  classifyXyz,
  computeFifoCost,
  computeMovingWeightedAverage,
  detectAnomaliesMad,
  forecastDemand,
  optimizePickRoute,
  scoreWarehouseAllocation,
} from './inventory-algorithms';

describe('Phase 4 Enterprise Inventory & Warehouse Algorithms', () => {
  test('FIFO costing matches exact specification example (100@100 + 100@120, issue 120 -> COGS 12400, rem 9600)', () => {
    const res = computeFifoCost(
      [
        { receivedQty: 100, remainingQty: 100, unitCost: 100 },
        { receivedQty: 100, remainingQty: 100, unitCost: 120 },
      ],
      120,
    );
    expect(res.cogs.toNumber()).toBe(12400);
    expect(res.remainingQty).toBe(80);
    expect(res.remainingValue.toNumber()).toBe(9600);
  });

  test('Moving Weighted Average matches specification (100@100 + 100@120 -> avg 110)', () => {
    const avg = computeMovingWeightedAverage(100, 100, 100, 120);
    expect(avg.toNumber()).toBe(110);
    expect(avg.times(120).toNumber()).toBe(13200);
    expect(avg.times(80).toNumber()).toBe(8800);
  });

  test('Landed cost allocation reconciles rounding residual exactly', () => {
    const alloc = allocateLandedCost(
      [
        { id: 'a', basisValue: 1 },
        { id: 'b', basisValue: 1 },
        { id: 'c', basisValue: 1 },
      ],
      100,
    );
    const total = alloc.reduce((s, x) => s + x.allocated.toNumber(), 0);
    expect(Number(total.toFixed(2))).toBe(100);
  });

  test('ABC & XYZ classification handle Pareto shares and variability', () => {
    const abc = classifyAbc([
      { id: 'p1', annualValue: 80000 },
      { id: 'p2', annualValue: 15000 },
      { id: 'p3', annualValue: 5000 },
      { id: 'p4', annualValue: 0 },
    ]);
    expect(abc.find((x) => x.id === 'p1')?.abcClass).toBe('A');
    expect(abc.find((x) => x.id === 'p2')?.abcClass).toBe('B');
    expect(abc.find((x) => x.id === 'p3')?.abcClass).toBe('C');
    expect(abc.find((x) => x.id === 'p4')?.abcClass).toBe('NEW');

    expect(classifyXyz([10, 11, 9, 10, 10]).xyzClass).toBe('X');
    expect(classifyXyz([0, 0, 50, 0, 0, 40]).xyzClass).toBe('Z');
    expect(classifyXyz([5]).xyzClass).toBe('INSUFFICIENT');
  });

  test('Safety stock, ROP, EOQ, and days of stock formulas', () => {
    const ss = calculateSafetyStock(4, 9, 1.65);
    expect(ss).toBe(Math.ceil(1.65 * 4 * 3));
    expect(calculateReorderPoint(10, 7, ss)).toBe(70 + ss);
    expect(calculateEoq(1200, 150, 10)).toBe(190);
    expect(calculateDaysOfStock(100, 5)).toBe(20);
    expect(calculateDaysOfStock(100, 0)).toBeNull();
  });

  test('Largest-remainder size curve sums strictly to total requested qty', () => {
    const res = allocateSizeCurve(200, [
      { size: 'S', share: 0.15 },
      { size: 'M', share: 0.35 },
      { size: 'L', share: 0.3 },
      { size: 'XL', share: 0.2 },
    ]);
    expect(res).toEqual([
      { size: 'S', qty: 30 },
      { size: 'M', qty: 70 },
      { size: 'L', qty: 60 },
      { size: 'XL', qty: 40 },
    ]);

    const odd = allocateSizeCurve(10, [
      { size: 'S', share: 1 },
      { size: 'M', share: 1 },
      { size: 'L', share: 1 },
    ]);
    expect(odd.reduce((a, b) => a + b.qty, 0)).toBe(10);
  });

  test('Warehouse allocation scoring prefers full coverage and low cost', () => {
    const fast = scoreWarehouseAllocation({
      stockCoverageRatio: 1,
      deliveryDays: 1,
      shippingCost: 150,
      workloadRatio: 0.2,
      priorityRank: 1,
    });
    const slow = scoreWarehouseAllocation({
      stockCoverageRatio: 0.5,
      deliveryDays: 5,
      shippingCost: 600,
      workloadRatio: 0.8,
      priorityRank: 3,
    });
    expect(fast.score).toBeGreaterThan(slow.score);
  });

  test('2-opt pick route orders bins concisely', () => {
    const route = optimizePickRoute([
      { id: 'far', x: 10, y: 0 },
      { id: 'near', x: 1, y: 0 },
      { id: 'mid', x: 5, y: 0 },
    ]);
    expect(route.orderedIds).toEqual(['near', 'mid', 'far']);
    expect(route.totalDistance).toBe(10);
  });

  test('MAD anomaly detection flags extreme outlier', () => {
    const res = detectAnomaliesMad([
      { id: 'a', value: 10 },
      { id: 'b', value: 11 },
      { id: 'c', value: 10 },
      { id: 'd', value: 9 },
      { id: 'e', value: 12 },
      { id: 'outlier', value: 150 },
    ]);
    expect(res.find((x) => x.id === 'outlier')?.isAnomaly).toBe(true);
    expect(res.find((x) => x.id === 'a')?.isAnomaly).toBe(false);
  });

  test('Demand forecast reports insufficient data honestly when < 7 points', () => {
    expect(forecastDemand([1, 2, 3]).status).toBe('INSUFFICIENT_DATA');
    const ok = forecastDemand([10, 12, 11, 13, 10, 12, 11, 14, 10, 12], 14);
    expect(ok.status).toBe('OK');
    expect(ok.forecastTotal).toBeGreaterThan(100);
  });
});
