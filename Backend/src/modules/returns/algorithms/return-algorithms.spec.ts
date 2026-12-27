import {
  RETURN_TRANSITIONS,
  allocateUnitRefunds,
  calculateExchangeDifference,
  calculateRefundableAmount,
  calculateReturnRiskScore,
  calculateReturnableQuantity,
  canTransition,
  scoreInspectionChecklist,
  validateReturnWindow,
  wilsonConfidenceInterval,
} from './return-algorithms';

describe('Phase 7 Return, Exchange & Refund Algorithms (M09)', () => {
  it('Example A — Even size exchange (Rs. 2,000 → Rs. 2,000, shipping waived)', () => {
    const res = calculateExchangeDifference({
      originalPaidCredit: 2000,
      replacementPrice: 2000,
      exchangeShippingFee: 250,
      waiveShipping: true,
    });
    expect(res.priceDifference.toNumber()).toBe(0);
    expect(res.outcome).toBe('EVEN_EXCHANGE');
  });

  it('Example B — More expensive exchange (2,500 → 3,500 + 250 shipping = customer owes 1,250)', () => {
    const res = calculateExchangeDifference({
      originalPaidCredit: 2500,
      replacementPrice: 3500,
      exchangeShippingFee: 250,
    });
    expect(res.priceDifference.toNumber()).toBe(1250);
    expect(res.customerOwes.toNumber()).toBe(1250);
    expect(res.outcome).toBe('CUSTOMER_PAYS');
  });

  it('Example C — Cheaper exchange (4,000 → 3,000 + 250 shipping = refund/credit 750)', () => {
    const res = calculateExchangeDifference({
      originalPaidCredit: 4000,
      replacementPrice: 3000,
      exchangeShippingFee: 250,
    });
    expect(res.priceDifference.toNumber()).toBe(-750);
    expect(res.customerRefundOrCredit.toNumber()).toBe(750);
    expect(res.outcome).toBe('CUSTOMER_CREDIT');
  });

  it('Example D — Discounted partial refund (2,000 - 10% - 10% coupon - 150 return = 1,470)', () => {
    const res = calculateRefundableAmount({
      originalUnitPrice: 2000,
      productDiscountPct: 10,
      allocatedCouponPerUnit: 180,
      quantity: 1,
      returnShippingFee: 150,
    });
    expect(res.afterProductDiscPerUnit.toNumber()).toBe(1800);
    expect(res.netPaidPerUnit.toNumber()).toBe(1620);
    expect(res.netRefund.toNumber()).toBe(1470);
    expect(res.cappedByCeiling).toBe(false);
  });

  it('TEST 07 — Largest-remainder rounding (PKR 1,000 across 3 units sums to 1,000.00)', () => {
    const units = allocateUnitRefunds(1000, 3);
    expect(units.map((u) => u.toNumber())).toEqual([333.33, 333.33, 333.34]);
    const sum = units.reduce((a, b) => a + b.toNumber(), 0);
    expect(Number(sum.toFixed(2))).toBe(1000);
  });

  it('Enforces refund ceiling strictly', () => {
    const res = calculateRefundableAmount({
      originalUnitPrice: 3000,
      quantity: 2,
      refundCeiling: 4500,
    });
    expect(res.netRefund.toNumber()).toBe(4500);
    expect(res.cappedByCeiling).toBe(true);
  });

  it('Calculates returnable quantity and delivery-based return window', () => {
    expect(
      calculateReturnableQuantity({ deliveredQty: 5, previouslyReturnedQty: 2, activeClaimQty: 1 }),
    ).toBe(2);
    const now = new Date('2026-12-25T00:00:00Z');
    const within = validateReturnWindow({
      deliveredAt: new Date('2026-12-20T00:00:00Z'),
      windowDays: 14,
      now,
    });
    expect(within.eligible).toBe(true);
    const expired = validateReturnWindow({
      deliveredAt: new Date('2026-12-01T00:00:00Z'),
      windowDays: 14,
      now,
    });
    expect(expired.eligible).toBe(false);
    const defective = validateReturnWindow({
      deliveredAt: new Date('2026-01-01T00:00:00Z'),
      windowDays: 14,
      now,
      isDefectiveException: true,
    });
    expect(defective.eligible).toBe(true);
  });

  it('Scores clothing inspection checklist and rejects wrong product as Grade E', () => {
    const perfect = scoreInspectionChecklist({
      correctProduct: true,
      correctColorSize: true,
      originalTags: true,
      fabricIntact: true,
      noStainsOrOdor: true,
      noVisibleWear: true,
    });
    expect(perfect.grade).toBe('A');
    expect(perfect.recommendedDisposition).toBe('RESTOCK');

    const wrong = scoreInspectionChecklist({
      correctProduct: false,
      correctColorSize: true,
      originalTags: true,
      fabricIntact: true,
      noStainsOrOdor: true,
      noVisibleWear: true,
    });
    expect(wrong.grade).toBe('E');
  });

  it('Validates state machine transitions, risk scoring & Wilson CI', () => {
    expect(canTransition(RETURN_TRANSITIONS, 'SUBMITTED', 'APPROVED')).toBe(true);
    expect(canTransition(RETURN_TRANSITIONS, 'CLOSED', 'APPROVED')).toBe(false);

    const risk = calculateReturnRiskScore({
      requestedQty: 3,
      deliveredQty: 2,
      priorReturnsCount: 4,
      isMissingOrWrongItem: true,
      hasEvidence: false,
      orderValue: 30000,
    });
    expect(risk.level).toBe('REVIEW');
    expect(risk.signals.length).toBe(4);

    const ci = wilsonConfidenceInterval(10, 100);
    expect(ci.rate).toBe(10);
    expect(ci.sufficientSample).toBe(true);
  });
});
