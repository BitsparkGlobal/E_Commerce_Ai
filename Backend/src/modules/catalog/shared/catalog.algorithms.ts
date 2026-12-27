import Decimal from 'decimal.js';

// ============================================================================
// 1. PRODUCT LIFECYCLE STATE MACHINE
// ============================================================================
export type ProductStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'SCHEDULED'
  | 'PUBLISHED'
  | 'HIDDEN'
  | 'ARCHIVED'
  | 'DISCONTINUED';

export const ALLOWED_PRODUCT_TRANSITIONS: Record<ProductStatus, ProductStatus[]> = {
  DRAFT: ['PENDING_REVIEW', 'APPROVED', 'PUBLISHED', 'ARCHIVED'],
  PENDING_REVIEW: ['APPROVED', 'DRAFT', 'ARCHIVED'],
  APPROVED: ['SCHEDULED', 'PUBLISHED', 'DRAFT', 'ARCHIVED'],
  SCHEDULED: ['PUBLISHED', 'APPROVED', 'DRAFT', 'ARCHIVED'],
  PUBLISHED: ['HIDDEN', 'ARCHIVED', 'DISCONTINUED'],
  HIDDEN: ['PUBLISHED', 'ARCHIVED'],
  ARCHIVED: ['DRAFT'],
  DISCONTINUED: ['ARCHIVED'],
};

export function canTransitionProductStatus(from: ProductStatus, to: ProductStatus): boolean {
  return ALLOWED_PRODUCT_TRANSITIONS[from]?.includes(to) ?? false;
}

// ============================================================================
// 2. CONSTRAINT-BASED CARTESIAN VARIANT ENGINE
// ============================================================================
export interface OptionAxis {
  name: string;
  code: string;
  values: Array<{ id: string; label: string; code: string; swatchHex?: string | null }>;
}

export interface GeneratedCombination {
  signature: string;
  title: string;
  optionValueIds: string[];
  optionCodes: Record<string, string>;
  optionLabels: Record<string, string>;
  isExcluded: boolean;
}

/** Canonical sorted option-value ID signature so visual reordering never duplicates variants. */
export function buildCanonicalSignature(optionValueIds: string[]): string {
  return [...optionValueIds].sort().join('|');
}

export function generateVariantCombinations(
  axes: OptionAxis[],
  excludedSignatures: Set<string> = new Set(),
  excludedPairs: Array<[string, string]> = [],
): { combinations: GeneratedCombination[]; totalProjected: number; activeCount: number } {
  const nonEmptyAxes = axes.filter((a) => a.values.length > 0);
  if (nonEmptyAxes.length === 0) {
    return { combinations: [], totalProjected: 0, activeCount: 0 };
  }

  const totalProjected = nonEmptyAxes.reduce((acc, a) => acc * a.values.length, 1);
  const results: GeneratedCombination[] = [];

  const recurse = (
    idx: number,
    chosen: Array<{ axis: OptionAxis; val: OptionAxis['values'][number] }>,
  ) => {
    if (idx === nonEmptyAxes.length) {
      const ids = chosen.map((c) => c.val.id);
      const signature = buildCanonicalSignature(ids);
      const codes = chosen.map((c) => c.val.code.toUpperCase());
      const pairExcluded = excludedPairs.some(
        ([a, b]) => codes.includes(a.toUpperCase()) && codes.includes(b.toUpperCase()),
      );
      const isExcluded = excludedSignatures.has(signature) || pairExcluded;
      const optionCodes: Record<string, string> = {};
      const optionLabels: Record<string, string> = {};
      for (const c of chosen) {
        optionCodes[c.axis.code] = c.val.code;
        optionLabels[c.axis.code] = c.val.label;
      }
      results.push({
        signature,
        title: chosen.map((c) => c.val.label).join(' / '),
        optionValueIds: ids,
        optionCodes,
        optionLabels,
        isExcluded,
      });
      return;
    }

    const axis = nonEmptyAxes[idx];
    for (const val of axis.values) {
      chosen.push({ axis, val });
      recurse(idx + 1, chosen);
      chosen.pop();
    }
  };

  recurse(0, []);
  return {
    combinations: results,
    totalProjected,
    activeCount: results.filter((c) => !c.isExcluded).length,
  };
}

