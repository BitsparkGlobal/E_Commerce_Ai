/**
 * F12.03 — Transaction-attempt idempotency helpers.
 * Generates opaque unique attempt identifiers independent of order amounts or timestamps,
 * so two separate orders with identical totals stay distinct while retried submissions
 * for the same logical attempt collapse to one transaction server-side.
 */
export function createAttemptId(prefix = 'att'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  const rand = Math.random().toString(36).slice(2, 12);
  const rand2 = Math.random().toString(36).slice(2, 12);
  return `${prefix}_${rand}${rand2}`;
}

export function canonicalRequestFingerprint(payload: Record<string, unknown>): string {
  const keys = Object.keys(payload).sort();
  return JSON.stringify(payload, keys);
}
