import {
  calculateCustomerContribution,
  calculateRfmScores,
  calculateTimeDecayedPreference,
  evaluateSegmentRule,
  jaroWinklerSimilarity,
  levenshteinDistance,
  recommendSizeFromMeasurements,
  sanitizeCsvCell,
  scoreDuplicateCandidate,
  toCanonicalCm,
} from './crm-algorithms';

describe('Phase 8 CRM Algorithms (M10)', () => {
  it('Computes Jaro-Winkler, Levenshtein & non-auto-merge duplicate scoring', () => {
    expect(levenshteinDistance('Ahmed', 'Ahmad')).toBe(1);
    expect(jaroWinklerSimilarity('Ahmed Khan', 'Ahmad Khan')).toBeGreaterThan(0.9);
    const dup = scoreDuplicateCandidate(
      { name: 'Ahmed Khan', email: 'ahmed@forme.pk', phone: '+923001234567', city: 'Karachi' },
      { name: 'Ahmad Khan', email: 'ahmed@forme.pk', phone: '+923001234567', city: 'Karachi' },
    );
    expect(dup.score).toBeGreaterThanOrEqual(80);
    expect(dup.requiresManualReview).toBe(true);
  });

  it('TEST 06 — RFM scoring handles Champions, New, At Risk & zero-order profiles', () => {
    const res = calculateRfmScores([
      { customerId: 'champ', recencyDays: 5, frequency: 12, monetary: 80000 },
      { customerId: 'new', recencyDays: 4, frequency: 1, monetary: 4000 },
      { customerId: 'zero', recencyDays: null, frequency: 0, monetary: 0 },
      { customerId: 'lost', recencyDays: 180, frequency: 3, monetary: 60000 },
    ]);
    expect(res.find((r) => r.customerId === 'champ')?.segment).toBe('Champions');
    expect(res.find((r) => r.customerId === 'champ')?.rfmCode).toBe('555');
    expect(res.find((r) => r.customerId === 'new')?.segment).toBe('New Customers');
    expect(res.find((r) => r.customerId === 'zero')?.segment).toBe('Hibernating');
    expect(res.find((r) => r.customerId === 'lost')?.segment).toBe('Cannot Lose');
  });

  it('TEST 03 — Exact customer contribution reconciliation (PKR 2,960)', () => {
    const c = calculateCustomerContribution({
      deliveredMerchandise: 9180,
      merchandiseRefunds: 1620,
      retainedShippingRevenue: 250,
      netFulfillmentCogs: 4500,
      outboundShippingExpense: 250,
      paymentFees: 100,
    });
    expect(c.netMerchandise.toNumber()).toBe(7560);
    expect(c.merchandiseGrossProfit.toNumber()).toBe(3060);
    expect(c.directContribution.toNumber()).toBe(2960);
  });

  it('Time-decayed preference scoring weights recent retained items higher', () => {
    const recent = calculateTimeDecayedPreference([{ weight: 10, ageInDays: 5, quantity: 1 }]);
    const old = calculateTimeDecayedPreference([{ weight: 10, ageInDays: 180, quantity: 1 }]);
    expect(recent).toBeGreaterThan(old);
  });

  it('Canonical measurement conversion & size recommendation', () => {
    expect(toCanonicalCm(40, 'IN')).toBe(101.6);
    const rec = recommendSizeFromMeasurements(
      { chest: 102, waist: 86, shoulder: 46 },
      [
        { size: 'M', measurementsCm: { chest: 96, waist: 80, shoulder: 44 }, availableStock: 10 },
        { size: 'L', measurementsCm: { chest: 103, waist: 87, shoulder: 46 }, availableStock: 8 },
        { size: 'XL', measurementsCm: { chest: 110, waist: 94, shoulder: 49 }, availableStock: 5 },
      ],
    );
    expect(rec.recommendedSize).toBe('L');
    expect(rec.confidence).toBe('HIGH');

    const empty = recommendSizeFromMeasurements({}, []);
    expect(empty.confidence).toBe('INSUFFICIENT_DATA');
  });

  it('TEST 05 — Dynamic segment rule compiler & CSV formula protection', () => {
    const rules = [
      { field: 'city' as const, op: 'EQ' as const, value: 'Karachi' },
      { field: 'netSpending' as const, op: 'GTE' as const, value: 20000 },
      { field: 'orderCount' as const, op: 'GTE' as const, value: 3 },
    ];
    expect(evaluateSegmentRule({ city: 'Karachi', netSpending: 25000, orderCount: 4, storeCredit: 0 }, rules)).toBe(true);
    expect(evaluateSegmentRule({ city: 'Karachi', netSpending: 15000, orderCount: 4, storeCredit: 0 }, rules)).toBe(false);
    expect(sanitizeCsvCell('=SUM(A1:A10)')).toBe('"\'=SUM(A1:A10)"');
  });
});
