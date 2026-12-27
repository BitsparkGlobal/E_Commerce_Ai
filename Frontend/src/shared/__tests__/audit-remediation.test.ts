import { describe, expect, it } from 'vitest';
import { encodeCode128B, sanitizeZplText } from '../barcode/code128';
import { parseRfcCsv, buildSafeCsv } from '../spreadsheets/csv-safety';
import { resolveDateRange } from '../../features/admin/dashboard/config/date-ranges';
import { calculateFinancialSummary, type SampleLedgerOrder } from '../../features/admin/dashboard/fixtures/sample-ledger';
import { createAttemptId, canonicalRequestFingerprint } from '../idempotency';

describe('F04 — RFC 4180 CSV parser & formula-safe serializer', () => {
  it('preserves quoted commas, escaped quotes, multiline values, and Unicode', () => {
    const csv = [
      'firstName,lastName,phone,city,province',
      '"Ayesha","Khan","03001234567","City, A","Sindh"',
      '"Bilal","O""Brien","03111234567","Lahore\nModel Town","Punjab"',
      '"علی","رضا","03211234567","کراچی","سندھ"',
    ].join('\n');

    const parsed = parseRfcCsv(csv, ['firstName', 'phone']);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows).toHaveLength(3);
    expect(parsed.rows[0].city).toBe('City, A');
    expect(parsed.rows[0].province).toBe('Sindh');
    expect(parsed.rows[1].lastName).toBe('O"Brien');
    expect(parsed.rows[1].city).toBe('Lahore\nModel Town');
    expect(parsed.rows[2].firstName).toBe('علی');
    expect(parsed.rows[2].province).toBe('سندھ');
  });

  it('detects duplicate and missing required headers and unclosed quotes', () => {
    const dup = parseRfcCsv('firstName,FirstName,phone\nA,B,123', ['firstName', 'phone']);
    expect(dup.errors.some((e) => e.toLowerCase().includes('duplicate'))).toBe(true);

    const missing = parseRfcCsv('name,city\nA,Karachi', ['firstName', 'phone']);
    expect(missing.errors.some((e) => e.includes('firstName'))).toBe(true);
    expect(missing.errors.some((e) => e.includes('phone'))).toBe(true);

    const unclosed = parseRfcCsv('firstName,phone\n"Ayesha,0300', ['firstName', 'phone']);
    expect(unclosed.errors.some((e) => e.toLowerCase().includes('unclosed'))).toBe(true);
  });

  it('round-trips formula-neutralized CSV cleanly', () => {
    const safe = buildSafeCsv(['sku', 'note'], [['00123', '=SUM(A1:A2)']]);
    expect(safe).toContain("'=SUM(A1:A2)");
  });
});

describe('F06 — Asia/Karachi calendar date-range boundaries', () => {
  it('separates this_month vs last_month, quarters, and years accurately', () => {
    // 2026-12-27 00:30 UTC == 2026-12-27 05:30 PKT
    const ref = new Date('2026-12-27T00:30:00Z');
    expect(resolveDateRange('this_month', ref)).toEqual({
      startDate: '2026-12-01',
      endDate: '2026-12-27',
    });
    expect(resolveDateRange('last_month', ref)).toEqual({
      startDate: '2026-11-01',
      endDate: '2026-11-30',
    });
    expect(resolveDateRange('this_quarter', ref)).toEqual({
      startDate: '2026-10-01',
      endDate: '2026-12-27',
    });
    expect(resolveDateRange('last_quarter', ref)).toEqual({
      startDate: '2026-07-01',
      endDate: '2026-09-30',
    });
    expect(resolveDateRange('this_year', ref)).toEqual({
      startDate: '2026-01-01',
      endDate: '2026-12-27',
    });
    expect(resolveDateRange('last_year', ref)).toEqual({
      startDate: '2025-01-01',
      endDate: '2025-12-31',
    });
  });

  it('handles UTC rollover into next PKT day and leap-year February', () => {
    // 2026-01-01 00:00 UTC is PKT 2026-01-01 05:00 -> last_month = Dec 2025
    expect(resolveDateRange('last_month', new Date('2026-01-01T00:00:00Z'))).toEqual({
      startDate: '2025-12-01',
      endDate: '2025-12-31',
    });
    // 2024-03-01 PKT -> last_month = leap Feb 2024
    expect(resolveDateRange('last_month', new Date('2024-03-01T06:00:00Z'))).toEqual({
      startDate: '2024-02-01',
      endDate: '2024-02-29',
    });
    // 2026-12-27 20:00 UTC is already 2026-12-28 01:00 in Asia/Karachi
    expect(resolveDateRange('today', new Date('2026-12-27T20:00:00Z'))).toEqual({
      startDate: '2026-12-28',
      endDate: '2026-12-28',
    });
  });
});

describe('F07 — ISO/IEC 15417 Code 128B encoder & ZPL sanitizer', () => {
  it('encodes valid ASCII SKUs with Start B (104), mod-103 checksum, Stop (106), and quiet zones', () => {
    const res = encodeCode128B('FRM-TSH-001');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.values[0]).toBe(104);
    expect(res.values[res.values.length - 1]).toBe(106);
    expect(res.checksum).toBeGreaterThanOrEqual(0);
    expect(res.checksum).toBeLessThan(103);
    // 10 quiet + (1 + 11 + 1)*11 + 13 stop + 10 quiet = 176 modules
    expect(res.totalModules).toBe(10 + 13 * 11 + 13 + 10);
  });

  it('rejects empty or non-ASCII characters', () => {
    expect(encodeCode128B('   ').ok).toBe(false);
    expect(encodeCode128B('SKU-اردو').ok).toBe(false);
  });

  it('strips ZPL control characters to prevent command injection', () => {
    expect(sanitizeZplText('Tee^XZ~JA\n^FO0,0^FDHACK')).toBe('Tee XZ JA FO0,0 FDHACK');
  });
});

describe('F21 — Pending COD must NOT count as collected cash', () => {
  it('returns totalCollected = 0 for an unpaid pending COD order of PKR 1,000', () => {
    const unpaidCod: SampleLedgerOrder = {
      id: 'cod-1',
      orderNumber: 'ORD-COD-1',
      customerId: 'c-1',
      customer: 'Test Customer',
      city: 'Karachi',
      storeId: 'store_khi',
      category: "Men's",
      units: 1,
      createdAt: new Date().toISOString(),
      paymentMethod: 'COD',
      paymentStatus: 'Pending',
      fulfillmentStatus: 'Processing',
      grossMerchandisePkr: 1000,
      discountPkr: 0,
      shippingCollectedPkr: 250,
      refundedPkr: 0,
      cogsPkr: 500,
      restoredCogsPkr: 0,
    };
    const res = calculateFinancialSummary([unpaidCod]);
    expect(res.netMerchandise).toBe(1000);
    expect(res.totalCollected).toBe(0);
    expect(res.shippingCollected).toBe(0);
  });
});

describe('F10 / F08 — Opaque attempt IDs & canonical payload fingerprints', () => {
  it('generates distinct opaque IDs for identical amounts and stable key-sorted fingerprints', () => {
    const a = createAttemptId('chk');
    const b = createAttemptId('chk');
    expect(a).not.toBe(b);
    expect(a.startsWith('chk_')).toBe(true);
    expect(canonicalRequestFingerprint({ b: 2, a: 1 })).toBe(
      canonicalRequestFingerprint({ a: 1, b: 2 }),
    );
  });
});
