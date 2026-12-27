'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowRightLeft, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import { inventoryEnterpriseApi, invKeys } from '@/features/admin/inventory/api/inventory.api';
import { InventorySubNav } from '@/features/admin/inventory/components/InventorySubNav';
import { catalogApi } from '@/features/admin/catalog/api/catalog.api';

export default function InventoryTransfersPage() {
  const qc = useQueryClient();
  const [srcWh, setSrcWh] = useState('');
  const [dstWh, setDstWh] = useState('');
  const [variantId, setVariantId] = useState('');
  const [qty, setQty] = useState('10');
  const [notes, setNotes] = useState('');

  const { data: warehouses = [] } = useQuery({ queryKey: invKeys.warehouses(), queryFn: inventoryEnterpriseApi.listWarehouses });
  const { data: variants = [] } = useQuery({ queryKey: ['admin', 'catalog', 'variants', 'all'], queryFn: catalogApi.listVariants });
  const { data: transfers = [] } = useQuery({ queryKey: invKeys.transfers(), queryFn: inventoryEnterpriseApi.listTransfers });

  const create = async () => {
    if (!srcWh || !dstWh || !variantId || Number(qty) <= 0) {
      toast.error('Select source, destination, SKU, and valid quantity.');
      return;
    }
    try {
      await inventoryEnterpriseApi.createTransfer({
        sourceWarehouseId: srcWh,
        destinationWarehouseId: dstWh,
        notes,
        lines: [{ variantId, requestedQty: Number(qty) }],
      });
      toast.success('Transfer requested.');
      setNotes('');
      await qc.invalidateQueries({ queryKey: invKeys.all });
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Failed to create transfer.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">Warehouse Transfers</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">
          Phase 4.8 · Request → Approve → Dispatch (in-transit) → Receive (full or partial)
        </p>
      </div>

      <InventorySubNav />

      <section className="admin-card space-y-3 p-5">
        <h2 className="text-[15px] font-medium">Create Transfer Request</h2>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-5">
          <CustomSelect className="w-full" size="sm" value={srcWh} onChange={setSrcWh} placeholder="Source Warehouse" options={warehouses.map((w) => ({ value: w.id, label: `${w.name} (${w.code})` }))} ariaLabel="Source warehouse" />
          <CustomSelect className="w-full" size="sm" value={dstWh} onChange={setDstWh} placeholder="Destination" options={warehouses.map((w) => ({ value: w.id, label: `${w.name} (${w.code})` }))} ariaLabel="Destination warehouse" />
          <CustomSelect className="w-full" size="sm" value={variantId} onChange={setVariantId} placeholder="Select SKU" options={variants.slice(0, 100).map((v) => ({ value: v.id, label: `${v.sku} · ${v.title}` }))} ariaLabel="SKU" />
          <input type="number" min={1} value={qty} onChange={(e) => setQty(e.target.value)} placeholder="Qty" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          <button type="button" onClick={() => void create()} className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white">
            <Plus className="h-3.5 w-3.5" /> Create Transfer
          </button>
        </div>
      </section>

      <section className="admin-card p-5">
        {transfers.length === 0 ? (
          <EmptyState icon={<ArrowRightLeft className="h-5 w-5" />} title="No transfers yet" description="Create a warehouse-to-warehouse transfer above. Note: add a second warehouse under Warehouses if needed." />
        ) : (
          <div className="space-y-3">
            {transfers.map((t) => (
              <div key={t.id} className="rounded-xl border border-[var(--admin-border)] p-4">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[13px] font-semibold">{t.transferNumber}</span>{' '}
                    <span className="text-[12.5px] text-[var(--admin-text-secondary)]">
                      {t.sourceWarehouse.code} → {t.destinationWarehouse.code}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label={t.status.replace(/_/g, ' ')} tone={t.status === 'RECEIVED' ? 'green' : t.status === 'IN_TRANSIT' ? 'blue' : 'yellow'} />
                    {t.status === 'REQUESTED' && (
                      <button type="button" onClick={async () => { await inventoryEnterpriseApi.approveTransfer(t.id); toast.success('Approved'); void qc.invalidateQueries({ queryKey: invKeys.all }); }} className="cursor-pointer rounded-full bg-[#202024] px-3 py-1 text-[11.5px] font-medium text-white">Approve</button>
                    )}
                    {t.status === 'APPROVED' && (
                      <button type="button" onClick={async () => { await inventoryEnterpriseApi.dispatchTransfer(t.id); toast.success('Dispatched to in-transit'); void qc.invalidateQueries({ queryKey: invKeys.all }); }} className="cursor-pointer rounded-full bg-[#2878ff] px-3 py-1 text-[11.5px] font-medium text-white">Dispatch</button>
                    )}
                    {(t.status === 'IN_TRANSIT' || t.status === 'PARTIALLY_RECEIVED') && (
                      <button
                        type="button"
                        onClick={async () => {
                          await inventoryEnterpriseApi.receiveTransfer(t.id, {
                            lines: t.lines.map((l) => ({
                              lineId: l.id,
                              receivedQty: Math.max(0, l.dispatchedQty - l.receivedQty - l.damagedQty),
                            })),
                          });
                          toast.success('Received full pending quantity');
                          void qc.invalidateQueries({ queryKey: invKeys.all });
                        }}
                        className="cursor-pointer rounded-full bg-[#10b83f] px-3 py-1 text-[11.5px] font-medium text-white"
                      >
                        Receive Remaining
                      </button>
                    )}
                  </div>
                </div>
                <div className="text-[12px] text-[var(--admin-text-secondary)]">
                  {t.lines.map((l) => (
                    <div key={l.id} className="admin-tabular">
                      <span className="font-mono font-medium">{l.sku}</span> — Req: {l.requestedQty} · Disp: {l.dispatchedQty} · Recv: {l.receivedQty}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
