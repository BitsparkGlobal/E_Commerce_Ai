import Decimal from 'decimal.js';

// ============================================================================
// 1. STRING SIMILARITY (Jaro-Winkler & Levenshtein) FOR DUPLICATE DETECTION
// ============================================================================

export function levenshteinDistance(a: string, b: string): number {
  const s = a.toLowerCase().trim();
  const t = b.toLowerCase().trim();
  if (s === t) return 0;
  if (!s.length) return t.length;
  if (!t.length) return s.length;

  const prev = Array.from({ length: t.length + 1 }, (_, i) => i);
  for (let i = 0; i < s.length; i++) {
    let curr = i + 1;
    for (let j = 0; j < t.length; j++) {
      const cost = s[i] === t[j] ? 0 : 1;
      const next = Math.min(prev[j + 1] + 1, curr + 1, prev[j] + cost);
      prev[j] = curr;
      curr = next;
    }
    prev[t.length] = curr;
  }
  return prev[t.length];
}

export function jaroWinklerSimilarity(s1: string, s2: string): number {
  const a = s1.toLowerCase().trim();
  const b = s2.toLowerCase().trim();
  if (a === b) return a.length ? 1 : 0;
  if (!a.length || !b.length) return 0;

  const matchDist = Math.max(0, Math.floor(Math.max(a.length, b.length) / 2) - 1);
  const aMatches = new Array<boolean>(a.length).fill(false);
  const bMatches = new Array<boolean>(b.length).fill(false);
  let matches = 0;

  for (let i = 0; i < a.length; i++) {
    const start = Math.max(0, i - matchDist);
    const end = Math.min(i + matchDist + 1, b.length);
    for (let j = start; j < end; j++) {
      if (bMatches[j] || a[i] !== b[j]) continue;
      aMatches[i] = true;
      bMatches[j] = true;
      matches++;
      break;
    }
  }
  if (matches === 0) return 0;

  let t = 0;
  let k = 0;
  for (let i = 0; i < a.length; i++) {
    if (!aMatches[i]) continue;
    while (!bMatches[k]) k++;
    if (a[i] !== b[k]) t++;
    k++;
  }
  t /= 2;
  const jaro = (matches / a.length + matches / b.length + (matches - t) / matches) / 3;

  let prefix = 0;
  for (let i = 0; i < Math.min(4, a.length, b.length); i++) {
    if (a[i] === b[i]) prefix++;
    else break;
  }
  return Number((jaro + prefix * 0.1 * (1 - jaro)).toFixed(4));
}

export function scoreDuplicateCandidate(
  a: { name: string; email?: string | null; phone?: string | null; city?: string | null },
  b: { name: string; email?: string | null; phone?: string | null; city?: string | null },
): { score: number; signals: string[]; requiresManualReview: true } {
  let score = 0;
  const signals: string[] = [];

  if (a.email && b.email && a.email.trim().toLowerCase() === b.email.trim().toLowerCase()) {
    score += 45;
    signals.push('Exact matching email');
  }
  if (a.phone && b.phone && a.phone.trim() === b.phone.trim()) {
    score += 35;
    signals.push('Exact matching normalized phone');
  }
  const nameSim = jaroWinklerSimilarity(a.name, b.name);
  if (nameSim >= 0.88) {
    score += Math.round(nameSim * 20);
    signals.push(`High name similarity (${(nameSim * 100).toFixed(0)}%)`);
  }
  if (a.city && b.city && a.city.trim().toLowerCase() === b.city.trim().toLowerCase()) {
    score += 5;
    signals.push('Same city');
  }

  // Never auto-merge — always route through manual human review
  return { score: Math.min(100, score), signals, requiresManualReview: true };
}

// ============================================================================
// 2. RFM SCORING (Tie-safe, small-sample aware, 10 explainable segments)
// ============================================================================

export interface RfmInput {
  customerId: string;
  recencyDays: number | null; // null if zero eligible purchases
  frequency: number;
  monetary: number;
}

export interface RfmResult extends RfmInput {
  rScore: number;
  fScore: number;
  mScore: number;
  rfmCode: string;
  segment: string;
}

function thresholdScore(val: number, cuts: [number, number, number, number], invert = false): number {
  let score = 1;
  if (val >= cuts[3]) score = 5;
  else if (val >= cuts[2]) score = 4;
  else if (val >= cuts[1]) score = 3;
  else if (val >= cuts[0]) score = 2;
  return invert ? 6 - score : score;
}

