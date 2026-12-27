'use client';

import { useQuery } from '@tanstack/react-query';
import { Barcode, CheckCircle2, Layers, XCircle } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { catalogApi, catalogKeys } from '@/features/admin/catalog/api/catalog.api';

export default function VariantsPage() {
  const { data: variants = [], isLoading } = useQuery({
    queryKey: catalogKeys.variants(),
    queryFn: catalogApi.listVariants,
  });

  const [barcodeInput, setBarcodeInput] = useState('5901234123457');
  const [barcodeResult, setBarcodeResult] = useState<{
    code: string;
    isValidEan13: boolean;
    isValidUpca: boolean;
  } | null>(null);

  const checkBarcode = async () => {
    const res = await catalogApi.validateBarcode(barcodeInput.trim());
    setBarcodeResult(res);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.025em]">Product Variants</h1>
          <p className="text-[12.5px] text-[var(--admin-text-muted)]">
            M03 Sellable SKU records, canonical combinations & EAN-13 / UPC-A check-digit validator
          </p>
        </div>
        <Link
          href="/admin/products/create"
          className="inline-flex h-[40px] items-center rounded-full bg-[#202024] px-4 text-[12.5px] font-medium text-white hover:bg-[#101012]"
        >
          Generate New Variants
        </Link>
      </div>

      <section className="admin-card flex flex-wrap items-center gap-3 p-4">
        <div className="flex items-center gap-2 text-[13px] font-medium">
          <Barcode className="h-4 w-4" />
          Barcode Check-Digit Validator
        </div>
        <input
          value={barcodeInput}
          onChange={(e) => setBarcodeInput(e.target.value)}
          placeholder="Enter EAN-13 or UPC-A"
          className="h-9 w-56 rounded-full border border-[var(--admin-border)] px-3.5 font-mono text-[12.5px]"
        />
        <button
          type="button"
          onClick={checkBarcode}
          className="h-9 cursor-pointer rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white"
        >
          Validate
        </button>
        {barcodeResult && (
          <span className="inline-flex items-center gap-1.5 text-[12.5px]">
            {barcodeResult.isValidEan13 || barcodeResult.isValidUpca ? (
              <CheckCircle2 className="h-4 w-4 text-[var(--admin-green)]" />
            ) : (
              <XCircle className="h-4 w-4 text-[var(--admin-red-dark)]" />
            )}
            EAN-13: <b>{String(barcodeResult.isValidEan13)}</b> · UPC-A:{' '}
            <b>{String(barcodeResult.isValidUpca)}</b>
          </span>
        )}
      </section>

      <section className="admin-card overflow-hidden p-5">
        {isLoading ? (
          <div className="py-10 text-center text-[13px] text-[var(--admin-text-muted)]">Loading variants...</div>
        ) : variants.length === 0 ? (
          <EmptyState
            icon={<Layers className="h-5 w-5" />}
            title="No variants generated yet"
            description="Create a product draft to generate constraint-filtered SKU combinations."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-[var(--admin-divider)] text-[11.5px] text-[var(--admin-text-muted)]">
                  <th className="py-2.5 pr-4">SKU</th>
                  <th className="px-3 py-2.5">Product</th>
                  <th className="px-3 py-2.5">Combination</th>
                  <th className="px-3 py-2.5">Cost</th>
                  <th className="px-3 py-2.5">Selling Price</th>
                  <th className="py-2.5 pl-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-divider)]">
                {variants.map((v) => (
                  <tr key={v.id}>
                    <td className="py-2.5 pr-4 font-mono text-[12px] font-medium">{v.sku}</td>
                    <td className="px-3 py-2.5">{v.product?.name ?? '—'}</td>
                    <td className="px-3 py-2.5">{v.title}</td>
                    <td className="admin-tabular px-3 py-2.5">{v.costPrice ?? '—'}</td>
                    <td className="admin-tabular px-3 py-2.5 font-medium">{v.sellingPrice ?? '—'}</td>
                    <td className="py-2.5 pl-3">
                      <StatusBadge
                        label={v.isExcluded ? 'Excluded' : v.isActive ? 'Active' : 'Inactive'}
                        tone={v.isExcluded ? 'red' : v.isActive ? 'green' : 'neutral'}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
