'use client';

import { useQuery } from '@tanstack/react-query';
import { ShieldCheck, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomDatePicker } from '@/components/ui/custom-date-picker';
import { CustomSelect } from '@/components/ui/custom-select';
import { inventoryEnterpriseApi } from '@/features/admin/inventory/api/inventory.api';
import { InventorySubNav } from '@/features/admin/inventory/components/InventorySubNav';
import { apiClient } from '@/services/api-client';

function unwrap<T>(p: unknown): T {
  return p && typeof p === 'object' && 'data' in p ? (p as { data: T }).data : (p as T);
}

interface MovementRow {
  id: string;
  type: string;
  quantityDelta: number;
  previousOnHand: number;
  newOnHand: number;
  reason: string | null;
  referenceType: string | null;
  createdAt: string;
  variant: { sku: string; title: string };
  warehouse: { code: string };
}

export default function InventoryMovementsPage() {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const { data: movements = [] } = useQuery({
    queryKey: ['admin', 'inventory', 'movements'],
    queryFn: async () => unwrap<MovementRow[]>((await apiClient.get('/admin/inventory/movements')).data),
  });

  const types = useMemo(() => Array.from(new Set(movements.map((m) => m.type))).sort(), [movements]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fromTs = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const toTs = dateTo ? new Date(`${dateTo}T23:59:59`).getTime() : null;
    return movements.filter((m) => {
      if (typeFilter && m.type !== typeFilter) return false;
      const ts = new Date(m.createdAt).getTime();
      if (fromTs && ts < fromTs) return false;
      if (toTs && ts > toTs) return false;
      if (q && !`${m.variant.sku} ${m.variant.title} ${m.type} ${m.reason ?? ''} ${m.warehouse.code}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [movements, search, typeFilter, dateFrom, dateTo]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.025em]">Stock Movement Ledger</h1>
          <p className="text-[12.5px] text-[var(--admin-text-muted)]">
            Phase 4.5 · Append-only immutable transaction history & balance reconciliation
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            const r = await inventoryEnterpriseApi.reconcile();
            toast.success(r.isConsistent ? `Consistent: ${r.totalChecked} balances verified` : `${r.discrepancyCount} discrepancies found`);
          }}
          className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white"
        >
          <ShieldCheck className="h-3.5 w-3.5" /> Reconcile Ledger
        </button>
      </div>

      <InventorySubNav />

      <section className="admin-card p-5">
        <div className="mb-4 grid grid-cols-1 gap-2.5 md:grid-cols-[1fr_200px_180px_180px]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--admin-text-muted)]" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search SKU, reason, warehouse…" className="h-9 w-full rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)] pr-4 pl-10 text-[12.5px]" />
          </div>
          <CustomSelect className="w-full" size="sm" value={typeFilter} onChange={setTypeFilter} options={[{ value: '', label: 'All Types' }, ...types.map((t) => ({ value: t, label: t.replace(/_/g, ' ') }))]} ariaLabel="Movement type" />
          <CustomDatePicker value={dateFrom} onChange={setDateFrom} placeholder="From date" />
          <CustomDatePicker value={dateTo} onChange={setDateTo} placeholder="To date" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--admin-divider)] text-[11px] text-[var(--admin-text-muted)]">
                <th className="py-2.5 pr-3">Timestamp</th>
                <th className="px-2.5 py-2.5">SKU</th>
                <th className="px-2.5 py-2.5">Type</th>
                <th className="px-2.5 py-2.5">Warehouse</th>
                <th className="px-2.5 py-2.5 text-right">Prev → New</th>
                <th className="px-2.5 py-2.5 text-right">Delta</th>
                <th className="py-2.5 pl-2.5">Reason</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--admin-divider)]">
              {filtered.map((m) => (
                <tr key={m.id}>
                  <td className="admin-tabular py-2.5 pr-3 text-[11.5px] text-[var(--admin-text-muted)]">
                    {new Date(m.createdAt).toLocaleString()}
                  </td>
                  <td className="px-2.5 py-2.5 font-mono text-[11.5px] font-medium">{m.variant.sku}</td>
                  <td className="px-2.5 py-2.5"><StatusBadge label={m.type.replace(/_/g, ' ')} tone={m.quantityDelta >= 0 ? 'green' : 'blue'} /></td>
                  <td className="px-2.5 py-2.5 font-mono text-[11.5px]">{m.warehouse.code}</td>
                  <td className="admin-tabular px-2.5 py-2.5 text-right">{m.previousOnHand} → <strong>{m.newOnHand}</strong></td>
                  <td className={`admin-tabular px-2.5 py-2.5 text-right font-medium ${m.quantityDelta >= 0 ? 'text-[#0c8f30]' : 'text-[#dc2626]'}`}>
                    {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                  </td>
                  <td className="py-2.5 pl-2.5 text-[var(--admin-text-secondary)]">{m.reason ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