export function diffVariantSignatures(existingSignatures: string[], nextSignatures: string[]) {
  const existingSet = new Set(existingSignatures);
  const nextSet = new Set(nextSignatures);
  return {
    unchanged: nextSignatures.filter((s) => existingSet.has(s)),
    added: nextSignatures.filter((s) => !existingSet.has(s)),
    removed: existingSignatures.filter((s) => !nextSet.has(s)),
  };
}

// ============================================================================
// 3. SKU GENERATOR & BARCODE VALIDATION
// ============================================================================
export function formatSku(parts: {
  brand?: string;
  category?: string;
  style?: string;
  color?: string;
  size?: string;
  sequence?: number;
}): string {
  const norm = (s?: string) =>
    (s ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, '')
      .slice(0, 6);

  const tokens = [
    norm(parts.brand) || 'FRM',
    norm(parts.category) || 'GEN',
    norm(parts.style) || 'STY',
    norm(parts.color),
    norm(parts.size),
    parts.sequence !== undefined ? String(parts.sequence).padStart(3, '0') : '',
  ].filter(Boolean);

  return tokens.join('-');
}

export function computeEan13CheckDigit(first12: string): number {
  if (!/^\d{12}$/.test(first12)) {
    throw new Error('EAN-13 requires exactly 12 leading digits');
  }
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    sum += Number(first12[i]) * (i % 2 === 0 ? 1 : 3);
  }
  return (10 - (sum % 10)) % 10;
}

export function isValidEan13(code: string): boolean {
  if (!/^\d{13}$/.test(code)) return false;
  return computeEan13CheckDigit(code.slice(0, 12)) === Number(code[12]);
}

export function computeUpcaCheckDigit(first11: string): number {
  if (!/^\d{11}$/.test(first11)) {
    throw new Error('UPC-A requires exactly 11 leading digits');
  }
  let odd = 0;
  let even = 0;
  for (let i = 0; i < 11; i++) {
    if (i % 2 === 0) odd += Number(first11[i]);
    else even += Number(first11[i]);
  }
  const total = odd * 3 + even;
  return (10 - (total % 10)) % 10;
}

export function isValidUpca(code: string): boolean {
  if (!/^\d{12}$/.test(code)) return false;
  return computeUpcaCheckDigit(code.slice(0, 11)) === Number(code[11]);
}

// ============================================================================
// 4. DECIMAL.JS PRICING & COSTING ENGINE
// ============================================================================
export const CatalogPricing = {
  grossProfit(sellingPrice: Decimal.Value, costPrice: Decimal.Value): Decimal {
    return new Decimal(sellingPrice).minus(new Decimal(costPrice)).toDecimalPlaces(2);
  },

  grossMarginPercent(sellingPrice: Decimal.Value, costPrice: Decimal.Value): number | null {
    const sp = new Decimal(sellingPrice);
    if (sp.lte(0)) return null;
    const gp = this.grossProfit(sp, costPrice);
    return Number(gp.div(sp).times(100).toFixed(2));
  },

  markupPercent(sellingPrice: Decimal.Value, costPrice: Decimal.Value): number | null {
    const cp = new Decimal(costPrice);
    if (cp.lte(0)) return null;
    const gp = this.grossProfit(sellingPrice, cp);
    return Number(gp.div(cp).times(100).toFixed(2));
  },

  sellingPriceFromMargin(costPrice: Decimal.Value, targetMarginPercent: Decimal.Value): Decimal {
    const m = new Decimal(targetMarginPercent).div(100);
    if (m.gte(1) || m.lt(0)) {
      throw new Error('Target margin must be between 0% and 99.99%');
    }
    return new Decimal(costPrice).div(new Decimal(1).minus(m)).toDecimalPlaces(2);
  },

  sellingPriceFromMarkup(costPrice: Decimal.Value, targetMarkupPercent: Decimal.Value): Decimal {
    const k = new Decimal(targetMarkupPercent).div(100);
    if (k.lt(0)) {
      throw new Error('Target markup must be non-negative');
    }
    return new Decimal(costPrice).times(new Decimal(1).plus(k)).toDecimalPlaces(2);
  },
};

