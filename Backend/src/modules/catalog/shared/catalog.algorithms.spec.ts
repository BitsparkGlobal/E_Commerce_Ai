import {
  CatalogPricing,
  buildCanonicalSignature,
  calculateProductCompleteness,
  canTransitionProductStatus,
  cmToInches,
  colorDistanceDeltaE,
  computeEan13CheckDigit,
  diffVariantSignatures,
  evaluateRuleNode,
  formatSku,
  generateVariantCombinations,
  inchesToCm,
  isValidEan13,
  isValidUpca,
  nameSimilarityScore,
  validateComposition,
} from './catalog.algorithms';

describe('Phase 3 Catalog Domain Algorithms', () => {
  it('executes the Premium Oversized T-Shirt variant & pricing scenario', () => {
    const colors = [
      { id: 'c-blk', label: 'Black', code: 'BLK' },
      { id: 'c-wht', label: 'White', code: 'WHT' },
      { id: 'c-blu', label: 'Blue', code: 'BLU' },
    ];
    const sizes = [
      { id: 's-s', label: 'S', code: 'S' },
      { id: 's-m', label: 'M', code: 'M' },
      { id: 's-l', label: 'L', code: 'L' },
      { id: 's-xl', label: 'XL', code: 'XL' },
      { id: 's-xxl', label: 'XXL', code: 'XXL' },
    ];

    const generated = generateVariantCombinations(
      [
        { name: 'Color', code: 'color', values: colors },
        { name: 'Size', code: 'size', values: sizes },
      ],
      new Set(),
      [['BLU', 'XXL']],
    );

    expect(generated.totalProjected).toBe(15);
    expect(generated.activeCount).toBe(14);
    expect(generated.combinations.find((c) => c.title === 'Blue / XXL')?.isExcluded).toBe(true);

    // Pricing: Cost Rs. 1,000, Selling Rs. 2,500 -> GP 1,500, Margin 60%, Markup 150%
    expect(CatalogPricing.grossProfit('2500', '1000').toFixed(2)).toBe('1500.00');
    expect(CatalogPricing.grossMarginPercent('2500', '1000')).toBe(60);
    expect(CatalogPricing.markupPercent('2500', '1000')).toBe(150);

    // AI tool scenario: Cost Rs. 1,200 @ 60% margin -> Selling Rs. 3,000
    expect(CatalogPricing.sellingPriceFromMargin('1200', '60').toFixed(2)).toBe('3000.00');
    expect(CatalogPricing.sellingPriceFromMarkup('1000', '150').toFixed(2)).toBe('2500.00');
  });

  it('produces order-independent canonical variant signatures and preserves existing IDs', () => {
    expect(buildCanonicalSignature(['b', 'a', 'c'])).toBe(buildCanonicalSignature(['c', 'a', 'b']));
    const diff = diffVariantSignatures(['a|b', 'a|c'], ['a|b', 'a|d']);
    expect(diff).toEqual({ unchanged: ['a|b'], added: ['a|d'], removed: ['a|c'] });
  });

  it('enforces lifecycle state machine transitions', () => {
    expect(canTransitionProductStatus('DRAFT', 'PENDING_REVIEW')).toBe(true);
    expect(canTransitionProductStatus('PENDING_REVIEW', 'APPROVED')).toBe(true);
    expect(canTransitionProductStatus('APPROVED', 'PUBLISHED')).toBe(true);
    expect(canTransitionProductStatus('PUBLISHED', 'DRAFT')).toBe(false);
    expect(canTransitionProductStatus('ARCHIVED', 'DRAFT')).toBe(true);
  });

  it('formats SKUs and validates EAN-13 / UPC-A check digits', () => {
    expect(
      formatSku({ brand: 'FRM', category: 'TSH', style: 'OVR', color: 'BLK', size: 'XL', sequence: 1 }),
    ).toBe('FRM-TSH-OVR-BLK-XL-001');
    const check = computeEan13CheckDigit('590123412345');
    expect(check).toBe(7);
    expect(isValidEan13('5901234123457')).toBe(true);
    expect(isValidEan13('5901234123458')).toBe(false);
    expect(isValidUpca('036000291452')).toBe(true);
  });

  it('validates fabric composition totaling exactly 100%', () => {
    expect(
      validateComposition([
        { material: 'Cotton', percent: 95 },
        { material: 'Elastane', percent: 5 },
      ]).valid,
    ).toBe(true);
    expect(
      validateComposition([
        { material: 'Cotton', percent: 80 },
        { material: 'Cotton', percent: 20 },
      ]).valid,
    ).toBe(false);
  });

  it('converts inches <-> cm with 1 in = 2.54 cm', () => {
    expect(inchesToCm(10)).toBe(25.4);
    expect(cmToInches(25.4)).toBe(10);
  });

  it('evaluates smart collection rule AST safely', () => {
    const rule = {
      logic: 'AND' as const,
      conditions: [
        { field: 'season', operator: 'eq' as const, value: 'Winter' },
        { field: 'sellingPrice', operator: 'gte' as const, value: 2500 },
      ],
    };
    expect(evaluateRuleNode(rule, { season: 'Winter', sellingPrice: 2500 })).toBe(true);
    expect(evaluateRuleNode(rule, { season: 'Summer', sellingPrice: 5000 })).toBe(false);
  });

  it('scores completeness, duplicate similarity, and perceptual color distance', () => {
    const c = calculateProductCompleteness({
      name: 'Premium Oversized T-Shirt',
      productCode: 'FRM-OVR-TSH',
      shortDescription: 'Heavyweight 240 GSM cotton tee',
      primaryCategoryId: 'cat-1',
      productType: 'CLOTHING',
      fabricComposition: [{ material: 'Cotton', percent: 95 }],
      gsm: 240,
      mediaCount: 2,
      variantCount: 14,
      sellingPrice: 2500,
      costPrice: 1000,
      weightGrams: 320,
      sizeChartId: 'sc-1',
      seoTitle: 'Premium Oversized T-Shirt',
      seoDescription: 'Heavyweight cotton oversized tee by FORME',
    });
    expect(c.score).toBe(100);
    expect(nameSimilarityScore('Premium Oversized T-Shirt', 'Premium Oversized Tee')).toBeGreaterThan(0.45);
    expect(colorDistanceDeltaE('#000000', '#050505')).toBeLessThan(2);
    expect(colorDistanceDeltaE('#000000', '#ffffff')).toBeGreaterThan(90);
  });
});
