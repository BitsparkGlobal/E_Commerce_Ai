'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Boxes,
  ChevronLeft,
  ChevronRight,
  Download,
  Pencil,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import { InventorySubNav } from '@/features/admin/inventory/components/InventorySubNav';
import { buildSafeCsv } from '@/shared/spreadsheets/csv-safety';
import { apiClient } from '@/services/api-client';

function unwrap<T>(p: unknown): T {
  return p && typeof p === 'object' && 'data' in p ? (p as { data: T }).data : (p as T);
}

interface StockRow {
  id: string;
  variantId: string;
  warehouseId: string;
  onHand: number;
  reserved: number;
  quarantined: number;
  damaged: number;
  blocked: number;
  incoming: number;
  inTransit: number;
  available: number;
  level: string;
  lowStockThreshold: number;
  criticalThreshold: number;
  warehouse: { id?: string; name: string; code: string };
  variant: {
    id?: string;
    sku: string;
    title: string;
    isActive?: boolean;
    costPrice?: number | string | null;
    sellingPrice?: number | string | null;
    product: { id?: string; name: string; costPrice?: number | string | null; sellingPrice?: number | string | null };
  };
}

export default function InventoryExplorerPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [warehouseFilter, setWarehouseFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('sku_asc');
  const [showAdv, setShowAdv] = useState(false);
  const [minAvail, setMinAvail] = useState('');
  const [maxAvail, setMaxAvail] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  const [editing, setEditing] = useState<StockRow | null>(null);
  const [adjustQty, setAdjustQty] = useState('');
  const [adjustMode, setAdjustMode] = useState<'set' | 'delta'>('set');
  const [reason, setReason] = useState('Restock / Received');
  const [saving, setSaving] = useState(false);

  const { data: stock = [], isLoading } = useQuery({
    queryKey: ['admin', 'inventory', 'list'],
    queryFn: async () => unwrap<StockRow[]>((await apiClient.get('/admin/inventory')).data),
  });

  const { data: warehouses = [] } = useQuery({
    queryKey: ['admin', 'inventory', 'warehouses'],
    queryFn: async () =>
      unwrap<Array<{ id: string; name: string; code: string }>>(
        (await apiClient.get('/admin/inventory/warehouses')).data,
      ),
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const min = minAvail !== '' ? Number(minAvail) : null;
    const max = maxAvail !== '' ? Number(maxAvail) : null;
    return stock
      .filter((r) => {
        if (warehouseFilter && r.warehouse.code !== warehouseFilter) return false;
        if (statusFilter && r.level !== statusFilter) return false;
        if (min !== null && r.available < min) return false;
        if (max !== null && r.available > max) return false;
        if (q) {
          const hay = `${r.variant.sku} ${r.variant.product.name} ${r.variant.title} ${r.warehouse.name} ${r.warehouse.code}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'avail_desc') return b.available - a.available;
        if (sortBy === 'avail_asc') return a.available - b.available;
        if (sortBy === 'onhand_desc') return b.onHand - a.onHand;
        if (sortBy === 'product_asc') return a.variant.product.name.localeCompare(b.variant.product.name);
        return a.variant.sku.localeCompare(b.variant.sku);
      });
  }, [stock, search, warehouseFilter, statusFilter, minAvail, maxAvail, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const exportCsv = () => {
    const header = ['SKU', 'Product', 'Variant', 'Warehouse', 'OnHand', 'Reserved', 'Quarantined', 'Damaged', 'InTransit', 'Available', 'Status'];
    const rows = filtered.map((r) => [
      r.variant.sku,
      r.variant.product.name,
      r.variant.title,
      r.warehouse.code,
      r.onHand,
      r.reserved,
      r.quarantined,
      r.damaged,
      r.inTransit ?? 0,
      r.available,
      r.level,
    ]);
    const csv = buildSafeCsv(header, rows);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `forme-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`Exported ${filtered.length} SKU rows (formula-safe CSV).`);
  };

  const saveAdjust = async () => {
    if (!editing) return;
    const parsed = Number(adjustQty);
    if (Number.isNaN(parsed)) return;
    const delta = adjustMode === 'set' ? parsed - editing.onHand : parsed;
    if (editing.onHand + delta < 0) {
      toast.error('Stock cannot become negative.');
      return;
    }
    setSaving(true);
    try {
      if (delta !== 0) {
        await apiClient.post('/admin/inventory/adjustments', {
          variantId: editing.variantId,
          warehouseId: editing.warehouseId,
          delta,
          reason,
        });
      }
      toast.success(`Updated ${editing.variant.sku} → ${editing.onHand + delta}`);
      setEditing(null);
      await qc.invalidateQueries({ queryKey: ['admin', 'inventory'] });
    } catch {
      toast.error('Failed to adjust stock.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.025em]">Inventory Explorer</h1>
          <p className="text-[12.5px] text-[var(--admin-text-muted)]">
            Phase 4.3 · Authoritative SKU balances across warehouses with live filtering & CSV export
          </p>
        </div>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12.5px] font-medium text-white"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>

      <InventorySubNav />

      <section className="admin-card p-5">
        <div className="mb-3 grid grid-cols-1 gap-2.5 md:grid-cols-[1fr_200px_180px_180px_auto]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--admin-text-muted)]" />
            <input
              type="text"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search SKU, product, color/size, or warehouse…"
              className="h-9 w-full rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)] pr-4 pl-10 text-[12.5px] outline-none focus:border-[#202024] focus:bg-white"
            />
          </div>
          <CustomSelect className="w-full" size="sm" value={warehouseFilter} onChange={(v) => { setWarehouseFilter(v); setPage(1); }} options={[{ value: '', label: 'All Warehouses' }, ...warehouses.map((w) => ({ value: w.code, label: `${w.name} (${w.code})` }))]} ariaLabel="Warehouse" />
          <CustomSelect className="w-full" size="sm" value={statusFilter} onChange={(v) => { setStatusFilter(v); setPage(1); }} options={[{ value: '', label: 'All Statuses' }, { value: 'IN_STOCK', label: 'In Stock' }, { value: 'LOW', label: 'Low Stock' }, { value: 'CRITICAL', label: 'Critical' }, { value: 'OUT_OF_STOCK', label: 'Out of Stock' }]} ariaLabel="Status" />
          <CustomSelect className="w-full" size="sm" value={sortBy} onChange={(v) => { setSortBy(v); setPage(1); }} options={[{ value: 'sku_asc', label: 'SKU (A–Z)' }, { value: 'product_asc', label: 'Product (A–Z)' }, { value: 'avail_desc', label: 'Available ↓' }, { value: 'avail_asc', label: 'Available ↑' }, { value: 'onhand_desc', label: 'On-Hand ↓' }]} ariaLabel="Sort" />
          <button
            type="button"
            onClick={() => setShowAdv((s) => !s)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-3.5 text-[12px] font-medium"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" /> Range
          </button>
        </div>

        {showAdv && (
          <div className="mb-4 flex flex-wrap items-end gap-3 rounded-xl bg-[var(--admin-surface-secondary)] p-3">
            <div>
              <label className="mb-1 block text-[11px] text-[var(--admin-text-muted)]">Min Available</label>
              <input type="number" value={minAvail} onChange={(e) => { setMinAvail(e.target.value); setPage(1); }} className="h-8 w-28 rounded-lg border border-[var(--admin-border)] bg-white px-2.5 text-[12px]" />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-[var(--admin-text-muted)]">Max Available</label>
              <input type="number" value={maxAvail} onChange={(e) => { setMaxAvail(e.target.value); setPage(1); }} className="h-8 w-28 rounded-lg border border-[var(--admin-border)] bg-white px-2.5 text-[12px]" />
            </div>
            <button type="button" onClick={() => { setMinAvail(''); setMaxAvail(''); setSearch(''); setWarehouseFilter(''); setStatusFilter(''); setPage(1); }} className="h-8 cursor-pointer rounded-full border border-[var(--admin-border)] bg-white px-3 text-[11.5px]">Reset</button>
          </div>
        )}

        {isLoading ? (
          <div className="py-10 text-center text-[13px] text-[var(--admin-text-muted)]">Loading SKU balances…</div>
        ) : paged.length === 0 ? (
          <EmptyState icon={<Boxes className="h-5 w-5" />} title="No matching inventory rows" description="Try broadening your search or filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--admin-divider)] text-[11px] text-[var(--admin-text-muted)]">
                  <th className="py-2.5 pr-3">SKU</th>
                  <th className="px-2.5 py-2.5">Product / Variant</th>
                  <th className="px-2.5 py-2.5">Warehouse</th>
                  <th className="px-2.5 py-2.5 text-right">On-Hand</th>
                  <th className="px-2.5 py-2.5 text-right">Reserved</th>
                  <th className="px-2.5 py-2.5 text-right">Quar.</th>
                  <th className="px-2.5 py-2.5 text-right">Dmg.</th>
                  <th className="px-2.5 py-2.5 text-right">Transit</th>
                  <th className="px-2.5 py-2.5 text-right">Available</th>
                  <th className="px-2.5 py-2.5 text-right">Value (PKR)</th>
                  <th className="px-2.5 py-2.5">Status</th>
                  <th className="py-2.5 pl-2.5 text-right">Edit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-divider)]">
                {paged.map((r) => {
                  const unitCost = Number(r.variant.costPrice ?? r.variant.product.costPrice ?? 0);
                  return (
                    <tr key={r.id} className="hover:bg-[var(--admin-surface-secondary)]/50">
                      <td className="py-2.5 pr-3 font-mono text-[11.5px] font-medium">{r.variant.sku}</td>
                      <td className="px-2.5 py-2.5">
                        <div className="font-medium text-[var(--admin-text-primary)]">{r.variant.product.name}</div>
                        <div className="text-[11px] text-[var(--admin-text-muted)]">{r.variant.title}</div>
                      </td>
                      <td className="px-2.5 py-2.5 font-mono text-[11.5px]">{r.warehouse.code}</td>
                      <td className="admin-tabular px-2.5 py-2.5 text-right">{r.onHand}</td>
                      <td className="admin-tabular px-2.5 py-2.5 text-right">{r.reserved}</td>
                      <td className="admin-tabular px-2.5 py-2.5 text-right">{r.quarantined}</td>
                      <td className="admin-tabular px-2.5 py-2.5 text-right">{r.damaged}</td>
                      <td className="admin-tabular px-2.5 py-2.5 text-right text-[var(--admin-blue)]">{r.inTransit ?? 0}</td>
                      <td className="admin-tabular px-2.5 py-2.5 text-right font-semibold">{r.available}</td>
                      <td className="admin-tabular px-2.5 py-2.5 text-right">{(unitCost * r.onHand).toLocaleString()}</td>
                      <td className="px-2.5 py-2.5">
                        <StatusBadge label={r.level.replace(/_/g, ' ')} tone={r.level === 'IN_STOCK' ? 'green' : r.level === 'LOW' ? 'yellow' : 'red'} />
                      </td>
                      <td className="py-2.5 pl-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => { setEditing(r); setAdjustMode('set'); setAdjustQty(String(r.onHand)); }}
                          className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--admin-surface-secondary)]"
                          aria-label={`Adjust ${r.variant.sku}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filtered.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--admin-divider)] pt-4 text-[12px]">
            <div className="flex items-center gap-3">
              <span className="admin-tabular text-[var(--admin-text-secondary)]">
                Showing {(safePage - 1) * pageSize + 1}–{Math.min(filtered.length, safePage * pageSize)} of {filtered.length} SKUs
              </span>
              <div className="w-28">
                <CustomSelect className="w-full" size="sm" value={String(pageSize)} onChange={(v) => { setPageSize(Number(v)); setPage(1); }} options={[{ value: '10', label: '10 / page' }, { value: '20', label: '20 / page' }, { value: '50', label: '50 / page' }, { value: '100', label: '100 / page' }]} ariaLabel="Rows per page" />
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button type="button" disabled={safePage <= 1} onClick={() => setPage((p) => p - 1)} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--admin-border)] disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
              <span className="admin-tabular px-2.5 font-medium">Page {safePage} / {totalPages}</span>
              <button type="button" disabled={safePage >= totalPages} onClick={() => setPage((p) => p + 1)} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--admin-border)] disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
        )}
      </section>

      {editing && (
        <div className="fixed inset-0 z-[9990] flex items-center justify-center bg-black/35 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-md rounded-2xl border border-[var(--admin-border)] bg-white p-5 shadow-xl">
            <div className="mb-3 flex items-start justify-between">
              <div>
                <h2 className="text-[16px] font-medium">Quick Stock Adjustment</h2>
                <p className="font-mono text-[11.5px] text-[var(--admin-text-muted)]">{editing.variant.sku} · {editing.warehouse.code}</p>
              </div>
              <button type="button" onClick={() => setEditing(null)} className="cursor-pointer rounded-full p-1 hover:bg-[var(--admin-surface-secondary)]"><X className="h-4 w-4" /></button>
            </div>
            <div className="mb-3 grid grid-cols-2 gap-1.5 rounded-full bg-[var(--admin-surface-secondary)] p-1">
              <button type="button" onClick={() => { setAdjustMode('set'); setAdjustQty(String(editing.onHand)); }} className={`cursor-pointer rounded-full py-1.5 text-[12px] font-medium ${adjustMode === 'set' ? 'bg-white shadow-xs' : ''}`}>Set Exact</button>
              <button type="button" onClick={() => { setAdjustMode('delta'); setAdjustQty('0'); }} className={`cursor-pointer rounded-full py-1.5 text-[12px] font-medium ${adjustMode === 'delta' ? 'bg-white shadow-xs' : ''}`}>Add / Sub</button>
            </div>
            <input type="number" value={adjustQty} onChange={(e) => setAdjustQty(e.target.value)} className="admin-tabular mb-3 h-10 w-full rounded-[10px] border border-[var(--admin-border)] px-3 text-[13.5px]" />
            <CustomSelect className="mb-4 w-full" size="sm" value={reason} onChange={setReason} options={[{ value: 'Restock / Received', label: 'Restock / Received' }, { value: 'Physical Cycle Count', label: 'Physical Cycle Count' }, { value: 'Damaged / Write-off', label: 'Damaged / Write-off' }, { value: 'Manual Correction', label: 'Manual Correction' }]} ariaLabel="Reason" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditing(null)} className="h-9 cursor-pointer rounded-full border border-[var(--admin-border)] px-4 text-[12px]">Cancel</button>
              <button type="button" disabled={saving} onClick={() => void saveAdjust()} className="h-9 cursor-pointer rounded-full bg-[#202024] px-5 text-[12px] font-medium text-white">{saving ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