// ============================================================================
// 5. MATERIAL COMPOSITION & UNIT CONVERSION
// ============================================================================
export interface CompositionEntry {
  material: string;
  percent: number;
}

export function validateComposition(entries: CompositionEntry[]): {
  valid: boolean;
  total: number;
  errors: string[];
} {
  const errors: string[] = [];
  const seen = new Set<string>();
  let total = new Decimal(0);

  for (const e of entries) {
    const key = e.material.trim().toLowerCase();
    if (!key) errors.push('Material name is required');
    if (seen.has(key)) errors.push(`Duplicate material: ${e.material}`);
    seen.add(key);
    if (e.percent < 0 || e.percent > 100) {
      errors.push(`Invalid percentage for ${e.material}: ${e.percent}`);
    }
    total = total.plus(e.percent);
  }

  const totalNum = Number(total.toFixed(2));
  if (entries.length > 0 && totalNum !== 100) {
    errors.push(`Total composition must equal 100% (currently ${totalNum}%)`);
  }

  return { valid: errors.length === 0, total: totalNum, errors };
}

export const CM_PER_INCH = new Decimal('2.54');

export function inchesToCm(inches: Decimal.Value): number {
  return Number(new Decimal(inches).times(CM_PER_INCH).toFixed(2));
}

export function cmToInches(cm: Decimal.Value): number {
  return Number(new Decimal(cm).div(CM_PER_INCH).toFixed(2));
}

// ============================================================================
// 6. PRODUCT COMPLETENESS ENGINE (100 points)
// ============================================================================
export interface CompletenessInput {
  name?: string | null;
  productCode?: string | null;
  shortDescription?: string | null;
  primaryCategoryId?: string | null;
  productType?: string | null;
  fabricComposition?: unknown;
  gsm?: number | null;
  fitType?: string | null;
  mediaCount: number;
  variantCount: number;
  sellingPrice: number;
  costPrice: number;
  weightGrams?: number | null;
  sizeChartId?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
}

export function calculateProductCompleteness(input: CompletenessInput): {
  score: number;
  missing: Array<{ section: string; label: string; weight: number }>;
} {
  const missing: Array<{ section: string; label: string; weight: number }> = [];
  let score = 0;

  // Basic info (15)
  if (input.name && input.productCode && input.shortDescription) score += 15;
  else {
    if (input.name && input.productCode) score += 10;
    missing.push({ section: 'basic', label: 'Complete basic info & short description', weight: 5 });
  }

  // Classification (10)
  if (input.primaryCategoryId) score += 10;
  else missing.push({ section: 'classification', label: 'Assign primary category', weight: 10 });

  // Fashion attributes (15)
  const isFabric = input.productType === 'UNSTITCHED_FABRIC' || input.productType === 'FABRIC_BY_LENGTH';
  if (input.fabricComposition && (input.gsm || input.fitType || isFabric)) score += 15;
  else missing.push({ section: 'fashion', label: 'Add fabric composition & GSM/fit', weight: 15 });

  // Media (20)
  if (input.mediaCount >= 1) score += 20;
  else missing.push({ section: 'media', label: 'Upload at least 1 product image', weight: 20 });

  // Variants (15)
  if (input.variantCount >= 1) score += 15;
  else missing.push({ section: 'variants', label: 'Generate at least 1 sellable variant', weight: 15 });

  // Pricing (10)
  if (input.sellingPrice > 0) score += 10;
  else missing.push({ section: 'pricing', label: 'Set selling price > 0', weight: 10 });

  // Shipping (5)
  if (input.weightGrams && input.weightGrams > 0) score += 5;
  else missing.push({ section: 'shipping', label: 'Add shipping weight', weight: 5 });

  // Size guide (5) — skip requirement for fabrics/accessories
  if (isFabric || input.productType === 'ACCESSORY' || input.sizeChartId) score += 5;
  else missing.push({ section: 'sizeGuide', label: 'Assign size chart', weight: 5 });

  // SEO (5)
  if (input.seoTitle && input.seoDescription) score += 5;
  else missing.push({ section: 'seo', label: 'Add SEO title & meta description', weight: 5 });

  return { score: Math.min(100, score), missing };
}

