'use client';

import { useRef, useState } from 'react';
import { apiClient } from '@/services/api-client';
import { CustomersSubNav } from '@/features/admin/customers/components/CustomersSubNav';
import { parseRfcCsv } from '@/shared/spreadsheets/csv-safety';
import { createAttemptId } from '@/shared/idempotency';
import { toast } from 'sonner';

interface ImportResult {
  dryRun: boolean;
  totalRows: number;
  validCount: number;
  createdCount: number;
  duplicateCount: number;
  errorCount: number;
  errors: Array<{ row: number; reason: string }>;
}

const REQUIRED_HEADERS = ['firstName', 'phone'] as const;

export default function CustomerImportPage() {
  const [csvText, setCsvText] = useState('firstName,lastName,phone,email,city,province\n');
  const [parseErrors, setParseErrors] = useState<string[]>([]);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [previewSnapshot, setPreviewSnapshot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const attemptIdRef = useRef<string | null>(null);

  const handleTextChange = (next: string) => {
    setCsvText(next);
    // Editing the CSV immediately invalidates any prior dry-run validation.
    setPreviewSnapshot(null);
    setParseErrors([]);
    attemptIdRef.current = null;
    if (result?.dryRun) {
      setResult(null);
    }
  };

  async function runImport(dryRun: boolean) {
    const parsed = parseRfcCsv(csvText, REQUIRED_HEADERS);
    if (parsed.errors.length > 0) {
      setParseErrors(parsed.errors);
      toast.error(parsed.errors[0]);
      return;
    }
    if (parsed.rows.length === 0) {
      setParseErrors(['Add at least one data row under the header.']);
      toast.error('Add at least one data row under the header.');
      return;
    }
    if (!dryRun && previewSnapshot !== csvText) {
      toast.error('Run Dry-Run Validate on the current CSV before confirming import.');
      return;
    }

    setParseErrors([]);
    setBusy(true);
    try {
      const idempotencyKey = dryRun
        ? undefined
        : (attemptIdRef.current ?? (attemptIdRef.current = createAttemptId('crm_imp')));

      const res = await apiClient.post('/admin/customers/import', {
        dryRun,
        rows: parsed.rows,
        ...(idempotencyKey ? { idempotencyKey } : {}),
      });
      const d = (res.data?.data ?? res.data) as ImportResult;
      setResult(d);
      if (dryRun) {
        setPreviewSnapshot(csvText);
        toast.success(`Dry-run: ${d.validCount} valid, ${d.errorCount} skipped`);
      } else {
        setPreviewSnapshot(null);
        attemptIdRef.current = null;
        toast.success(`Imported ${d.createdCount} customers`);
      }
    } catch {
      toast.error('Import request failed.');
    } finally {
      setBusy(false);
    }
  }

  const canConfirm = Boolean(
    result?.dryRun && previewSnapshot === csvText && result.validCount > 0 && !busy,
  );

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#171717]">Bulk Customer Import</h1>
        <p className="text-[13px] text-[#737373]">
          RFC 4180 CSV parser, dry-run validation required before commit, duplicate guard &amp; zero inferred consent
        </p>
      </div>
      <CustomersSubNav />

      <div className="space-y-3 rounded-2xl border border-[#ececea] bg-white p-5">
        <label className="text-[12px] font-medium text-[#555]">
          Paste CSV rows (header: firstName,lastName,phone,email,city,province)
        </label>
        <textarea
          rows={8}
          value={csvText}
          onChange={(e) => handleTextChange(e.target.value)}
          className="w-full rounded-xl border border-[#e5e5e3] bg-[#fafaf8] p-3 font-mono text-[12px]"
        />
        {parseErrors.length > 0 && (
          <div className="space-y-1 rounded-xl border border-[#fecaca] bg-[#fef2f2] p-3 text-[12px] text-[#b91c1c]">
            {parseErrors.map((err, i) => (
              <div key={i}>{err}</div>
            ))}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void runImport(true)}
            disabled={busy}
            className="rounded-xl border border-[#171717] px-4 py-2 text-[13px] font-medium disabled:opacity-50"
          >
            Dry-Run Validate
          </button>
          <button
            type="button"
            onClick={() => void runImport(false)}
            disabled={!canConfirm}
            title={!canConfirm ? 'Run Dry-Run Validate with at least 1 valid row first' : undefined}
            className="rounded-xl bg-[#171717] px-4 py-2 text-[13px] font-medium text-white disabled:cursor-not-allowed disabled:opacity-40"
          >
            Confirm Import
          </button>
          {!canConfirm && (
            <span className="text-[12px] text-[#737373]">
              Validate current CSV first to enable Confirm Import.
            </span>
          )}
        </div>
      </div>

      {result && (
        <div className="space-y-3 rounded-2xl border border-[#ececea] bg-white p-5 text-[13px]">
          <div className="font-semibold">{result.dryRun ? 'Dry-Run Preview' : 'Import Completed'}</div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl bg-[#f9f9f7] p-3"><div className="text-[11px] text-[#737373]">Total</div><div className="font-semibold">{result.totalRows}</div></div>
            <div className="rounded-xl bg-[#f9f9f7] p-3"><div className="text-[11px] text-[#737373]">Valid</div><div className="font-semibold">{result.validCount}</div></div>
            <div className="rounded-xl bg-[#ecfdf5] p-3"><div className="text-[11px] text-[#15803d]">Created</div><div className="font-semibold text-[#15803d]">{result.createdCount}</div></div>
            <div className="rounded-xl bg-[#fef3c7] p-3"><div className="text-[11px] text-[#b45309]">Duplicates</div><div className="font-semibold text-[#b45309]">{result.duplicateCount}</div></div>
            <div className="rounded-xl bg-[#fee2e2] p-3"><div className="text-[11px] text-[#dc2626]">Errors</div><div className="font-semibold text-[#dc2626]">{result.errorCount}</div></div>
          </div>
          {result.errors.length > 0 && (
            <div className="space-y-1 text-[12px] text-[#dc2626]">
              {result.errors.map((e, i) => <div key={i}>Row {e.row}: {e.reason}</div>)}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
