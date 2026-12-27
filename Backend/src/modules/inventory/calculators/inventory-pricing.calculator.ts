import Decimal from 'decimal.js';

export type DiscountMode = 'PERCENTAGE' | 'FIXED' | 'DIRECT_SALE';
export type StockLevel = 'IN_STOCK' | 'LOW' | 'CRITICAL' | 'OUT_OF_STOCK';

export const InventoryMath = {
  available(params: {
    onHand: number;
    reserved: number;
    damaged?: number;
    quarantined?: number;
  }): number {
    return Math.max(
      0,
      params.onHand -
        params.reserved -
        (params.damaged ?? 0) -
        (params.quarantined ?? 0),
    );
  },

  availableToSell(available: number, safetyStock = 0): number {
    return Math.max(0, available - safetyStock);
  },

  classifyStockLevel(
    available: number,
    lowStockThreshold = 20,
    criticalThreshold = 5,
  ): StockLevel {
    if (available <= 0) return 'OUT_OF_STOCK';
    if (available <= criticalThreshold) return 'CRITICAL';
    if (available <= lowStockThreshold) return 'LOW';
    return 'IN_STOCK';
  },

  summarize(rows: Array<{ onHand: number; reserved: number; costPrice: number; regularPrice: number; salePrice?: number | null }>) {
    let totalOnHand = 0;
    let totalReserved = 0;
    let totalInventoryCost = new Decimal(0);
    let regularRetailValue = new Decimal(0);
    let discountedRetailValue = new Decimal(0);

    for (const r of rows) {
      totalOnHand += r.onHand;
      totalReserved += r.reserved;
      totalInventoryCost = totalInventoryCost.plus(new Decimal(r.costPrice).times(r.onHand));
      regularRetailValue = regularRetailValue.plus(new Decimal(r.regularPrice).times(r.onHand));
      const eff = r.salePrice ?? r.regularPrice;
      discountedRetailValue = discountedRetailValue.plus(new Decimal(eff).times(r.onHand));
    }

    const potentialGrossProfitRegular = regularRetailValue.minus(totalInventoryCost);
    const potentialGrossProfitSale = discountedRetailValue.minus(totalInventoryCost);

    return {
      totalOnHand,
      totalReserved,
      totalAvailable: Math.max(0, totalOnHand - totalReserved),
      totalInventoryCost: Number(totalInventoryCost.toFixed(2)),
      regularRetailValue: Number(regularRetailValue.toFixed(2)),
      discountedRetailValue: Number(discountedRetailValue.toFixed(2)),
      potentialGrossProfitRegular: Number(potentialGrossProfitRegular.toFixed(2)),
      potentialGrossProfitSale: Number(potentialGrossProfitSale.toFixed(2)),
      zeroProfitWarning: potentialGrossProfitSale.eq(0) && totalOnHand > 0,
      belowCostWarning: potentialGrossProfitSale.lt(0) && totalOnHand > 0,
    };
  },
};

