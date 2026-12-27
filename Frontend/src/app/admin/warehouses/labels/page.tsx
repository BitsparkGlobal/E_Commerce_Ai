'use client';

import { useQuery } from '@tanstack/react-query';
import { Copy, Download, Printer, Tag } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { CustomSelect } from '@/components/ui/custom-select';
import { catalogApi } from '@/features/admin/catalog/api/catalog.api';
import { InventorySubNav } from '@/features/admin/inventory/components/InventorySubNav';
import { encodeCode128B, sanitizeZplText } from '@/shared/barcode/code128';

const LABEL_SIZES = [
  { value: '40x25', label: '40 × 25 mm (Hangtag)', w: 220, h: 138, dotsW: 320, dotsH: 200 },
  { value: '50x30', label: '50 × 30 mm (Standard)', w: 270, h: 162, dotsW: 400, dotsH: 240 },
  { value: '60x40', label: '60 × 40 mm (Apparel Box)', w: 324, h: 216, dotsW: 480, dotsH: 320 },
  { value: '75x50', label: '75 × 50 mm (Carton)', w: 390, h: 260, dotsW: 600, dotsH: 400 },
  { value: '100x150', label: '100 × 150 mm (Shipping)', w: 320, h: 480, dotsW: 800, dotsH: 1200 },
];

const MAX_PRINT_QTY = 500;

/**
 * Standards-compliant ISO/IEC 15417 Code 128B vector SVG barcode.
 * Blocks rendering cleanly when input contains unsupported characters.
 */
function Code128Barcode({ code, maxModules }: { code: string; maxModules: number }) {
  const encoded = useMemo(() => encodeCode128B(code), [code]);

  if (!encoded.ok) {
    return (
      <div className="rounded border border-[#fecaca] bg-[#fef2f2] px-2 py-1.5 text-center text-[10px] text-[#b91c1c]">
        {encoded.error}
      </div>
    );
  }

  if (encoded.totalModules > maxModules) {
    return (
      <div className="rounded border border-[#fde68a] bg-[#fffbeb] px-2 py-1.5 text-center text-[10px] text-[#92400e]">
        SKU exceeds label width ({encoded.totalModules} &gt; {maxModules} modules). Select a larger label.
      </div>
    );
  }

  return (
    <svg
      viewBox={`0 0 ${encoded.totalModules} 44`}
      className="h-10 w-full"
      shapeRendering="crispEdges"
      preserveAspectRatio="xMidYMid meet"
      aria-label={`Code 128B barcode for ${encoded.code}`}
    >
      <rect width={encoded.totalModules} height={44} fill="#FFFFFF" />
      {encoded.bars.map((b, i) => (
        <rect key={i} x={b.x} y={2} width={b.w} height={38} fill="#101010" />
      ))}
    </svg>
  );
}

