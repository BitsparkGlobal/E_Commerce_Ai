import Decimal from 'decimal.js';
import {
  allocateDiscountLargestRemainder,
  calculateBundleAvailability,
  calculateOrderRiskScore,
  calculateOrderTotals,
  canTransitionOrderStatus,
  mergeCartItems,
  normalizePakistanPhone,
} from './order-algorithms';

describe('Phase 5 (M07) Order Management Algorithms', () => {
  test('TEST 01 exact order calculation matches specification (PKR 9,430 total, 2,000 advance, 7,430 COD)', () => {
    const res = calculateOrderTotals({
      lines: [
        { listPrice: 2000, quantity: 2, discountPct: 10 }, // 3600
        { listPrice: 4500, quantity: 1, discountPct: 20 }, // 3600
        { listPrice: 3000, quantity: 1 }, // 3000
      ],
      couponType: 'PERCENTAGE',
      couponValue: 10, // 1020
      shippingCharge: 250,
      advancePayment: 2000,
    });

    expect(res.merchandiseSubtotalAfterItemDiscounts.toNumber()).toBe(10200);
    expect(res.couponDiscountTotal.toNumber()).toBe(1020);
    expect(res.shippingCharge.toNumber()).toBe(250);
    expect(res.grandTotal.toNumber()).toBe(9430);
    expect(res.advancePayment.toNumber()).toBe(2000);
    expect(res.remainingCod.toNumber()).toBe(7430);
  });

  test('Largest-remainder discount allocation reconciles exact total', () => {
    const alloc = allocateDiscountLargestRemainder(
      [new Decimal(100), new Decimal(100), new Decimal(100)],
      new Decimal(10),
    );
    const sum = alloc.reduce((s, a) => s.plus(a), new Decimal(0));
    expect(sum.toNumber()).toBe(10);
  });

  test('Pakistan phone normalization formats all local variants consistently', () => {
    expect(normalizePakistanPhone('03001234567')).toBe('+923001234567');
    expect(normalizePakistanPhone('0300-1234567')).toBe('+923001234567');
    expect(normalizePakistanPhone('+923001234567')).toBe('+923001234567');
    expect(normalizePakistanPhone('3001234567')).toBe('+923001234567');
  });

  test('Order state machine blocks illegal transitions', () => {
    expect(canTransitionOrderStatus('DRAFT', 'CONFIRMED')).toBe(true);
    expect(canTransitionOrderStatus('CONFIRMED', 'PROCESSING')).toBe(true);
    expect(canTransitionOrderStatus('CANCELLED', 'CONFIRMED')).toBe(false);
    expect(canTransitionOrderStatus('CLOSED', 'PROCESSING')).toBe(false);
  });

  test('Risk scoring engine detects high-risk COD orders transparently', () => {
    const low = calculateOrderRiskScore({
      orderTotal: 4500,
      totalQuantity: 1,
      isCod: true,
      hasEmail: true,
      hasFullAddress: true,
    });
    expect(low.level).toBe('LOW');

    const high = calculateOrderRiskScore({
      orderTotal: 35000,
      totalQuantity: 12,
      isCod: true,
      hasEmail: false,
      hasFullAddress: false,
      recentSamePhoneOrders: 3,
    });
    expect(high.level).toBe('REVIEW');
    expect(high.score).toBe(100);
    expect(high.signals.length).toBeGreaterThanOrEqual(4);
  });

  test('Bundle availability uses minimum floor across components', () => {
    expect(
      calculateBundleAvailability([
        { requiredQty: 2, sellableStock: 11 }, // 5
        { requiredQty: 1, sellableStock: 3 }, // 3
      ]),
    ).toBe(3);
  });

  test('Guest + Authenticated cart merge combines matching variants', () => {
    const merged = mergeCartItems(
      [{ variantId: 'v1', quantity: 2 }, { variantId: 'v2', quantity: 1 }],
      [{ variantId: 'v1', quantity: 3 }],
    );
    expect(merged).toEqual([
      { variantId: 'v1', quantity: 5 },
      { variantId: 'v2', quantity: 1 },
    ]);
  });
});
