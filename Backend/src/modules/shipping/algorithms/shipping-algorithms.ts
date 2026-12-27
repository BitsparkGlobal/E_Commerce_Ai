import crypto from 'node:crypto';
import Decimal from 'decimal.js';

export interface RateCalculationInput {
  actualWeightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  volumetricDivisor: number;
  includedWeightKg: number;
  baseCharge: number | string | Decimal;
  incrementKg: number;
  incrementCharge: number | string | Decimal;
  fuelSurchargePct?: number;
  codFeeFixed?: number | string | Decimal;
}

export interface RateCalculationResult {
  actualWeightKg: number;
  volumetricWeightKg: number;
  chargeableWeightKg: number;
  additionalIncrements: number;
  baseCharge: Decimal;
  incrementTotal: Decimal;
  fuelSurcharge: Decimal;
  codFee: Decimal;
  totalCharge: Decimal;
}

/**
 * Volumetric & Chargeable Weight Rate Slab Algorithm (Phase 6.7 / TEST 01).
 */
export function calculateShippingRate(input: RateCalculationInput): RateCalculationResult {
  const divisor = Math.max(1, input.volumetricDivisor || 5000);
  const volumetricRaw = (Math.max(0, input.lengthCm) * Math.max(0, input.widthCm) * Math.max(0, input.heightCm)) / divisor;
  const volumetricWeightKg = new Decimal(volumetricRaw).toDecimalPlaces(2).toNumber();
  const rawChargeable = Math.max(Math.max(0, input.actualWeightKg), volumetricWeightKg);

  const incStep = Math.max(0.1, input.incrementKg || 0.5);
  const chargeableWeightKg = Number((Math.ceil(rawChargeable / incStep) * incStep).toFixed(2));
  const excess = Math.max(0, chargeableWeightKg - Math.max(0, input.includedWeightKg));
  const additionalIncrements = Math.ceil(excess / incStep - 1e-9);

  const base = new Decimal(input.baseCharge);
  const incTotal = new Decimal(input.incrementCharge).times(additionalIncrements).toDecimalPlaces(2);
  const subtotal = base.plus(incTotal);
  const fuel = input.fuelSurchargePct
    ? subtotal.times(input.fuelSurchargePct).dividedBy(100).toDecimalPlaces(2)
    : new Decimal(0);
  const codFee = new Decimal(input.codFeeFixed ?? 0).toDecimalPlaces(2);

  return {
    actualWeightKg: input.actualWeightKg,
    volumetricWeightKg,
    chargeableWeightKg,
    additionalIncrements,
    baseCharge: base.toDecimalPlaces(2),
    incrementTotal: incTotal,
    fuelSurcharge: fuel,
    codFee,
    totalCharge: subtotal.plus(fuel).plus(codFee).toDecimalPlaces(2),
  };
}

export type SelectionStrategy =
  | 'BALANCED'
  | 'CHEAPEST'
  | 'FASTEST'
  | 'HIGHEST_SUCCESS'
  | 'LOWEST_RTO';

export interface CourierCandidate {
  id: string;
  providerCode: string;
  serviceName: string;
  shippingCost: number;
  estimatedDays: number;
  successRatePct: number;
  rtoRatePct: number;
  sampleSize: number;
  codEligible: boolean;
  maxWeightKg: number;
  requiresCod: boolean;
  actualWeightKg: number;
}

const STRATEGY_WEIGHTS: Record<
  SelectionStrategy,
  { success: number; cost: number; speed: number; rto: number }
> = {
  BALANCED: { success: 0.3, cost: 0.25, speed: 0.25, rto: 0.2 },
  CHEAPEST: { success: 0.15, cost: 0.6, speed: 0.15, rto: 0.1 },
  FASTEST: { success: 0.15, cost: 0.15, speed: 0.6, rto: 0.1 },
  HIGHEST_SUCCESS: { success: 0.6, cost: 0.1, speed: 0.1, rto: 0.2 },
  LOWEST_RTO: { success: 0.2, cost: 0.1, speed: 0.1, rto: 0.6 },
};

/**
 * Constrained Multi-Criteria Decision Engine with Bayesian smoothing (Phase 6.8 / TEST 02).
 */
