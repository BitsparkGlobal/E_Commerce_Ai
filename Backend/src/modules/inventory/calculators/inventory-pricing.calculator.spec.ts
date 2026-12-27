import {
  DiscountCalculator,
  InventoryMath,
  resolveEffectivePrice,
} from './inventory-pricing.calculator';

describe('Phase 3.13 Inventory & Discount Calculators', () => {
  it('calculates the 3 discount modes accurately and warns on zero gross profit', () => {
    // Mode A: 50% off Rs. 200 (cost Rs. 100) -> sale Rs. 100, GP Rs. 0 warning
    const pct = DiscountCalculator.calculate({
      regularPrice: 200,
      costPrice: 100,
      discountType: 'PERCENTAGE',
      discountValue: 50,
    });
    expect(pct.salePrice).toBe(100);
    expect(pct.discountAmount).toBe(100);
    expect(pct.saleGrossProfit).toBe(0);
    expect(pct.saleGrossMarginPercent).toBe(0);
    expect(pct.warning).toContain('zero');

    // Mode B: Fixed Rs. 50 off Rs. 200 -> sale Rs. 150 (25%)
    const fixed = DiscountCalculator.calculate({
      regularPrice: 200,
      costPrice: 100,
      discountType: 'FIXED',
      discountValue: 50,
    });
    expect(fixed.salePrice).toBe(150);
    expect(fixed.discountPercent).toBe(25);
    expect(fixed.saleGrossProfit).toBe(50);

    // Mode C: Direct sale price Rs. 120 -> Rs. 80 off (40%)
    const direct = DiscountCalculator.calculate({
      regularPrice: 200,
      costPrice: 100,
      discountType: 'DIRECT_SALE',
      discountValue: 120,
    });
    expect(direct.discountAmount).toBe(80);
    expect(direct.discountPercent).toBe(40);
    expect(direct.saleGrossProfit).toBe(20);
  });

  it('summarizes the exact Blue (750) + Black (700) = 1450 units scenario', () => {
    const rows = [
      ...[200, 300, 150, 100].map((onHand) => ({ onHand, reserved: 0, costPrice: 100, regularPrice: 200, salePrice: 100 })),
      ...[100, 200, 250, 150].map((onHand) => ({ onHand, reserved: 0, costPrice: 100, regularPrice: 200, salePrice: 100 })),
    ];
    const summary = InventoryMath.summarize(rows);
    expect(summary.totalOnHand).toBe(1450);
    expect(summary.totalInventoryCost).toBe(145000);
    expect(summary.regularRetailValue).toBe(290000);
    expect(summary.discountedRetailValue).toBe(145000);
    expect(summary.potentialGrossProfitRegular).toBe(145000);
    expect(summary.potentialGrossProfitSale).toBe(0);
    expect(summary.zeroProfitWarning).toBe(true);
  });

  it('classifies stock status thresholds accurately', () => {
    expect(InventoryMath.classifyStockLevel(300, 30, 10)).toBe('IN_STOCK');
    expect(InventoryMath.classifyStockLevel(20, 30, 10)).toBe('LOW');
    expect(InventoryMath.classifyStockLevel(5, 30, 10)).toBe('CRITICAL');
    expect(InventoryMath.classifyStockLevel(0, 30, 10)).toBe('OUT_OF_STOCK');
  });

  it('resolves scheduled sale price before, during, and after the [startAt, endAt) window', () => {
    const schedule = {
      id: 'sale-1',
      variantId: null,
      colorCode: 'BLU',
      salePrice: 100,
      discountAmount: 100,
      discountPercent: 50,
      startAt: new Date('2027-01-01T00:00:00.000Z'),
      endAt: new Date('2027-01-11T00:00:00.000Z'),
      status: 'SCHEDULED',
    };

    const before = resolveEffectivePrice({
      regularPrice: 200,
      variantId: 'v-1',
      colorCode: 'BLU',
      schedules: [schedule],
      nowUtc: new Date('2026-12-31T23:59:59.000Z'),
    });
    expect(before.onSale).toBe(false);
    expect(before.effectivePrice).toBe(200);

    const during = resolveEffectivePrice({
      regularPrice: 200,
      variantId: 'v-1',
      colorCode: 'BLU',
      schedules: [schedule],
      nowUtc: new Date('2027-01-05T12:00:00.000Z'),
    });
    expect(during.onSale).toBe(true);
    expect(during.effectivePrice).toBe(100);

    const after = resolveEffectivePrice({
      regularPrice: 200,
      variantId: 'v-1',
      colorCode: 'BLU',
      schedules: [schedule],
      nowUtc: new Date('2027-01-11T00:00:00.000Z'),
    });
    expect(after.onSale).toBe(false);
    expect(after.effectivePrice).toBe(200);
  });
});
