import {
  calculateCodSettlement,
  calculateShippingRate,
  computeTrackingFingerprint,
  haversineKm,
  rankCouriers,
  shouldAdvanceShipmentStatus,
} from './shipping-algorithms';

describe('Phase 6 (M08) Shipping & Multi-Courier Algorithms', () => {
  test('TEST 01 volumetric weight & rate slab matches specification (PKR 600)', () => {
    const res = calculateShippingRate({
      actualWeightKg: 1.2,
      lengthCm: 40,
      widthCm: 30,
      heightCm: 20,
      volumetricDivisor: 5000,
      includedWeightKg: 1,
      baseCharge: 200,
      incrementKg: 0.5,
      incrementCharge: 50,
    });
    expect(res.volumetricWeightKg).toBe(4.8);
    expect(res.chargeableWeightKg).toBe(5);
    expect(res.additionalIncrements).toBe(8);
    expect(res.totalCharge.toNumber()).toBe(600);
  });

  test('TEST 02 courier selection filters ineligible and honors strategies', () => {
    const base = [
      { id: 'c1', providerCode: 'TCS', serviceName: 'Overnight', shippingCost: 280, estimatedDays: 1, successRatePct: 96, rtoRatePct: 4, sampleSize: 500, codEligible: true, maxWeightKg: 20, requiresCod: true, actualWeightKg: 2 },
      { id: 'c2', providerCode: 'TRAX', serviceName: 'Economy', shippingCost: 210, estimatedDays: 3, successRatePct: 90, rtoRatePct: 10, sampleSize: 500, codEligible: true, maxWeightKg: 20, requiresCod: true, actualWeightKg: 2 },
      { id: 'c3', providerCode: 'NOCOD', serviceName: 'Air', shippingCost: 150, estimatedDays: 1, successRatePct: 99, rtoRatePct: 1, sampleSize: 500, codEligible: false, maxWeightKg: 20, requiresCod: true, actualWeightKg: 2 },
    ];
    const cheapest = rankCouriers(base, 'CHEAPEST');
    expect(cheapest.map((c) => c.providerCode)).toEqual(['TRAX', 'TCS']);

    const fastest = rankCouriers(base, 'FASTEST');
    expect(fastest[0].providerCode).toBe('TCS');
  });

  test('TEST 09 COD settlement variance matches specification (-150)', () => {
    const s = calculateCodSettlement({
      codCollected: 7500,
      shippingExpense: 250,
      codFee: 100,
      actualSettlement: 7000,
    });
    expect(s.expectedSettlement.toNumber()).toBe(7150);
    expect(s.variance.toNumber()).toBe(-150);
    expect(s.hasDiscrepancy).toBe(true);
  });

  test('TEST 06 & 07 tracking fingerprint dedup & out-of-order guard', () => {
    const fp1 = computeTrackingFingerprint('TCS123', 'DELIVERED', '2026-12-25T12:00:00Z', 'Lahore');
    const fp2 = computeTrackingFingerprint('TCS123', 'DELIVERED', '2026-12-25T12:00:00Z', 'Lahore');
    expect(fp1).toBe(fp2);
    expect(shouldAdvanceShipmentStatus('DELIVERED', 'IN_TRANSIT')).toBe(false);
    expect(shouldAdvanceShipmentStatus('IN_TRANSIT', 'OUT_FOR_DELIVERY')).toBe(true);
    expect(shouldAdvanceShipmentStatus('OUT_FOR_DELIVERY', 'DELIVERED')).toBe(true);
  });

  test('Haversine distance computes realistic Karachi-Lahore km estimate', () => {
    const km = haversineKm({ lat: 24.8607, lng: 67.0011 }, { lat: 31.5204, lng: 74.3587 });
    expect(km).toBeGreaterThan(1000);
    expect(km).toBeLessThan(1100);
  });
});