export function rankCouriers(
  candidates: CourierCandidate[],
  strategy: SelectionStrategy = 'BALANCED',
) {
  const eligible = candidates.filter((c) => {
    if (c.requiresCod && !c.codEligible) return false;
    if (c.actualWeightKg > c.maxWeightKg) return false;
    return true;
  });

  if (eligible.length === 0) return [];

  const smooth = (pct: number, n: number, prior = 90) =>
    ((pct * n) + prior * 20) / (n + 20);

  const costs = eligible.map((c) => c.shippingCost);
  const days = eligible.map((c) => c.estimatedDays);
  const minCost = Math.min(...costs);
  const maxCost = Math.max(...costs);
  const minDay = Math.min(...days);
  const maxDay = Math.max(...days);
  const w = STRATEGY_WEIGHTS[strategy];

  return eligible
    .map((c) => {
      const sSuccess = smooth(c.successRatePct, c.sampleSize, 90) / 100;
      const sRto = 1 - smooth(c.rtoRatePct, c.sampleSize, 8) / 100;
      const sCost = maxCost === minCost ? 1 : 1 - (c.shippingCost - minCost) / (maxCost - minCost);
      const sSpeed = maxDay === minDay ? 1 : 1 - (c.estimatedDays - minDay) / (maxDay - minDay);
      const score = (sSuccess * w.success + sCost * w.cost + sSpeed * w.speed + sRto * w.rto) * 100;
      return {
        ...c,
        score: Number(score.toFixed(2)),
        confidence: c.sampleSize >= 100 ? 'HIGH' : c.sampleSize >= 20 ? 'MEDIUM' : 'LOW_SAMPLE',
      };
    })
    .sort((a, b) => b.score - a.score);
}

/**
 * COD Settlement & Variance Formula (Phase 6.16 / TEST 09).
 */
export function calculateCodSettlement(input: {
  codCollected: number | string | Decimal;
  shippingExpense: number | string | Decimal;
  codFee: number | string | Decimal;
  otherDeductions?: number | string | Decimal;
  actualSettlement: number | string | Decimal;
}) {
  const collected = new Decimal(input.codCollected);
  const deductions = new Decimal(input.shippingExpense)
    .plus(input.codFee)
    .plus(input.otherDeductions ?? 0)
    .toDecimalPlaces(2);
  const expectedSettlement = collected.minus(deductions).toDecimalPlaces(2);
  const actual = new Decimal(input.actualSettlement).toDecimalPlaces(2);
  const variance = actual.minus(expectedSettlement).toDecimalPlaces(2);
  return {
    codCollected: collected.toDecimalPlaces(2),
    deductions,
    expectedSettlement,
    actualSettlement: actual,
    variance,
    hasDiscrepancy: !variance.isZero(),
  };
}

/**
 * Shipment Tracking Fingerprint Deduplication & Out-of-Order Guard (Phase 6.13 / TEST 06 & 07).
 */
export function computeTrackingFingerprint(
  trackingNumber: string,
  providerStatus: string,
  eventTimestampIso: string,
  location = '',
): string {
  return crypto
    .createHash('sha256')
    .update(`${trackingNumber}|${providerStatus}|${eventTimestampIso}|${location}`)
    .digest('hex')
    .slice(0, 48);
}

const SHIPMENT_RANK: Record<string, number> = {
  DRAFT: 0,
  BOOKED: 10,
  LABEL_GENERATED: 15,
  AWAITING_PICKUP: 20,
  HANDED_OVER: 30,
  IN_TRANSIT: 40,
  ARRIVED_AT_DESTINATION: 50,
  OUT_FOR_DELIVERY: 60,
  DELIVERY_ATTEMPTED: 65,
  DELIVERY_FAILED: 68,
  DELIVERED: 100,
  RTO_INITIATED: 80,
  RTO_DELIVERED: 90,
  RETURN_RECEIVED: 100,
  CANCELLED: 100,
};

export function shouldAdvanceShipmentStatus(
  currentStatus: string,
  incomingStatus: string,
): boolean {
  const curRank = SHIPMENT_RANK[currentStatus] ?? 0;
  const incRank = SHIPMENT_RANK[incomingStatus] ?? 0;
  if (curRank >= 100) return false; // Terminal state never regresses
  return incRank >= curRank;
}

/**
 * Haversine approximate geographic distance in km (Phase 6.17).
 */
export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return Number((2 * R * Math.asin(Math.sqrt(h))).toFixed(2));
}
