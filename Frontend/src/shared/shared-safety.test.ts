import { describe, expect, it } from 'vitest';
import { canonicalRequestFingerprint, createAttemptId } from './idempotency';
import { buildSafeCsv, sanitizeCsvCell } from './spreadsheets/csv-safety';

describe('Shared idempotency & CSV safety (F07 & F12.03)', () => {
  it('generates distinct opaque attempt IDs even for identical order totals', () => {
    const a = createAttemptId('chk');
    const b = createAttemptId('chk');
    expect(a).not.toBe(b);
    expect(a.startsWith('chk_')).toBe(true);
    expect(canonicalRequestFingerprint({ b: 2, a: 1 })).toBe(
      canonicalRequestFingerprint({ a: 1, b: 2 }),
    );
  });

  it('neutralizes formula injection while preserving leading zeros, commas, and Urdu', () => {
    expect(sanitizeCsvCell('=CMD|calc')).toBe("'=CMD|calc");
    expect(sanitizeCsvCell('+923001234567')).toBe("'+923001234567");
    expect(sanitizeCsvCell('03001234567')).toBe('03001234567');
    expect(sanitizeCsvCell('00123-SKU')).toBe('00123-SKU');
    expect(sanitizeCsvCell('House 4, Block 6\nKarachi')).toBe('"House 4, Block 6\nKarachi"');
    expect(sanitizeCsvCell('کراچی')).toBe('کراچی');

    const csv = buildSafeCsv(['SKU', 'Phone', 'Note'], [['00123', '03001234567', '=1+1']]);
    expect(csv).toBe("SKU,Phone,Note\r\n00123,03001234567,'=1+1");
  });
});
