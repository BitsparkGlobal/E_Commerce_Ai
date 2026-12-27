'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Lock, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import { catalogApi } from '@/features/admin/catalog/api/catalog.api';
import { inventoryEnterpriseApi, invKeys } from '@/features/admin/inventory/api/inventory.api';
import { InventorySubNav } from '@/features/admin/inventory/components/InventorySubNav';
import { createAttemptId } from '@/shared/idempotency';
import { apiClient } from '@/services/api-client';

function unwrap<T>(p: unknown): T {
  return p && typeof p === 'object' && 'data' in p ? (p as { data: T }).data : (p as T);
}

export default function InventoryReservationsPage() {
  const qc = useQueryClient();
  const [whId, setWhId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [qty, setQty] = useState('2');
  const [refId, setRefId] = useState('');

  const { data: warehouses = [] } = useQuery({ queryKey: invKeys.warehouses(), queryFn: inventoryEnterpriseApi.listWarehouses });
  const { data: variants = [] } = useQuery({ queryKey: ['admin', 'catalog', 'variants', 'all'], queryFn: catalogApi.listVariants });
  const { data: balances = [] } = useQuery({
    queryKey: ['admin', 'inventory', 'list'],
    queryFn: async () =>
      unwrap<
        Array<{
          id: string;
          variantId: string;
          warehouseId: string;
          onHand: number;
          reserved: number;
          available: number;
          variant: { sku: string; title: string; product: { name: string } };
          warehouse: { code: string };
        }>
      >((await apiClient.get('/admin/inventory')).data),
  });

  const reservedRows = balances.filter((b) => b.reserved > 0);

  const reserve = async () => {
    const w = whId || warehouses[0]?.id;
    if (!w || !variantId || Number(qty) <= 0) {
      toast.error('Select warehouse, SKU, and valid quantity.');
      return;
    }
    try {
      await apiClient.post('/admin/inventory/reservations', {
        warehouseId: w,
        variantId,
        quantity: Number(qty),
        referenceId: refId || `MANUAL-${createAttemptId('ref').slice(-10)}`,
        idempotencyKey: createAttemptId('res'),
      });
      setRefId('');
      toast.success('Stock reserved atomically.');
      await qc.invalidateQueries({ queryKey: invKeys.all });
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Insufficient available stock.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">Stock Reservations</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">
          Phase 4.16.6 · Atomic oversell-proof reservation engine ready for M07 Orders & POS
        </p>
      </div>

      <InventorySubNav />

      <section className="admin-card space-y-3 p-5">
        <h2 className="text-[15px] font-medium">Create Atomic Reservation</h2>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-5">
          <CustomSelect className="w-full" size="sm" value={whId || warehouses[0]?.id || ''} onChange={setWhId} options={warehouses.map((w) => ({ value: w.id, label: `${w.name} (${w.code})` }))} ariaLabel="Warehouse" />
          <CustomSelect className="w-full" size="sm" value={variantId} onChange={setVariantId} placeholder="Select SKU" options={variants.slice(0, 100).map((v) => ({ value: v.id, label: `${v.sku} · ${v.title}` }))} ariaLabel="SKU" />
          <input type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          <input value={refId} onChange={(e) => setRefId(e.target.value)} placeholder="Order / Ref ID" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          <button type="button" onClick={() => void reserve()} className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white">
            <Plus className="h-3.5 w-3.5" /> Reserve Stock
          </button>
        </div>
      </section>

      <section className="admin-card p-5">
        <h2 className="mb-3 text-[15px] font-medium">Currently Reserved Balances ({reservedRows.length})</h2>
        {reservedRows.length === 0 ? (
          <EmptyState icon={<Lock className="h-5 w-5" />} title="No active reservations" description="All physical units are currently unreserved and available for sale." />
        ) : (
          <div className="divide-y divide-[var(--admin-divider)] text-[13px]">
            {reservedRows.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-mono font-medium">{r.variant.sku}</span> · {r.variant.product.name} ({r.warehouse.code})
                </div>
                <div className="flex items-center gap-3">
                  <span className="admin-tabular text-[12px]">On-Hand: {r.onHand} · Avail: {r.available}</span>
                  <StatusBadge label={`Reserved: ${r.reserved}`} tone="blue" />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
