'use client';

import { AlertTriangle, ChevronDown, ChevronUp, Plus, Trash2, X } from 'lucide-react';
import { useState } from 'react';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomDatePicker } from '@/components/ui/custom-date-picker';
import { CustomSelect } from '@/components/ui/custom-select';
import { cn } from '@/lib/utils';

export type DiscountMode = 'PERCENTAGE' | 'FIXED' | 'DIRECT_SALE';

export interface SizeStockRow {
  sizeCode: string;
  sizeLabel: string;
  sku: string;
  stock: number;
  costPrice: number;
  regularPrice: number;
  lowStockThreshold: number;
  customFields?: Record<string, string>;
}

const SUGGESTED_COLUMNS = ['Chest (in)', 'Length (in)', 'Shoulder (in)', 'Weight (g)', 'Barcode'];

export interface ColorVariantGroup {
  id: string;
  colorName: string;
  colorCode: string;
  swatchHex: string;
  skuPrefix: string;
  expanded: boolean;
  rows: SizeStockRow[];
}

export function computeDiscountedPrice(
  regularPrice: number,
  discountType: DiscountMode,
  discountValue: number,
) {
  if (regularPrice <= 0) return { salePrice: 0, discountAmount: 0, discountPercent: 0 };
  if (discountType === 'PERCENTAGE') {
    const pct = Math.max(0, Math.min(100, discountValue));
    const amount = Number(((regularPrice * pct) / 100).toFixed(2));
    return { salePrice: Math.max(0, Number((regularPrice - amount).toFixed(2))), discountAmount: amount, discountPercent: pct };
  }
  if (discountType === 'FIXED') {
    const amount = Math.max(0, Math.min(regularPrice, discountValue));
    const pct = Number(((amount / regularPrice) * 100).toFixed(2));
    return { salePrice: Math.max(0, Number((regularPrice - amount).toFixed(2))), discountAmount: amount, discountPercent: pct };
  }
  const sale = Math.max(0, Math.min(regularPrice, discountValue));
  const amount = Number((regularPrice - sale).toFixed(2));
  const pct = Number(((amount / regularPrice) * 100).toFixed(2));
  return { salePrice: sale, discountAmount: amount, discountPercent: pct };
}

