import Decimal from 'decimal.js';

// ============================================================================
// STATE MACHINES (Independent lifecycles for Return, Exchange, Refund)
// ============================================================================

export const RETURN_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ['SUBMITTED', 'CANCELLED'],
  SUBMITTED: ['UNDER_REVIEW', 'ADDITIONAL_INFORMATION_REQUIRED', 'APPROVED', 'PARTIALLY_APPROVED', 'REJECTED', 'CANCELLED'],
  UNDER_REVIEW: ['ADDITIONAL_INFORMATION_REQUIRED', 'APPROVED', 'PARTIALLY_APPROVED', 'REJECTED', 'DISPUTED', 'CANCELLED'],
  ADDITIONAL_INFORMATION_REQUIRED: ['SUBMITTED', 'UNDER_REVIEW', 'REJECTED', 'CANCELLED'],
  APPROVED: ['AWAITING_PICKUP', 'IN_TRANSIT', 'RECEIVED', 'DISPUTED', 'CANCELLED'],
  PARTIALLY_APPROVED: ['AWAITING_PICKUP', 'IN_TRANSIT', 'RECEIVED', 'DISPUTED', 'CANCELLED'],
  AWAITING_PICKUP: ['IN_TRANSIT', 'RECEIVED', 'CANCELLED'],
  IN_TRANSIT: ['PARTIALLY_RECEIVED', 'RECEIVED', 'DISPUTED'],
  PARTIALLY_RECEIVED: ['RECEIVED', 'INSPECTION_PENDING', 'INSPECTED', 'DISPUTED'],
  RECEIVED: ['INSPECTION_PENDING', 'INSPECTED', 'DISPUTED'],
  INSPECTION_PENDING: ['INSPECTED', 'DISPUTED'],
  INSPECTED: ['RESOLUTION_PENDING', 'RESOLVED', 'DISPUTED'],
  RESOLUTION_PENDING: ['RESOLVED', 'DISPUTED'],
  RESOLVED: ['CLOSED', 'DISPUTED'],
  DISPUTED: ['UNDER_REVIEW', 'RESOLVED', 'REJECTED', 'CLOSED'],
  REJECTED: ['DISPUTED', 'CLOSED'],
  CANCELLED: ['CLOSED'],
  CLOSED: [],
};

export const EXCHANGE_TRANSITIONS: Record<string, string[]> = {
  REQUESTED: ['ELIGIBILITY_CHECKED', 'STOCK_PENDING', 'STOCK_RESERVED', 'APPROVED', 'CANCELLED'],
  ELIGIBILITY_CHECKED: ['STOCK_PENDING', 'STOCK_RESERVED', 'APPROVED', 'CANCELLED'],
  STOCK_PENDING: ['STOCK_RESERVED', 'CANCELLED', 'EXPIRED'],
  STOCK_RESERVED: ['APPROVED', 'AWAITING_RETURN', 'RETURN_RECEIVED', 'CANCELLED', 'EXPIRED'],
  APPROVED: ['AWAITING_RETURN', 'RETURN_RECEIVED', 'PAYMENT_PENDING', 'READY_FOR_REPLACEMENT', 'CANCELLED'],
  AWAITING_RETURN: ['RETURN_RECEIVED', 'CANCELLED', 'EXPIRED'],
  RETURN_RECEIVED: ['INSPECTION_PENDING', 'PAYMENT_PENDING', 'READY_FOR_REPLACEMENT'],
  INSPECTION_PENDING: ['PAYMENT_PENDING', 'READY_FOR_REPLACEMENT', 'CANCELLED'],
  PAYMENT_PENDING: ['READY_FOR_REPLACEMENT', 'CANCELLED'],
  READY_FOR_REPLACEMENT: ['REPLACEMENT_DISPATCHED', 'CANCELLED'],
  REPLACEMENT_DISPATCHED: ['REPLACEMENT_DELIVERED'],
  REPLACEMENT_DELIVERED: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
  EXPIRED: [],
};

export const REFUND_TRANSITIONS: Record<string, string[]> = {
  REQUESTED: ['CALCULATED', 'UNDER_REVIEW', 'APPROVED', 'CANCELLED'],
  CALCULATED: ['UNDER_REVIEW', 'APPROVED', 'CANCELLED'],
  UNDER_REVIEW: ['APPROVED', 'CANCELLED'],
  APPROVED: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['PROVIDER_PENDING', 'SUCCEEDED', 'PARTIALLY_SUCCEEDED', 'FAILED', 'UNKNOWN'],
  PROVIDER_PENDING: ['SUCCEEDED', 'PARTIALLY_SUCCEEDED', 'FAILED', 'UNKNOWN'],
  UNKNOWN: ['SUCCEEDED', 'PARTIALLY_SUCCEEDED', 'FAILED', 'RECONCILED'],
  SUCCEEDED: ['RECONCILED'],
  PARTIALLY_SUCCEEDED: ['RECONCILED', 'PROCESSING'],
  FAILED: ['PROCESSING', 'CANCELLED'],
  CANCELLED: [],
  RECONCILED: [],
};

