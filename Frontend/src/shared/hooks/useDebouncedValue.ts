import { useEffect, useState } from 'react';

/**
 * Reusable debounce hook for search inputs (default 300ms).
 * Do not apply to immediate barcode-scanner exact SKU lookups.
 */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