export default function ThermalLabelDesignerPage() {
  const [variantId, setVariantId] = useState('');
  const [sizeKey, setSizeKey] = useState('50x30');
  const [qty, setQty] = useState('1');
  const [skuFilter, setSkuFilter] = useState('');
  const [showBrand, setShowBrand] = useState(true);
  const [showPrice, setShowPrice] = useState(true);
  const [showVariant, setShowVariant] = useState(true);
  const [showBorder, setShowBorder] = useState(true);

  const { data: variants = [] } = useQuery({
    queryKey: ['admin', 'catalog', 'variants', 'all'],
    queryFn: catalogApi.listVariants,
  });

  const filteredVariants = useMemo(() => {
    const q = skuFilter.trim().toLowerCase();
    if (!q) return variants;
    return variants.filter(
      (v) =>
        v.sku.toLowerCase().includes(q) ||
        v.title.toLowerCase().includes(q) ||
        (v.product?.name ?? '').toLowerCase().includes(q),
    );
  }, [variants, skuFilter]);

  const selected = useMemo(
    () => variants.find((v) => v.id === variantId) ?? filteredVariants[0] ?? variants[0] ?? null,
    [variants, filteredVariants, variantId],
  );
  const size = LABEL_SIZES.find((s) => s.value === sizeKey) ?? LABEL_SIZES[1];
  const clampedQty = Math.min(MAX_PRINT_QTY, Math.max(1, Math.floor(Number(qty) || 1)));
  // At 203 DPI (~8 dots/mm) and 2-dot narrow bar, usable max modules = dotsW / 2
  const maxModules = Math.floor(size.dotsW / 2);

  const encoded = useMemo(
    () => (selected ? encodeCode128B(selected.sku) : null),
    [selected],
  );
  const canPrint = Boolean(encoded?.ok && encoded.totalModules <= maxModules);

  const zpl = useMemo(() => {
    if (!selected || !encoded?.ok) return '';
    const sku = sanitizeZplText(selected.sku, 48);
    const name = sanitizeZplText(selected.product?.name ?? 'Product', 28);
    const variantTitle = sanitizeZplText(selected.title, 32);
    const price = sanitizeZplText(Number(selected.sellingPrice ?? 0).toLocaleString(), 20);
    return [
      '^XA',
      `^PW${size.dotsW}`,
      `^LL${size.dotsH}`,
      '^CI28',
      showBrand ? '^FO20,14^A0N,22,22^FDFORME^FS' : '',
      `^FO20,42^A0N,20,20^FD${name}^FS`,
      showVariant ? `^FO20,66^A0N,18,18^FD${variantTitle}^FS` : '',
      showPrice ? `^FO20,90^A0N,20,20^FDPKR ${price}^FS` : '',
      `^FO20,122^BY2^BCN,65,Y,N,N^FD${sku}^FS`,
      `^PQ${clampedQty}`,
      '^XZ',
    ]
      .filter(Boolean)
      .join('\n');
  }, [selected, encoded, size, showBrand, showPrice, showVariant, clampedQty]);

  const downloadZpl = () => {
    if (!zpl || !selected || !canPrint) return;
    const blob = new Blob([zpl], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selected.sku}-${sizeKey}.zpl`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('ZPL thermal label file downloaded.');
  };

  const renderLabelCard = (key?: number) => (
    <div
      key={key}
      style={{ width: size.w, minHeight: size.h }}
      className={`flex flex-col justify-between bg-white p-3.5 text-[#101010] shadow-md print:break-inside-avoid print:shadow-none ${showBorder ? 'border border-dashed border-[#101010]/40' : ''}`}
    >
      <div>
        {showBrand && <div className="text-[11px] font-bold tracking-[0.22em]">FORME</div>}
        <div className="mt-0.5 truncate text-[12.5px] font-semibold leading-tight">
          {selected?.product?.name ?? 'Product'}
        </div>
        {showVariant && (
          <div className="text-[10.5px] text-[#555]">{selected?.title}</div>
        )}
      </div>
      <div className="my-2">
        <Code128Barcode code={selected?.sku ?? ''} maxModules={maxModules} />
        <div className="mt-0.5 text-center font-mono text-[10px] tracking-[0.12em]">
          {selected?.sku}
        </div>
      </div>
      {showPrice && (
        <div className="flex items-center justify-between border-t border-black/10 pt-1 text-[11px] font-semibold">
          <span>PKR</span>
          <span className="admin-tabular">{Number(selected?.sellingPrice ?? 0).toLocaleString()}</span>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1 print:hidden">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.025em]">Barcode &amp; Thermal Label Designer</h1>
          <p className="text-[12.5px] text-[var(--admin-text-muted)]">
            ISO/IEC 15417 Code 128B vector barcodes · Browser print &amp; sanitized Zebra ZPL (203 DPI) export
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={!canPrint}
            onClick={() => {
              void navigator.clipboard.writeText(zpl);
              toast.success('ZPL copied to clipboard.');
            }}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-3.5 text-[12px] font-medium disabled:opacity-40"
          >
            <Copy className="h-3.5 w-3.5" /> Copy ZPL
          </button>
          <button
            type="button"
            disabled={!canPrint}
            onClick={downloadZpl}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-3.5 text-[12px] font-medium disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" /> Download .ZPL
          </button>
          <button
            type="button"
            disabled={!canPrint}
            onClick={() => window.print()}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12.5px] font-medium text-white disabled:opacity-40"
          >
            <Printer className="h-3.5 w-3.5" /> Print ({clampedQty})
          </button>
        </div>
      </div>

      <div className="print:hidden">
        <InventorySubNav />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]">
        <section className="admin-card space-y-4 p-5 print:hidden">
          <h2 className="flex items-center gap-2 text-[15px] font-medium">
            <Tag className="h-4 w-4 text-[#2878ff]" /> Label Settings
          </h2>
          <div>
            <label className="mb-1.5 block text-[12px] text-[var(--admin-text-secondary)]">Search SKU / Product</label>
            <input
              type="text"
              value={skuFilter}
              onChange={(e) => setSkuFilter(e.target.value)}
              placeholder={`Filter ${variants.length} SKUs…`}
              className="h-9 w-full rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] text-[var(--admin-text-secondary)]">Product / SKU</label>
            <CustomSelect
              className="w-full"
              size="sm"
              value={selected?.id ?? ''}
              onChange={setVariantId}
              options={filteredVariants.map((v) => ({ value: v.id, label: `${v.sku} · ${v.title}` }))}
              ariaLabel="Select SKU"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] text-[var(--admin-text-secondary)]">Label Size</label>
            <CustomSelect
              className="w-full"
              size="sm"
              value={sizeKey}
              onChange={setSizeKey}
              options={LABEL_SIZES.map((s) => ({ value: s.value, label: s.label }))}
              ariaLabel="Label size"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-[12px] text-[var(--admin-text-secondary)]">
              Print Quantity (1–{MAX_PRINT_QTY})
            </label>
            <input
              type="number"
              min={1}
              max={MAX_PRINT_QTY}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="admin-tabular h-9 w-full rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]"
            />
          </div>
          <div className="space-y-2 pt-1 text-[12.5px]">
            {[
              { label: 'Show FORME Brand', checked: showBrand, set: setShowBrand },
              { label: 'Show Color / Size', checked: showVariant, set: setShowVariant },
              { label: 'Show Selling Price', checked: showPrice, set: setShowPrice },
              { label: 'Show Cut Border', checked: showBorder, set: setShowBorder },
            ].map((t) => (
              <label key={t.label} className="flex cursor-pointer items-center gap-2">
                <input type="checkbox" checked={t.checked} onChange={(e) => t.set(e.target.checked)} className="accent-[#202024]" />
                <span>{t.label}</span>
              </label>
            ))}
          </div>
        </section>

        <div className="space-y-4">
          {/* Screen preview (single label) */}
          <section className="admin-card flex min-h-[300px] items-center justify-center bg-[var(--admin-surface-secondary)] p-8 print:hidden">
            {selected ? renderLabelCard() : (
              <p className="text-[13px] text-[var(--admin-text-muted)]">No variants available yet.</p>
            )}
          </section>

          {/* Print layout replicates exact clamped quantity */}
          <section className="hidden print:flex print:flex-wrap print:gap-2">
            {selected && canPrint && Array.from({ length: clampedQty }, (_, idx) => renderLabelCard(idx))}
          </section>

          <section className="admin-card p-4 print:hidden">
            <h3 className="mb-2 text-[13px] font-medium">Generated Zebra ZPL Output (203 DPI)</h3>
            <pre className="overflow-x-auto rounded-xl bg-[#141417] p-3 font-mono text-[11px] text-[#e5e7eb]">
              {zpl || 'Blocked — fix barcode validation error above.'}
            </pre>
          </section>
        </div>
      </div>
    </div>
  );
}