export function ColorVariantBuilder({
  productCode,
  availableColors,
  availableSizes,
  defaultCost,
  defaultRegularPrice,
  groups,
  onChange,
  discountType,
  discountValue,
  onDiscountChange,
  saleStart,
  saleEnd,
  onSaleDatesChange,
  customColumns = [],
  onCustomColumnsChange,
  currency = 'PKR',
}: {
  productCode: string;
  availableColors: Array<{ name: string; code: string; hex: string }>;
  availableSizes: Array<{ label: string; code: string }>;
  defaultCost: number;
  defaultRegularPrice: number;
  groups: ColorVariantGroup[];
  onChange: (next: ColorVariantGroup[]) => void;
  discountType: DiscountMode;
  discountValue: number;
  onDiscountChange: (mode: DiscountMode, value: number) => void;
  saleStart: string;
  saleEnd: string;
  onSaleDatesChange: (start: string, end: string) => void;
  customColumns?: string[];
  onCustomColumnsChange?: (cols: string[]) => void;
  currency?: string;
}) {
  const [localCols, setLocalCols] = useState<string[]>([]);
  const [newColName, setNewColName] = useState('');
  const activeCols = onCustomColumnsChange ? customColumns : localCols;
  const setCols = (next: string[]) =>
    onCustomColumnsChange ? onCustomColumnsChange(next) : setLocalCols(next);

  const addColumn = (rawName: string) => {
    const trimmed = rawName.trim();
    if (!trimmed || activeCols.includes(trimmed)) return;
    setCols([...activeCols, trimmed]);
    setNewColName('');
  };

  const removeColumn = (col: string) => {
    setCols(activeCols.filter((c) => c !== col));
  };

  const updateCustomField = (groupId: string, sizeCode: string, col: string, val: string) => {
    onChange(
      groups.map((g) =>
        g.id === groupId
          ? {
              ...g,
              rows: g.rows.map((r) =>
                r.sizeCode === sizeCode
                  ? { ...r, customFields: { ...(r.customFields ?? {}), [col]: val } }
                  : r,
              ),
            }
          : g,
      ),
    );
  };
  const [pickColorCode, setPickColorCode] = useState('');
  const effectivePickCode =
    availableColors.find((c) => c.code === pickColorCode)?.code ??
    availableColors[0]?.code ??
    'BLU';

  const addColorGroup = () => {
    const color =
      availableColors.find((c) => c.code === effectivePickCode) ??
      availableColors.find((c) => !groups.some((g) => g.colorCode === c.code)) ??
      { name: 'Blue', code: 'BLU', hex: '#2878FF' };
    if (groups.some((g) => g.colorCode === color.code)) return;
    const prefix = `${productCode || 'FRM-PRD'}-${color.code}`;
    onChange([
      ...groups,
      {
        id: `cg-${Date.now()}-${color.code}`,
        colorName: color.name,
        colorCode: color.code,
        swatchHex: color.hex,
        skuPrefix: prefix,
        expanded: true,
        rows: availableSizes.slice(0, 4).map((s) => ({
          sizeCode: s.code,
          sizeLabel: s.label,
          sku: `${prefix}-${s.code}`,
          stock: 0,
          costPrice: defaultCost,
          regularPrice: defaultRegularPrice,
          lowStockThreshold: 20,
        })),
      },
    ]);
  };

  const toggleExpand = (id: string) => {
    onChange(groups.map((g) => (g.id === id ? { ...g, expanded: !g.expanded } : g)));
  };

  const updateRow = (groupId: string, sizeCode: string, patch: Partial<SizeStockRow>) => {
    onChange(
      groups.map((g) =>
        g.id === groupId
          ? { ...g, rows: g.rows.map((r) => (r.sizeCode === sizeCode ? { ...r, ...patch } : r)) }
          : g,
      ),
    );
  };

  const toggleSize = (groupId: string, size: { label: string; code: string }) => {
    onChange(
      groups.map((g) => {
        if (g.id !== groupId) return g;
        const exists = g.rows.some((r) => r.sizeCode === size.code);
        return {
          ...g,
          rows: exists
            ? g.rows.filter((r) => r.sizeCode !== size.code)
            : [
                ...g.rows,
                {
                  sizeCode: size.code,
                  sizeLabel: size.label,
                  sku: `${g.skuPrefix}-${size.code}`,
                  stock: 0,
                  costPrice: defaultCost,
                  regularPrice: defaultRegularPrice,
                  lowStockThreshold: 20,
                },
              ],
        };
      }),
    );
  };

  // Automatic product-level summary
  const allRows = groups.flatMap((g) => g.rows);
  const totalSkus = allRows.length;
  const totalStock = allRows.reduce((s, r) => s + (Number(r.stock) || 0), 0);
  const totalCost = allRows.reduce((s, r) => s + (Number(r.stock) || 0) * (Number(r.costPrice) || 0), 0);
  const totalRegular = allRows.reduce((s, r) => s + (Number(r.stock) || 0) * (Number(r.regularPrice) || 0), 0);
  const totalSale = allRows.reduce((s, r) => {
    const d = computeDiscountedPrice(r.regularPrice, discountType, discountValue);
    return s + (Number(r.stock) || 0) * d.salePrice;
  }, 0);
  const profitRegular = totalRegular - totalCost;
  const profitSale = totalSale - totalCost;
  const baseDiscount = computeDiscountedPrice(defaultRegularPrice, discountType, discountValue);

  return (
    <div className="space-y-4">
      {/* Header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[15.5px] font-medium">Color-First Variants & Size Inventory</h3>
          <p className="text-[12px] text-[var(--admin-text-muted)]">
            {groups.length} colors · {totalSkus} unique SKUs · {totalStock.toLocaleString()} total units
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <CustomSelect
            ariaLabel="Pick color to add"
            variant="pill"
            size="sm"
            value={effectivePickCode}
            onChange={setPickColorCode}
            className="w-44"
            options={availableColors.map((c) => ({
              value: c.code,
              label: `${c.name} (${c.code})`,
              swatchHex: c.hex,
            }))}
          />
          <button
            type="button"
            onClick={addColorGroup}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white hover:bg-[#101012]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Color Variant
          </button>
        </div>
      </div>

      {/* Expandable Color Cards */}
      <div className="space-y-3">
        {groups.map((g) => {
          const colorStock = g.rows.reduce((s, r) => s + (Number(r.stock) || 0), 0);
          return (
            <div key={g.id} className="overflow-hidden rounded-2xl border border-[var(--admin-border)] bg-white">
              <div
                onClick={() => toggleExpand(g.id)}
                className="flex cursor-pointer flex-wrap items-center justify-between gap-3 bg-[var(--admin-surface-secondary)]/55 px-4 py-3"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-5 w-5 rounded-full border border-black/15"
                    style={{ backgroundColor: g.swatchHex }}
                  />
                  <span className="font-medium text-[var(--admin-text-primary)]">{g.colorName}</span>
                  <span className="font-mono text-[11.5px] text-[var(--admin-text-muted)]">{g.skuPrefix}</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge label={`${g.rows.length} Sizes`} tone="blue" />
                  <StatusBadge label={`${colorStock.toLocaleString()} Available`} tone="green" />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChange(groups.filter((x) => x.id !== g.id));
                    }}
                    aria-label={`Remove ${g.colorName}`}
                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--admin-red-dark)] hover:bg-red-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  {g.expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </div>
              </div>

              {g.expanded && (
                <div className="space-y-3 p-4">
                  <div className="flex flex-wrap gap-1.5">
                    {availableSizes.map((s) => {
                      const active = g.rows.some((r) => r.sizeCode === s.code);
                      return (
                        <button
                          key={s.code}
                          type="button"
                          onClick={() => toggleSize(g.id, s)}
                          className={cn(
                            'cursor-pointer rounded-full border px-3 py-1 font-mono text-[11.5px] font-medium transition',
                            active ? 'border-[#202024] bg-[#202024] text-white' : 'border-[var(--admin-border)] bg-white',
                          )}
                        >
                          {s.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--admin-surface-secondary)]/55 px-3 py-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-medium text-[var(--admin-text-muted)]">
                        Custom columns:
                      </span>
                      {SUGGESTED_COLUMNS.filter((c) => !activeCols.includes(c)).slice(0, 3).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => addColumn(c)}
                          className="cursor-pointer rounded-full border border-[var(--admin-border)] bg-white px-2 py-0.5 text-[10.5px] font-medium hover:bg-[var(--admin-surface-hover)]"
                        >
                          + {c}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        value={newColName}
                        onChange={(e) => setNewColName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addColumn(newColName);
                          }
                        }}
                        placeholder="Add custom column…"
                        className="h-7 w-40 rounded-lg border border-[var(--admin-border)] bg-white px-2 text-[11.5px] outline-none focus:border-[#202024]"
                      />
                      <button
                        type="button"
                        onClick={() => addColumn(newColName)}
                        className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-[#202024] px-2.5 text-[11px] font-medium text-white"
                      >
                        <Plus className="h-3 w-3" /> Column
                      </button>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[660px] text-left text-[12.5px]">
                      <thead>
                        <tr className="border-b border-[var(--admin-divider)] text-[11px] text-[var(--admin-text-muted)]">
                          <th className="py-2 pr-2">Size</th>
                          <th className="px-2 py-2">SKU</th>
                          <th className="px-2 py-2">Stock</th>
                          <th className="px-2 py-2">Cost</th>
                          <th className="px-2 py-2">Regular</th>
                          <th className="px-2 py-2">Sale</th>
                          <th className="px-2 py-2">Low Alert</th>
                          {activeCols.map((col) => (
                            <th key={col} className="px-2 py-2 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1">
                                {col}
                                <button
                                  type="button"
                                  onClick={() => removeColumn(col)}
                                  aria-label={`Remove column ${col}`}
                                  className="cursor-pointer rounded-full p-0.5 text-[var(--admin-text-muted)] hover:bg-red-50 hover:text-[var(--admin-red-dark)]"
                                >
                                  <X className="h-3 w-3" />
                                </button>
                              </span>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--admin-divider)]">
                        {g.rows.map((r) => {
                          const disc = computeDiscountedPrice(r.regularPrice, discountType, discountValue);
                          return (
                            <tr key={r.sizeCode}>
                              <td className="py-2 pr-2 font-mono font-medium">{r.sizeLabel}</td>
                              <td className="px-2 py-2">
                                <input
                                  value={r.sku}
                                  onChange={(e) => updateRow(g.id, r.sizeCode, { sku: e.target.value })}
                                  className="h-8 w-44 rounded-lg border border-[var(--admin-border)] px-2 font-mono text-[11.5px]"
                                />
                              </td>
                              <td className="px-2 py-2">
                                <input
                                  type="number"
                                  min={0}
                                  value={r.stock}
                                  onChange={(e) => updateRow(g.id, r.sizeCode, { stock: Number(e.target.value) })}
                                  className="admin-tabular h-8 w-20 rounded-lg border border-[var(--admin-border)] px-2"
                                />
                              </td>
                              <td className="px-2 py-2">
                                <input
                                  type="number"
                                  min={0}
                                  value={r.costPrice}
                                  onChange={(e) => updateRow(g.id, r.sizeCode, { costPrice: Number(e.target.value) })}
                                  className="admin-tabular h-8 w-20 rounded-lg border border-[var(--admin-border)] px-2"
                                />
                              </td>
                              <td className="px-2 py-2">
                                <input
                                  type="number"
                                  min={0}
                                  value={r.regularPrice}
                                  onChange={(e) => updateRow(g.id, r.sizeCode, { regularPrice: Number(e.target.value) })}
                                  className="admin-tabular h-8 w-20 rounded-lg border border-[var(--admin-border)] px-2"
                                />
                              </td>
                              <td className="admin-tabular px-2 py-2 font-medium text-[var(--admin-blue-dark)]">
                                {disc.salePrice}
                              </td>
                              <td className="px-2 py-2">
                                <input
                                  type="number"
                                  min={0}
                                  value={r.lowStockThreshold}
                                  onChange={(e) => updateRow(g.id, r.sizeCode, { lowStockThreshold: Number(e.target.value) })}
                                  className="admin-tabular h-8 w-16 rounded-lg border border-[var(--admin-border)] px-2"
                                />
                              </td>
                              {activeCols.map((col) => (
                                <td key={col} className="px-2 py-2">
                                  <input
                                    value={r.customFields?.[col] ?? ''}
                                    onChange={(e) => updateCustomField(g.id, r.sizeCode, col, e.target.value)}
                                    placeholder={col}
                                    className="h-8 w-24 rounded-lg border border-[var(--admin-border)] px-2 text-[11.5px]"
                                  />
                                </td>
                              ))}
                            </tr>
                          );
                        })}
                        <tr className="bg-[var(--admin-surface-secondary)]/50 font-medium">
                          <td className="py-2 pr-2" colSpan={2}>
                            Total ({g.rows.length} SKUs)
                          </td>
                          <td className="admin-tabular px-2 py-2">{colorStock.toLocaleString()}</td>
                          <td colSpan={4 + activeCols.length} />
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* 3-Mode Automatic Discount Calculator + Sale Scheduler */}
      <div className="space-y-3 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)]/45 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-[14px] font-medium">Scheduled Sale & 3-Mode Discount Calculator</h4>
          <StatusBadge label={`${baseDiscount.discountPercent}% OFF → ${currency} ${baseDiscount.salePrice}`} tone="blue" />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
          <CustomSelect
            ariaLabel="Discount calculation mode"
            value={discountType}
            onChange={(val) => onDiscountChange(val as DiscountMode, discountValue)}
            className="w-full"
            options={[
              { value: 'PERCENTAGE', label: 'Percentage (%)' },
              { value: 'FIXED', label: `Fixed Amount (${currency})` },
              { value: 'DIRECT_SALE', label: 'Direct Sale Price' },
            ]}
          />
          <input
            type="number"
            min={0}
            value={discountValue}
            onChange={(e) => onDiscountChange(discountType, Number(e.target.value))}
            className="h-10 rounded-xl border border-[var(--admin-border)] bg-white px-3 text-[13px]"
          />
          <CustomDatePicker
            ariaLabel="Sale start date"
            placeholder="Start date"
            value={saleStart}
            onChange={(next) => onSaleDatesChange(next, saleEnd)}
          />
          <CustomDatePicker
            ariaLabel="Sale end date"
            placeholder="End date"
            value={saleEnd}
            minDate={saleStart || undefined}
            onChange={(next) => onSaleDatesChange(saleStart, next)}
            menuAlign="right"
          />
        </div>

        {/* Summary & Margin Warning */}
        {totalStock > 0 && (
          <div className="grid grid-cols-2 gap-3 rounded-xl bg-white p-3.5 text-[12px] sm:grid-cols-5">
            <div><span className="text-[var(--admin-text-muted)]">Stock</span><div className="admin-tabular font-medium">{totalStock.toLocaleString()}</div></div>
            <div><span className="text-[var(--admin-text-muted)]">Cost Value</span><div className="admin-tabular font-medium">{currency} {totalCost.toLocaleString()}</div></div>
            <div><span className="text-[var(--admin-text-muted)]">Regular Value</span><div className="admin-tabular font-medium">{currency} {totalRegular.toLocaleString()}</div></div>
            <div><span className="text-[var(--admin-text-muted)]">Profit (Reg)</span><div className="admin-tabular font-medium text-[var(--admin-green-dark)]">{currency} {profitRegular.toLocaleString()}</div></div>
            <div><span className="text-[var(--admin-text-muted)]">Profit (Sale)</span><div className={cn('admin-tabular font-medium', profitSale <= 0 ? 'text-[var(--admin-red-dark)]' : 'text-[var(--admin-green-dark)]')}>{currency} {profitSale.toLocaleString()}</div></div>
          </div>
        )}

        {totalStock > 0 && profitSale <= 0 && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12.5px] text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Margin Warning:</strong> This {baseDiscount.discountPercent}% discount reduces
              the estimated gross profit to {profitSale === 0 ? 'zero' : `${currency} ${profitSale.toLocaleString()} (loss)`} before other expenses.
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
