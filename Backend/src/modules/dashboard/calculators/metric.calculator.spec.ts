import { MetricCalculator } from './metric.calculator';

describe('MetricCalculator (Phase 2.10 audit)', () => {
  it('computes grossSales accurately without floating-point drift', () => {
    const total = MetricCalculator.grossSales([
      { unitPrice: '19.99', quantity: 3 },
      { unitPrice: '0.1', quantity: 2 },
    ]);
    expect(total.toFixed(2)).toBe('60.17');
  });

  it('computes netSales clamping negative values to 0 (full refunds + discounts)', () => {
    expect(
      MetricCalculator.netSales({ grossSales: '100', discounts: '10', returnsAndAllowances: '25' }).toFixed(2),
    ).toBe('65.00');
    expect(
      MetricCalculator.netSales({ grossSales: '50', discounts: '30', returnsAndAllowances: '40' }).toFixed(2),
    ).toBe('0.00');
  });

  it('handles gross profit, negative profit, and margin percentage edge cases', () => {
    expect(MetricCalculator.grossProfit('1000', '600').toFixed(2)).toBe('400.00');
    expect(MetricCalculator.grossProfit('500', '750').toFixed(2)).toBe('-250.00');
    expect(MetricCalculator.grossMarginPercent('400', '1000')).toBe(40);
    expect(MetricCalculator.grossMarginPercent('-250', '500')).toBe(-50);
    expect(MetricCalculator.grossMarginPercent('100', '0')).toBeNull();
  });

  it('computes AOV safely for zero orders and large monetary amounts', () => {
    expect(MetricCalculator.averageOrderValue('500', 0)).toBeNull();
    expect(MetricCalculator.averageOrderValue('1000', 3)?.toFixed(2)).toBe('333.33');
    expect(MetricCalculator.averageOrderValue('99999999.99', 3)?.toFixed(2)).toBe('33333333.33');
  });

  it('computes conversion, return, cancellation, and repeat purchase rates', () => {
    expect(MetricCalculator.conversionRate(120, 1000)).toBe(12);
    expect(MetricCalculator.conversionRate(10, 0)).toBeNull();
    expect(MetricCalculator.returnRate(5, 200)).toBe(2.5);
    expect(MetricCalculator.cancellationRate(15, 300)).toBe(5);
    expect(MetricCalculator.repeatPurchaseRate(42, 100)).toBe(42);
  });

  it('returns null growthRate when previous is zero, null, undefined, or negative', () => {
    expect(MetricCalculator.growthRate(100, 0)).toBeNull();
    expect(MetricCalculator.growthRate(100, null)).toBeNull();
    expect(MetricCalculator.growthRate(100, undefined)).toBeNull();
    expect(MetricCalculator.growthRate(100, -50)).toBeNull();
    expect(MetricCalculator.growthRate(125, 100)).toBe(25);
  });

  it('neutralizes CSV/Excel formula injection payloads', () => {
    expect(MetricCalculator.sanitizeSpreadsheetCell('=CMD|calc')).toBe("'=CMD|calc");
    expect(MetricCalculator.sanitizeSpreadsheetCell('+1+1')).toBe("'+1+1");
    expect(MetricCalculator.sanitizeSpreadsheetCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(MetricCalculator.sanitizeSpreadsheetCell('-10')).toBe("'-10");
    expect(MetricCalculator.sanitizeSpreadsheetCell('Normal text')).toBe('Normal text');
  });
});
