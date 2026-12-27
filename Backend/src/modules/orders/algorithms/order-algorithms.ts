import Decimal from 'decimal.js';

export interface OrderLineInput {
  id?: string;
  listPrice: number | string | Decimal;
  quantity: number;
  discountPct?: number; // 0..100
  discountFixed?: number | string | Decimal;
  taxRatePct?: number; // 0..100
}

export interface OrderCalculationInput {
  lines: OrderLineInput[];
  couponType?: 'PERCENTAGE' | 'FIXED' | null;
  couponValue?: number | string | Decimal;
  couponMaxDiscount?: number | string | Decimal | null;
  orderDiscount?: number | string | Decimal;
  shippingCharge?: number | string | Decimal;
  codCharge?: number | string | Decimal;
  advancePayment?: number | string | Decimal;
}

export interface CalculatedOrderLine {
  gross: Decimal;
  itemDiscount: Decimal;
  netBeforeOrderDiscount: Decimal;
  allocatedCouponDiscount: Decimal;
  tax: Decimal;
  lineTotal: Decimal;
  unitPrice: Decimal;
}

export interface OrderCalculationResult {
  grossSubtotal: Decimal;
  itemDiscountTotal: Decimal;
  merchandiseSubtotalAfterItemDiscounts: Decimal;
  couponDiscountTotal: Decimal;
  orderDiscountTotal: Decimal;
  taxTotal: Decimal;
  shippingCharge: Decimal;
  codCharge: Decimal;
  grandTotal: Decimal;
  advancePayment: Decimal;
  remainingCod: Decimal;
  lines: CalculatedOrderLine[];
}

/**
 * Largest-remainder proportional discount allocator (Phase 5.9).
 * Ensures sum of allocated discounts equals totalDiscount EXACTLY.
 */
export function allocateDiscountLargestRemainder(
  bases: Decimal[],
  totalDiscount: Decimal,
): Decimal[] {
  if (bases.length === 0 || totalDiscount.lte(0)) {
    return bases.map(() => new Decimal(0));
  }
  const sumBase = bases.reduce((s, b) => s.plus(Decimal.max(0, b)), new Decimal(0));
  if (sumBase.lte(0)) {
    return bases.map(() => new Decimal(0));
  }

  const capped = Decimal.min(totalDiscount, sumBase).toDecimalPlaces(2);
  let assigned = new Decimal(0);
  const raw = bases.map((b, idx) => {
    const exact = capped.times(Decimal.max(0, b)).dividedBy(sumBase);
    const floored = exact.toDecimalPlaces(2, Decimal.ROUND_DOWN);
    const rem = exact.minus(floored);
    assigned = assigned.plus(floored);
    return { idx, floored, rem };
  });

  let leftoverCents = capped.minus(assigned).times(100).round().toNumber();
  const byRem = [...raw].sort((a, b) => b.rem.comparedTo(a.rem));
  for (let i = 0; i < byRem.length && leftoverCents > 0; i++) {
    byRem[i].floored = byRem[i].floored.plus(0.01);
    leftoverCents -= 1;
  }

  return raw.map((r) => r.floored);
}

/**
 * Authoritative Decimal.js Order Calculation Engine (Phase 5.9 / TEST 01).
 */