export function canTransition(
  machine: Record<string, string[]>,
  from: string,
  to: string,
): boolean {
  if (from === to) return true;
  return (machine[from] ?? []).includes(to);
}

// ============================================================================
// RETURNABLE QUANTITY & POLICY WINDOW
// ============================================================================

export function calculateReturnableQuantity(input: {
  deliveredQty: number;
  previouslyReturnedQty: number;
  activeClaimQty?: number;
}): number {
  return Math.max(
    0,
    input.deliveredQty - input.previouslyReturnedQty - (input.activeClaimQty ?? 0),
  );
}

export function validateReturnWindow(input: {
  deliveredAt: Date | null;
  windowDays: number;
  now?: Date;
  isDefectiveException?: boolean;
}): { eligible: boolean; deadline: Date | null; daysRemaining: number; reason: string } {
  if (input.isDefectiveException) {
    return {
      eligible: true,
      deadline: null,
      daysRemaining: 0,
      reason: 'Defective / wrong item exception bypasses standard window.',
    };
  }
  if (!input.deliveredAt) {
    return {
      eligible: false,
      deadline: null,
      daysRemaining: 0,
      reason: 'Order item has not been delivered yet.',
    };
  }
  const now = input.now ?? new Date();
  const deadline = new Date(input.deliveredAt.getTime() + input.windowDays * 86_400_000);
  const diffMs = deadline.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffMs / 86_400_000);
  const eligible = diffMs >= 0;
  return {
    eligible,
    deadline,
    daysRemaining: Math.max(0, daysRemaining),
    reason: eligible
      ? `Within ${input.windowDays}-day return window (${Math.max(0, daysRemaining)} day(s) remaining).`
      : `Return window of ${input.windowDays} days expired on ${deadline.toISOString().slice(0, 10)}.`,
  };
}

// ============================================================================
// EXACT DECIMAL REFUND & LARGEST-REMAINDER ALLOCATION (Examples D & Test 07)
// ============================================================================

export function allocateUnitRefunds(netLineTotal: Decimal.Value, quantity: number): Decimal[] {
  if (quantity <= 0) return [];
  const total = new Decimal(netLineTotal).toDecimalPlaces(2);
  const totalPaisa = total.times(100).round();
  const basePaisa = totalPaisa.dividedToIntegerBy(quantity);
  const remainder = totalPaisa.minus(basePaisa.times(quantity)).toNumber();

  const out: Decimal[] = [];
  for (let i = 0; i < quantity; i++) {
    // Largest-remainder: distribute trailing paisa cleanly to the final units
    const extra = i >= quantity - remainder ? 1 : 0;
    out.push(basePaisa.plus(extra).dividedBy(100).toDecimalPlaces(2));
  }
  return out;
}

export function calculateRefundableAmount(input: {
  originalUnitPrice: Decimal.Value;
  productDiscountPct?: Decimal.Value;
  productDiscountFixed?: Decimal.Value;
  allocatedCouponPerUnit?: Decimal.Value;
  quantity: number;
  returnShippingFee?: Decimal.Value;
  restockingFeePct?: Decimal.Value;
  refundCeiling?: Decimal.Value;
}) {
  const unit = new Decimal(input.originalUnitPrice);
  const pctDisc = unit.times(new Decimal(input.productDiscountPct ?? 0)).dividedBy(100);
  const fixedDisc = new Decimal(input.productDiscountFixed ?? 0);
  const afterProductDisc = Decimal.max(0, unit.minus(pctDisc).minus(fixedDisc)).toDecimalPlaces(2);
  const couponPerUnit = new Decimal(input.allocatedCouponPerUnit ?? 0).toDecimalPlaces(2);
  const netPaidPerUnit = Decimal.max(0, afterProductDisc.minus(couponPerUnit)).toDecimalPlaces(2);

  const merchandiseCredit = netPaidPerUnit.times(input.quantity).toDecimalPlaces(2);
  const restockingFee = merchandiseCredit
    .times(new Decimal(input.restockingFeePct ?? 0))
    .dividedBy(100)
    .toDecimalPlaces(2);
  const returnShippingFee = new Decimal(input.returnShippingFee ?? 0).toDecimalPlaces(2);

  let netRefund = Decimal.max(0, merchandiseCredit.minus(restockingFee).minus(returnShippingFee)).toDecimalPlaces(2);
  let cappedByCeiling = false;
  if (input.refundCeiling !== undefined) {
    const ceiling = Decimal.max(0, new Decimal(input.refundCeiling)).toDecimalPlaces(2);
    if (netRefund.gt(ceiling)) {
      netRefund = ceiling;
      cappedByCeiling = true;
    }
  }

  return {
    afterProductDiscPerUnit: afterProductDisc,
    couponPerUnit,
    netPaidPerUnit,
    merchandiseCredit,
    restockingFee,
    returnShippingFee,
    netRefund,
    cappedByCeiling,
  };
}

// ============================================================================
// EXCHANGE PRICE DIFFERENCE (Examples A, B, C)
// ============================================================================