// ============================================================================
// 7. SAFE SMART COLLECTION RULE AST EVALUATOR
// ============================================================================
export type RuleOperator = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'contains' | 'in';

export interface RuleCondition {
  field: string;
  operator: RuleOperator;
  value: unknown;
}

export interface RuleGroup {
  logic: 'AND' | 'OR';
  conditions: Array<RuleCondition | RuleGroup>;
}

const ALLOWED_RULE_FIELDS = new Set([
  'status',
  'productType',
  'season',
  'gender',
  'sellingPrice',
  'costPrice',
  'gsm',
  'fitType',
  'primaryCategoryId',
  'isFeatured',
  'isNewArrival',
  'name',
  'tags',
]);

export function evaluateRuleNode(
  node: RuleCondition | RuleGroup,
  product: Record<string, unknown>,
): boolean {
  if ('logic' in node) {
    if (node.conditions.length === 0) return true;
    return node.logic === 'AND'
      ? node.conditions.every((c) => evaluateRuleNode(c, product))
      : node.conditions.some((c) => evaluateRuleNode(c, product));
  }

  if (!ALLOWED_RULE_FIELDS.has(node.field)) {
    return false;
  }

  const actual = product[node.field];
  switch (node.operator) {
    case 'eq':
      return actual === node.value;
    case 'neq':
      return actual !== node.value;
    case 'gt':
      return Number(actual) > Number(node.value);
    case 'gte':
      return Number(actual) >= Number(node.value);
    case 'lt':
      return Number(actual) < Number(node.value);
    case 'lte':
      return Number(actual) <= Number(node.value);
    case 'contains':
      if (Array.isArray(actual)) {
        return actual.some((v) => String(v).toLowerCase() === String(node.value).toLowerCase());
      }
      return String(actual ?? '').toLowerCase().includes(String(node.value ?? '').toLowerCase());
    case 'in':
      return Array.isArray(node.value) && node.value.includes(actual);
    default:
      return false;
  }
}

// ============================================================================
// 8. DUPLICATE PRODUCT DETECTION (Character trigram Jaccard similarity)
// ============================================================================
function trigrams(text: string): Set<string> {
  const normalized = text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const out = new Set<string>();
  if (normalized.length < 3) {
    if (normalized) out.add(normalized);
    return out;
  }
  for (let i = 0; i <= normalized.length - 3; i++) {
    out.add(normalized.slice(i, i + 3));
  }
  return out;
}

export function nameSimilarityScore(a: string, b: string): number {
  const sa = trigrams(a);
  const sb = trigrams(b);
  if (sa.size === 0 || sb.size === 0) return 0;
  let intersection = 0;
  for (const t of sa) if (sb.has(t)) intersection++;
  const union = sa.size + sb.size - intersection;
  return Number((intersection / union).toFixed(3));
}

// ============================================================================
// 9. PERCEPTUAL COLOR DISTANCE (HEX -> RGB -> CIELAB -> ΔE76)
// ============================================================================
function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToLab([r, g, b]: [number, number, number]): [number, number, number] {
  const lin = (v: number) => {
    const s = v / 255;
    return s > 0.04045 ? Math.pow((s + 0.055) / 1.055, 2.4) : s / 12.92;
  };
  const R = lin(r);
  const G = lin(g);
  const B = lin(b);
  const x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  const y = (R * 0.2126 + G * 0.7152 + B * 0.0722) / 1.0;
  const z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

export function colorDistanceDeltaE(hexA: string, hexB: string): number {
  const [L1, a1, b1] = rgbToLab(hexToRgb(hexA));
  const [L2, a2, b2] = rgbToLab(hexToRgb(hexB));
  return Number(Math.sqrt((L1 - L2) ** 2 + (a1 - a2) ** 2 + (b1 - b2) ** 2).toFixed(2));
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 180);
}