export function calculateOrderTotals(input: OrderCalculationInput): OrderCalculationResult {
  let grossSubtotal = new Decimal(0);
  let itemDiscountTotal = new Decimal(0);

  const prelim = input.lines.map((line) => {
    const qty = Math.max(0, Math.floor(line.quantity));
    const listPrice = new Decimal(line.listPrice);
    const gross = listPrice.times(qty).toDecimalPlaces(2);
    const pctDisc = line.discountPct
      ? gross.times(Math.min(100, Math.max(0, line.discountPct))).dividedBy(100).toDecimalPlaces(2)
      : new Decimal(0);
    const fixDisc = line.discountFixed ? new Decimal(line.discountFixed) : new Decimal(0);
    const itemDiscount = Decimal.min(gross, pctDisc.plus(fixDisc)).toDecimalPlaces(2);
    const net = gross.minus(itemDiscount);
    const unitPrice = qty > 0 ? net.dividedBy(qty).toDecimalPlaces(2) : listPrice;

    grossSubtotal = grossSubtotal.plus(gross);
    itemDiscountTotal = itemDiscountTotal.plus(itemDiscount);

    return { gross, itemDiscount, net, unitPrice, taxRatePct: line.taxRatePct ?? 0 };
  });

  const merchAfterItem = grossSubtotal.minus(itemDiscountTotal);

  let couponDiscountTotal = new Decimal(0);
  if (input.couponType && input.couponValue) {
    const cv = new Decimal(input.couponValue);
    couponDiscountTotal =
      input.couponType === 'PERCENTAGE'
        ? merchAfterItem.times(Decimal.min(100, Decimal.max(0, cv))).dividedBy(100).toDecimalPlaces(2)
        : Decimal.min(merchAfterItem, Decimal.max(0, cv)).toDecimalPlaces(2);
    if (input.couponMaxDiscount !== null && input.couponMaxDiscount !== undefined) {
      couponDiscountTotal = Decimal.min(couponDiscountTotal, new Decimal(input.couponMaxDiscount));
    }
  }

  const orderDiscountTotal = Decimal.min(
    merchAfterItem.minus(couponDiscountTotal),
    Decimal.max(0, new Decimal(input.orderDiscount ?? 0)),
  ).toDecimalPlaces(2);

  const allocatedCoupons = allocateDiscountLargestRemainder(
    prelim.map((p) => p.net),
    couponDiscountTotal.plus(orderDiscountTotal),
  );

  let taxTotal = new Decimal(0);
  const lines: CalculatedOrderLine[] = prelim.map((p, idx) => {
    const afterAllDiscounts = Decimal.max(0, p.net.minus(allocatedCoupons[idx]));
    const tax = p.taxRatePct > 0
      ? afterAllDiscounts.times(p.taxRatePct).dividedBy(100).toDecimalPlaces(2)
      : new Decimal(0);
    taxTotal = taxTotal.plus(tax);
    return {
      gross: p.gross,
      itemDiscount: p.itemDiscount,
      netBeforeOrderDiscount: p.net,
      allocatedCouponDiscount: allocatedCoupons[idx],
      tax,
      lineTotal: p.net,
      unitPrice: p.unitPrice,
    };
  });

  const shippingCharge = new Decimal(input.shippingCharge ?? 0).toDecimalPlaces(2);
  const codCharge = new Decimal(input.codCharge ?? 0).toDecimalPlaces(2);
  const grandTotal = merchAfterItem
    .minus(couponDiscountTotal)
    .minus(orderDiscountTotal)
    .plus(taxTotal)
    .plus(shippingCharge)
    .plus(codCharge)
    .toDecimalPlaces(2);

  const advancePayment = Decimal.min(grandTotal, Decimal.max(0, new Decimal(input.advancePayment ?? 0))).toDecimalPlaces(2);
  const remainingCod = Decimal.max(0, grandTotal.minus(advancePayment)).toDecimalPlaces(2);

  return {
    grossSubtotal: grossSubtotal.toDecimalPlaces(2),
    itemDiscountTotal: itemDiscountTotal.toDecimalPlaces(2),
    merchandiseSubtotalAfterItemDiscounts: merchAfterItem.toDecimalPlaces(2),
    couponDiscountTotal,
    orderDiscountTotal,
    taxTotal: taxTotal.toDecimalPlaces(2),
    shippingCharge,
    codCharge,
    grandTotal,
    advancePayment,
    remainingCod,
    lines,
  };
}

/**
 * Normalize Pakistan phone numbers (Phase 5.7).
 * e.g. "0300-1234567" / "03001234567" / "+923001234567" -> "+923001234567"
 */
