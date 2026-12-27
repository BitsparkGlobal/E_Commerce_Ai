/**
 * Phase F04 / F07 — Formula-safe CSV serialization & RFC 4180 CSV parser.
 * Preserves leading zeros (SKUs, phones), Unicode/Urdu text, quoted commas,
 * escaped quotes (""), and multiline values while neutralizing formula injection.
 */
const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let s = String(value);
  if (FORMULA_PREFIX_RE.test(s)) {
    s = `'${s}`;
  }
  if (s.includes('"') || s.includes(',') || s.includes('\n') || s.includes('\r')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildSafeCsv(headers: readonly string[], rows: ReadonlyArray<ReadonlyArray<unknown>>): string {
  const headLine = headers.map((h) => sanitizeCsvCell(h)).join(',');
  const bodyLines = rows.map((row) => row.map((cell) => sanitizeCsvCell(cell)).join(','));
  return [headLine, ...bodyLines].join('\r\n');
}

export interface ParsedCsvResult {
  headers: string[];
  rows: Array<Record<string, string>>;
  errors: string[];
}

/**
 * Strict RFC 4180 CSV parser supporting:
 * - Quoted fields containing commas, CR/LF newlines, and Unicode text
 * - Escaped double-quotes ("")
 * - Duplicate, empty, and missing-required header detection
 */
export function parseRfcCsv(
  rawText: string,
  requiredHeaders: readonly string[] = [],
): ParsedCsvResult {
  const text = rawText.replace(/^\uFEFF/, '');
  const records: string[][] = [];
  let currentRecord: string[] = [];
  let currentField = '';
  let inQuotes = false;
  const errors: string[] = [];

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (currentField.length === 0) {
        inQuotes = true;
      } else {
        currentField += ch;
      }
    } else if (ch === ',') {
      currentRecord.push(currentField);
      currentField = '';
    } else if (ch === '\r') {
      currentRecord.push(currentField);
      currentField = '';
      if (currentRecord.some((c) => c.trim().length > 0)) {
        records.push(currentRecord);
      }
      currentRecord = [];
      if (next === '\n') i += 1;
    } else if (ch === '\n') {
      currentRecord.push(currentField);
      currentField = '';
      if (currentRecord.some((c) => c.trim().length > 0)) {
        records.push(currentRecord);
      }
      currentRecord = [];
    } else {
      currentField += ch;
    }
  }

  if (inQuotes) {
    errors.push('Unclosed quoted field detected in CSV input.');
  }

  currentRecord.push(currentField);
  if (currentRecord.some((c) => c.trim().length > 0)) {
    records.push(currentRecord);
  }

  if (records.length === 0) {
    return { headers: [], rows: [], errors: [...errors, 'CSV input is empty.'] };
  }

  const headers = records[0].map((h) => h.trim());
  const seen = new Set<string>();
  for (const h of headers) {
    if (!h) {
      errors.push('CSV header contains an empty column name.');
      continue;
    }
    const norm = h.toLowerCase();
    if (seen.has(norm)) {
      errors.push(`Duplicate header column: "${h}".`);
    }
    seen.add(norm);
  }

  for (const req of requiredHeaders) {
    if (!seen.has(req.toLowerCase())) {
      errors.push(`Missing required header column: "${req}".`);
    }
  }

  const rows: Array<Record<string, string>> = [];
  for (let r = 1; r < records.length; r++) {
    const rec = records[r];
    if (rec.length > headers.length) {
      errors.push(`Row ${r + 1} has ${rec.length} columns (expected ${headers.length}).`);
    }
    const obj: Record<string, string> = {};
    for (let c = 0; c < headers.length; c++) {
      obj[headers[c]] = (rec[c] ?? '').trim();
    }
    rows.push(obj);
  }

  return { headers, rows, errors };
}