export const DiscountCalculator = {
  calculate(params: {
    regularPrice: Decimal.Value;
    costPrice?: Decimal.Value;
    discountType: DiscountMode;
    discountValue: Decimal.Value;
  }) {
    const regular = new Decimal(params.regularPrice);
    const cost = new Decimal(params.costPrice ?? 0);
    const val = new Decimal(params.discountValue);

    if (regular.lt(0)) throw new Error('Regular price cannot be negative');

    let salePrice: Decimal;
    let discountAmount: Decimal;
    let discountPercent: Decimal;

    if (params.discountType === 'PERCENTAGE') {
      if (val.lt(0) || val.gt(100)) {
        throw new Error('Discount percentage must be between 0 and 100');
      }
      discountAmount = regular.times(val).div(100).toDecimalPlaces(2);
      salePrice = Decimal.max(0, regular.minus(discountAmount)).toDecimalPlaces(2);
      discountPercent = val.toDecimalPlaces(2);
    } else if (params.discountType === 'FIXED') {
      if (val.lt(0) || val.gt(regular)) {
        throw new Error('Fixed discount cannot exceed regular price');
      }
      discountAmount = val.toDecimalPlaces(2);
      salePrice = Decimal.max(0, regular.minus(discountAmount)).toDecimalPlaces(2);
      discountPercent = regular.gt(0)
        ? discountAmount.div(regular).times(100).toDecimalPlaces(2)
        : new Decimal(0);
    } else {
      // DIRECT_SALE
      if (val.lt(0) || val.gt(regular)) {
        throw new Error('Direct sale price cannot exceed regular price');
      }
      salePrice = val.toDecimalPlaces(2);
      discountAmount = regular.minus(salePrice).toDecimalPlaces(2);
      discountPercent = regular.gt(0)
        ? discountAmount.div(regular).times(100).toDecimalPlaces(2)
        : new Decimal(0);
    }

    const regularGrossProfit = regular.minus(cost).toDecimalPlaces(2);
    const saleGrossProfit = salePrice.minus(cost).toDecimalPlaces(2);
    const saleGrossMarginPercent = salePrice.gt(0)
      ? Number(saleGrossProfit.div(salePrice).times(100).toFixed(2))
      : null;
    const regularGrossMarginPercent = regular.gt(0)
      ? Number(regularGrossProfit.div(regular).times(100).toFixed(2))
      : null;

    let warning: string | null = null;
    if (cost.gt(0) && salePrice.eq(cost)) {
      warning = `Warning: This ${discountPercent.toFixed(0)}% discount reduces the estimated gross profit to zero before other expenses.`;
    } else if (cost.gt(0) && salePrice.lt(cost)) {
      warning = `Warning: Selling below cost (${cost.minus(salePrice).toFixed(2)} loss per unit).`;
    }

    return {
      regularPrice: Number(regular.toFixed(2)),
      costPrice: Number(cost.toFixed(2)),
      discountType: params.discountType,
      discountAmount: Number(discountAmount.toFixed(2)),
      discountPercent: Number(discountPercent.toFixed(2)),
      salePrice: Number(salePrice.toFixed(2)),
      regularGrossProfit: Number(regularGrossProfit.toFixed(2)),
      saleGrossProfit: Number(saleGrossProfit.toFixed(2)),
      regularGrossMarginPercent,
      saleGrossMarginPercent,
      warning,
    };
  },
};

export interface ScheduleCandidate {
  id: string;
  variantId: string | null;
  colorCode: string | null;
  salePrice: number | Decimal;
  discountAmount: number | Decimal;
  discountPercent: number | Decimal;
  startAt: Date;
  endAt: Date | null;
  status: string;
}

/**
 * Resolves effective sale price using half-open interval [startAt, endAt)
 * and deterministic precedence: exact variant -> color -> product.
 */
export function resolveEffectivePrice(params: {
  regularPrice: Decimal.Value;
  variantId: string;
  colorCode?: string | null;
  schedules: ScheduleCandidate[];
  nowUtc?: Date;
}) {
  const now = params.nowUtc ?? new Date();
  const active = params.schedules.filter((s) => {
    if (['PAUSED', 'CANCELLED', 'DRAFT'].includes(s.status)) return false;
    const started = now.getTime() >= s.startAt.getTime();
    const notEnded = !s.endAt || now.getTime() < s.endAt.getTime();
    return started && notEnded;
  });

  const match =
    active.find((s) => s.variantId === params.variantId) ??
    (params.colorCode
      ? active.find((s) => !s.variantId && s.colorCode?.toUpperCase() === params.colorCode?.toUpperCase())
      : undefined) ??
    active.find((s) => !s.variantId && !s.colorCode);

  if (!match) {
    return {
      regularPrice: Number(new Decimal(params.regularPrice).toFixed(2)),
      effectivePrice: Number(new Decimal(params.regularPrice).toFixed(2)),
      onSale: false,
      discountAmount: 0,
      discountPercent: 0,
      scheduleId: null,
    };
  }

  return {
    regularPrice: Number(new Decimal(params.regularPrice).toFixed(2)),
    effectivePrice: Number(new Decimal(match.salePrice).toFixed(2)),
    onSale: true,
    discountAmount: Number(new Decimal(match.discountAmount).toFixed(2)),
    discountPercent: Number(new Decimal(match.discountPercent).toFixed(2)),
    scheduleId: match.id,
  };
}