export function classifyRfmSegment(r: number, f: number, m: number, freqRaw: number): string {
  if (freqRaw <= 0) return 'Hibernating';
  if (r >= 4 && f >= 4 && m >= 4) return 'Champions';
  if (r >= 3 && f >= 3 && m >= 3) return 'Loyal Customers';
  if (r >= 4 && f === 1) return 'New Customers';
  if (r >= 3 && f <= 2) return 'Potential Loyalists';
  if (r >= 3 && f === 2 && m <= 2) return 'Promising';
  if (r === 2 && f >= 3 && m >= 4) return 'Cannot Lose';
  if (r === 2 && f >= 2) return 'At Risk';
  if (r === 2) return 'About to Sleep';
  if (r === 1 && m >= 4) return 'Cannot Lose';
  if (r === 1 && f >= 2) return 'At Risk';
  return 'Hibernating';
}

export function calculateRfmScores(items: RfmInput[]): RfmResult[] {
  return items.map((item) => {
    if (item.frequency <= 0 || item.recencyDays === null) {
      return {
        ...item,
        rScore: 1,
        fScore: 1,
        mScore: 1,
        rfmCode: '111',
        segment: 'Hibernating',
      };
    }
    // Recency: <=14d=5, <=30d=4, <=60d=3, <=120d=2, >120d=1
    const rScore =
      item.recencyDays <= 14 ? 5 :
      item.recencyDays <= 30 ? 4 :
      item.recencyDays <= 60 ? 3 :
      item.recencyDays <= 120 ? 2 : 1;

    // Frequency: 1=1, 2=2, 3-4=3, 5-9=4, 10+=5
    const fScore = thresholdScore(item.frequency, [2, 3, 5, 10]);

    // Monetary (PKR): <3k=1, 3k=2, 8k=3, 20k=4, 50k+=5
    const mScore = thresholdScore(item.monetary, [3000, 8000, 20000, 50000]);

    return {
      ...item,
      rScore,
      fScore,
      mScore,
      rfmCode: `${rScore}${fScore}${mScore}`,
      segment: classifyRfmSegment(rScore, fScore, mScore, item.frequency),
    };
  });
}

// ============================================================================
// 3. TIME-DECAYED PREFERENCE SCORING
// ============================================================================

export function calculateTimeDecayedPreference(events: Array<{
  weight: number;
  ageInDays: number;
  quantity?: number;
  outcomeMultiplier?: number; // e.g., 1.0 retained, -0.5 returned
}>, halfLifeDays = 90): number {
  const lambda = Math.LN2 / Math.max(1, halfLifeDays);
  const total = events.reduce((sum, ev) => {
    const decay = Math.exp(-lambda * Math.max(0, ev.ageInDays));
    const qty = ev.quantity ?? 1;
    const mult = ev.outcomeMultiplier ?? 1;
    return sum + ev.weight * decay * qty * mult;
  }, 0);
  return Number(total.toFixed(4));
}

// ============================================================================
// 4. VOLUNTARY MEASUREMENT CONVERSION & SIZE RECOMMENDATION
// ============================================================================

export function toCanonicalCm(value: number, unit: 'CM' | 'IN'): number {
  return Number((unit === 'IN' ? value * 2.54 : value).toFixed(2));
}

export interface SizeChartEntry {
  size: string;
  measurementsCm: Record<string, number>;
  availableStock: number;
}