export function calculateExchangeDifference(input: {
  originalPaidCredit: Decimal.Value;
  replacementPrice: Decimal.Value;
  exchangeShippingFee?: Decimal.Value;
  additionalTax?: Decimal.Value;
  waiveShipping?: boolean;
}) {
  const exchangeCredit = new Decimal(input.originalPaidCredit).toDecimalPlaces(2);
  const replacementPrice = new Decimal(input.replacementPrice).toDecimalPlaces(2);
  const shipping = input.waiveShipping
    ? new Decimal(0)
    : new Decimal(input.exchangeShippingFee ?? 0).toDecimalPlaces(2);
  const tax = new Decimal(input.additionalTax ?? 0).toDecimalPlaces(2);

  const replacementAmount = replacementPrice.plus(shipping).plus(tax).toDecimalPlaces(2);
  const priceDifference = replacementAmount.minus(exchangeCredit).toDecimalPlaces(2);

  return {
    exchangeCredit,
    replacementPrice,
    shipping,
    tax,
    replacementAmount,
    priceDifference,
    customerOwes: priceDifference.gt(0) ? priceDifference : new Decimal(0),
    customerRefundOrCredit: priceDifference.lt(0) ? priceDifference.abs() : new Decimal(0),
    outcome: priceDifference.gt(0)
      ? 'CUSTOMER_PAYS'
      : priceDifference.lt(0)
        ? 'CUSTOMER_CREDIT'
        : 'EVEN_EXCHANGE',
  };
}

// ============================================================================
// WEIGHTED CLOTHING QUALITY INSPECTION SCORING
// ============================================================================

export function scoreInspectionChecklist(checks: {
  correctProduct: boolean;
  correctColorSize: boolean;
  originalTags: boolean;
  fabricIntact: boolean;
  noStainsOrOdor: boolean;
  noVisibleWear: boolean;
  originalPackaging?: boolean;
}): { score: number; grade: 'A' | 'B' | 'C' | 'D' | 'E'; recommendedDisposition: string } {
  if (!checks.correctProduct || !checks.correctColorSize) {
    return { score: 0, grade: 'E', recommendedDisposition: 'WRITE_OFF' };
  }
  let score = 0;
  if (checks.fabricIntact) score += 30;
  if (checks.noStainsOrOdor) score += 25;
  if (checks.noVisibleWear) score += 20;
  if (checks.originalTags) score += 15;
  if (checks.originalPackaging !== false) score += 10;

  if (score >= 95) return { score, grade: 'A', recommendedDisposition: 'RESTOCK' };
  if (score >= 80) return { score, grade: 'B', recommendedDisposition: 'REPACKAGE' };
  if (score >= 60) return { score, grade: 'C', recommendedDisposition: 'REPAIR' };
  if (score >= 30) return { score, grade: 'D', recommendedDisposition: 'DAMAGED' };
  return { score, grade: 'E', recommendedDisposition: 'WRITE_OFF' };
}

// ============================================================================
// RETURN RISK SCORING (Transparent & non-demographic)
// ============================================================================

export function calculateReturnRiskScore(input: {
  requestedQty: number;
  deliveredQty: number;
  priorReturnsCount: number;
  isMissingOrWrongItem: boolean;
  hasEvidence: boolean;
  orderValue: number;
}): { score: number; level: 'LOW' | 'MEDIUM' | 'HIGH' | 'REVIEW'; signals: string[] } {
  let score = 0;
  const signals: string[] = [];

  if (input.requestedQty > input.deliveredQty) {
    score += 50;
    signals.push('Requested quantity exceeds delivered quantity');
  }
  if (input.priorReturnsCount >= 3) {
    score += 25;
    signals.push(`Customer has ${input.priorReturnsCount} prior return requests`);
  }
  if (input.isMissingOrWrongItem && !input.hasEvidence) {
    score += 25;
    signals.push('Missing/wrong item claim submitted without photo evidence');
  }
  if (input.orderValue >= 25000) {
    score += 15;
    signals.push('High-value return (>= PKR 25,000)');
  }

  const level = score >= 60 ? 'REVIEW' : score >= 40 ? 'HIGH' : score >= 20 ? 'MEDIUM' : 'LOW';
  return { score, level, signals };
}

// ============================================================================
// WILSON CONFIDENCE INTERVAL (Product Return Rate Honesty)
// ============================================================================

export function wilsonConfidenceInterval(
  returned: number,
  delivered: number,
  z = 1.96,
): { rate: number; lower: number; upper: number; sufficientSample: boolean } {
  if (delivered <= 0) return { rate: 0, lower: 0, upper: 0, sufficientSample: false };
  const p = returned / delivered;
  const denom = 1 + (z * z) / delivered;
  const center = (p + (z * z) / (2 * delivered)) / denom;
  const margin =
    (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * delivered)) / delivered)) / denom;
  return {
    rate: Number((p * 100).toFixed(2)),
    lower: Number((Math.max(0, center - margin) * 100).toFixed(2)),
    upper: Number((Math.min(1, center + margin) * 100).toFixed(2)),
    sufficientSample: delivered >= 20,
  };
}
