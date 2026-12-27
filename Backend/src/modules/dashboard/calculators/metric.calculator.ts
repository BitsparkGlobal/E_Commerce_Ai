import Decimal from 'decimal.js';

export type MetricAvailability =
  | 'available'
  | 'empty'
  | 'unavailable'
  | 'restricted'
  | 'partial'
  | 'stale';

export interface CalculatedMetric {
  value: string | null;
  previousValue: string | null;
  growthRate: number | null;
  currency?: string;
  status: MetricAvailability;
  reason?: string;
}

/**
 * Pure Decimal.js financial & operational metric calculator.
 * Never uses unsafe IEEE-754 floating-point math for money.
 */
export const MetricCalculator = {
  grossSales(items: Array<{ unitPrice: string | number; quantity: number }>): Decimal {
    return items.reduce(
      (sum, item) => sum.plus(new Decimal(item.unitPrice).times(item.quantity)),
      new Decimal(0),
    );
  },

  netSales(params: {
    grossSales: Decimal.Value;
    discounts?: Decimal.Value;
    returnsAndAllowances?: Decimal.Value;
  }): Decimal {
    const gross = new Decimal(params.grossSales);
    const discounts = new Decimal(params.discounts ?? 0);
    const returns = new Decimal(params.returnsAndAllowances ?? 0);
    return Decimal.max(0, gross.minus(discounts).minus(returns));
  },

  grossProfit(netSales: Decimal.Value, cogs: Decimal.Value): Decimal {
    return new Decimal(netSales).minus(new Decimal(cogs));
  },

  grossMarginPercent(grossProfit: Decimal.Value, netSales: Decimal.Value): number | null {
    const ns = new Decimal(netSales);
    if (ns.lte(0)) return null;
    return Number(new Decimal(grossProfit).div(ns).times(100).toFixed(2));
  },

  averageOrderValue(eligibleRevenue: Decimal.Value, eligibleOrderCount: number): Decimal | null {
    if (eligibleOrderCount <= 0) return null;
    return new Decimal(eligibleRevenue).div(eligibleOrderCount).toDecimalPlaces(2);
  },

  ratePercent(numerator: number, denominator: number): number | null {
    if (denominator <= 0) return null;
    return Number(new Decimal(numerator).div(denominator).times(100).toFixed(2));
  },

  conversionRate(orders: number, sessions: number): number | null {
    return this.ratePercent(orders, sessions);
  },

  returnRate(returnedOrders: number, deliveredOrders: number): number | null {
    return this.ratePercent(returnedOrders, deliveredOrders);
  },

  cancellationRate(cancelledOrders: number, placedOrders: number): number | null {
    return this.ratePercent(cancelledOrders, placedOrders);
  },

  repeatPurchaseRate(returningCustomers: number, totalCustomers: number): number | null {
    return this.ratePercent(returningCustomers, totalCustomers);
  },

  /**
   * Computes growth rate between current and previous periods.
   * Returns null when previous is zero, missing, or negative to avoid misleading infinite/inverted rates.
   */
  growthRate(current: Decimal.Value, previous: Decimal.Value | null | undefined): number | null {
    if (previous === null || previous === undefined) return null;
    const prev = new Decimal(previous);
    if (prev.lte(0)) return null;
    const curr = new Decimal(current);
    return Number(curr.minus(prev).div(prev).times(100).toFixed(1));
  },

  /** Neutralize CSV/Excel formula injection (=, +, -, @, tab, CR). */
  sanitizeSpreadsheetCell(value: unknown): string {
    const str = String(value ?? '');
    if (/^[=+\-@\t\r]/.test(str)) {
      return `'${str}`;
    }
    return str;
  },
};