export function recommendSizeFromMeasurements(
  customerCm: Record<string, number | null | undefined>,
  chart: SizeChartEntry[],
  weights: Record<string, number> = { chest: 1.5, waist: 1.2, shoulder: 1.0, hip: 1.0, length: 0.8 },
  toleranceCm = 3.0,
): {
  recommendedSize: string | null;
  alternativeSize: string | null;
  confidence: 'HIGH' | 'MEDIUM' | 'LOW' | 'INSUFFICIENT_DATA';
  comparedFields: string[];
  disclaimer: string;
} {
  const validKeys = Object.keys(customerCm).filter(
    (k) => customerCm[k] !== null && customerCm[k] !== undefined && Number(customerCm[k]) > 0,
  );
  if (validKeys.length === 0 || chart.length === 0) {
    return {
      recommendedSize: null,
      alternativeSize: null,
      confidence: 'INSUFFICIENT_DATA',
      comparedFields: [],
      disclaimer: 'Provide at least one voluntary measurement to receive a size suggestion.',
    };
  }

  const scored = chart
    .map((entry) => {
      let totalWeight = 0;
      let weightedDiff = 0;
      for (const k of validKeys) {
        const garmentVal = entry.measurementsCm[k];
        if (garmentVal === undefined || garmentVal <= 0) continue;
        const w = weights[k] ?? 1.0;
        const diff = Math.abs(garmentVal - Number(customerCm[k]));
        weightedDiff += w * (diff / toleranceCm);
        totalWeight += w;
      }
      if (totalWeight === 0) return null;
      return {
        size: entry.size,
        distance: weightedDiff / totalWeight,
        availableStock: entry.availableStock,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.distance - b.distance);

  if (scored.length === 0) {
    return {
      recommendedSize: null,
      alternativeSize: null,
      confidence: 'INSUFFICIENT_DATA',
      comparedFields: [],
      disclaimer: 'No overlapping garment measurements found in this size chart.',
    };
  }

  const best = scored[0];
  const confidence =
    validKeys.length >= 3 && best.distance <= 0.6
      ? 'HIGH'
      : validKeys.length >= 2 && best.distance <= 1.1
        ? 'MEDIUM'
        : 'LOW';

  return {
    recommendedSize: best.size,
    alternativeSize: scored[1]?.size ?? null,
    confidence,
    comparedFields: validKeys,
    disclaimer: 'Size recommendation is an estimate based on provided measurements and does not guarantee fit.',
  };
}

// ============================================================================
// 5. EXACT DECIMAL CUSTOMER CONTRIBUTION (TEST 03 RECONCILIATION)
// ============================================================================

export function calculateCustomerContribution(input: {
  deliveredMerchandise: Decimal.Value;
  merchandiseRefunds: Decimal.Value;
  retainedShippingRevenue?: Decimal.Value;
  netFulfillmentCogs: Decimal.Value;
  outboundShippingExpense?: Decimal.Value;
  reverseShippingExpense?: Decimal.Value;
  paymentFees?: Decimal.Value;
}) {
  const netMerchandise = Decimal.max(
    0,
    new Decimal(input.deliveredMerchandise).minus(input.merchandiseRefunds),
  ).toDecimalPlaces(2);
  const retainedShip = new Decimal(input.retainedShippingRevenue ?? 0).toDecimalPlaces(2);
  const cogs = new Decimal(input.netFulfillmentCogs).toDecimalPlaces(2);
  const outShip = new Decimal(input.outboundShippingExpense ?? 0).toDecimalPlaces(2);
  const revShip = new Decimal(input.reverseShippingExpense ?? 0).toDecimalPlaces(2);
  const fees = new Decimal(input.paymentFees ?? 0).toDecimalPlaces(2);

  const merchandiseGrossProfit = netMerchandise.minus(cogs).toDecimalPlaces(2);
  const directContribution = netMerchandise
    .plus(retainedShip)
    .minus(cogs)
    .minus(outShip)
    .minus(revShip)
    .minus(fees)
    .toDecimalPlaces(2);

  return {
    netMerchandise,
    retainedShippingRevenue: retainedShip,
    netFulfillmentCogs: cogs,
    merchandiseGrossProfit,
    directContribution,
  };
}

// ============================================================================
// 6. SAFE TYPED SEGMENT RULE EVALUATOR (No arbitrary SQL)
// ============================================================================

export interface SegmentRuleCondition {
  field: 'city' | 'province' | 'customerType' | 'netSpending' | 'orderCount' | 'storeCredit' | 'tag';
  op: 'EQ' | 'NEQ' | 'GTE' | 'LTE' | 'CONTAINS';
  value: string | number;
}

export function evaluateSegmentRule(
  customer: {
    city?: string | null;
    province?: string | null;
    customerType?: string;
    netSpending: number;
    orderCount: number;
    storeCredit: number;
    tags?: string[];
  },
  rules: SegmentRuleCondition[],
  logic: 'AND' | 'OR' = 'AND',
): boolean {
  if (rules.length === 0) return true;
  const results = rules.map((r) => {
    const raw =
      r.field === 'tag'
        ? (customer.tags ?? []).join(',')
        : (customer[r.field] ?? '');
    if (r.op === 'EQ') return String(raw).toLowerCase() === String(r.value).toLowerCase();
    if (r.op === 'NEQ') return String(raw).toLowerCase() !== String(r.value).toLowerCase();
    if (r.op === 'GTE') return Number(raw) >= Number(r.value);
    if (r.op === 'LTE') return Number(raw) <= Number(r.value);
    if (r.op === 'CONTAINS') return String(raw).toLowerCase().includes(String(r.value).toLowerCase());
    return false;
  });
  return logic === 'AND' ? results.every(Boolean) : results.some(Boolean);
}

// ============================================================================
// 7. CSV FORMULA INJECTION PROTECTION
// ============================================================================

export function sanitizeCsvCell(value: unknown): string {
  const s = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
}