export function normalizePakistanPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('92') && digits.length === 12) return `+${digits}`;
  if (digits.startsWith('0') && digits.length === 11) return `+92${digits.slice(1)}`;
  if (digits.length === 10 && digits.startsWith('3')) return `+92${digits}`;
  return raw.trim();
}

/**
 * Finite State Machine for Order Lifecycle (Phase 5.2).
 */
const ORDER_TRANSITIONS: Record<string, string[]> = {
  DRAFT: ['PENDING_CONFIRMATION', 'UNDER_REVIEW', 'CONFIRMED', 'CANCELLED'],
  PENDING_CONFIRMATION: ['UNDER_REVIEW', 'CONFIRMED', 'CANCELLED'],
  UNDER_REVIEW: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'COMPLETED', 'CANCELLED'],
  PROCESSING: ['COMPLETED', 'CANCELLED'],
  COMPLETED: ['CLOSED'],
  CANCELLED: ['CLOSED'],
  CLOSED: [],
};

export function canTransitionOrderStatus(from: string, to: string): boolean {
  if (from === to) return true;
  return (ORDER_TRANSITIONS[from] ?? []).includes(to);
}

/**
 * Transparent Weighted Order Risk Scoring Engine (Phase 5.17).
 */
export function calculateOrderRiskScore(input: {
  orderTotal: number;
  totalQuantity: number;
  isCod: boolean;
  hasEmail: boolean;
  hasFullAddress: boolean;
  recentSamePhoneOrders?: number;
  previousFailedDeliveries?: number;
}): { score: number; level: 'LOW' | 'MEDIUM' | 'HIGH' | 'REVIEW'; signals: string[] } {
  let score = 0;
  const signals: string[] = [];

  if (input.isCod && input.orderTotal >= 25000) {
    score += 25;
    signals.push('High-value COD order (>= PKR 25,000)');
  }
  if (input.totalQuantity >= 10) {
    score += 20;
    signals.push('Large item quantity (>= 10 units)');
  }
  if (!input.hasFullAddress) {
    score += 20;
    signals.push('Incomplete delivery address');
  }
  if (!input.hasEmail && input.isCod) {
    score += 10;
    signals.push('No email contact on COD order');
  }
  if ((input.recentSamePhoneOrders ?? 0) >= 2) {
    score += 25;
    signals.push('Multiple recent orders from same phone number');
  }
  if ((input.previousFailedDeliveries ?? 0) >= 1) {
    score += 30;
    signals.push('Previous failed delivery / RTO history');
  }

  const bounded = Math.min(100, Math.max(0, score));
  const level: 'LOW' | 'MEDIUM' | 'HIGH' | 'REVIEW' =
    bounded >= 80 ? 'REVIEW' : bounded >= 60 ? 'HIGH' : bounded >= 30 ? 'MEDIUM' : 'LOW';
  return { score: bounded, level, signals };
}

/**
 * Bundle Availability Calculator (Phase 5.8).
 */
export function calculateBundleAvailability(
  components: Array<{ requiredQty: number; sellableStock: number }>,
): number {
  if (components.length === 0) return 0;
  return Math.max(
    0,
    Math.min(
      ...components.map((c) =>
        c.requiredQty > 0 ? Math.floor(Math.max(0, c.sellableStock) / c.requiredQty) : 0,
      ),
    ),
  );
}

/**
 * Guest + Authenticated Cart Merging Algorithm (Phase 5.6).
 */
export function mergeCartItems(
  guestItems: Array<{ variantId: string; quantity: number }>,
  userItems: Array<{ variantId: string; quantity: number }>,
  maxPerLine = 50,
): Array<{ variantId: string; quantity: number }> {
  const map = new Map<string, number>();
  for (const item of [...userItems, ...guestItems]) {
    if (item.quantity <= 0) continue;
    const prev = map.get(item.variantId) ?? 0;
    map.set(item.variantId, Math.min(maxPerLine, prev + item.quantity));
  }
  return Array.from(map.entries()).map(([variantId, quantity]) => ({ variantId, quantity }));
}
