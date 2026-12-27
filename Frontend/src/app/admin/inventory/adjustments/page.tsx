'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ClipboardCheck, Plus, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import { inventoryEnterpriseApi, invKeys } from '@/features/admin/inventory/api/inventory.api';
import { InventorySubNav } from '@/features/admin/inventory/components/InventorySubNav';
import { catalogApi } from '@/features/admin/catalog/api/catalog.api';

export default function InventoryAdjustmentsPage() {
  const qc = useQueryClient();
  const [whId, setWhId] = useState('');
  const [variantId, setVariantId] = useState('');
  const [adjType, setAdjType] = useState('CORRECTION');
  const [delta, setDelta] = useState('-1');
  const [reason, setReason] = useState('');

  const { data: warehouses = [] } = useQuery({ queryKey: invKeys.warehouses(), queryFn: inventoryEnterpriseApi.listWarehouses });
  const { data: variants = [] } = useQuery({ queryKey: ['admin', 'catalog', 'variants', 'all'], queryFn: catalogApi.listVariants });
  const { data: requests = [] } = useQuery({ queryKey: invKeys.adjustments(), queryFn: inventoryEnterpriseApi.listAdjustments });

  const submit = async () => {
    const w = whId || warehouses[0]?.id;
    if (!w || !variantId || !reason.trim()) {
      toast.error('Warehouse, SKU, and reason are required.');
      return;
    }
    await inventoryEnterpriseApi.createAdjustment({
      warehouseId: w,
      variantId,
      adjustmentType: adjType,
      quantityDelta: Number(delta),
      reason,
    });
    setReason('');
    toast.success('Adjustment request submitted for approval.');
    await qc.invalidateQueries({ queryKey: invKeys.all });
  };

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">Stock Adjustments & Approvals</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">
          Phase 4.7 · Request → Review → Approve & Post atomically to the ledger
        </p>
      </div>

      <InventorySubNav />

      <section className="admin-card space-y-3 p-5">
        <h2 className="text-[15px] font-medium">New Adjustment Request</h2>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-6">
          <CustomSelect className="w-full" size="sm" value={whId || warehouses[0]?.id || ''} onChange={setWhId} options={warehouses.map((w) => ({ value: w.id, label: w.code }))} ariaLabel="Warehouse" />
          <CustomSelect className="w-full md:col-span-2" size="sm" value={variantId} onChange={setVariantId} placeholder="Select SKU" options={variants.slice(0, 100).map((v) => ({ value: v.id, label: `${v.sku} · ${v.title}` }))} ariaLabel="SKU" />
          <CustomSelect className="w-full" size="sm" value={adjType} onChange={setAdjType} options={[{ value: 'CORRECTION', label: 'Correction' }, { value: 'DAMAGE', label: 'Damage' }, { value: 'LOSS', label: 'Loss' }, { value: 'FOUND', label: 'Found' }, { value: 'SAMPLE', label: 'Sample' }, { value: 'WRITE_OFF', label: 'Write-off' }]} ariaLabel="Type" />
          <input type="number" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="+/- qty" className="admin-tabular h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          <button type="button" onClick={() => void submit()} className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white">
            <Plus className="h-3.5 w-3.5" /> Submit
          </button>
        </div>
        <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Detailed reason for audit trail…" className="h-9 w-full rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
      </section>

      <section className="admin-card p-5">
        {requests.length === 0 ? (
          <EmptyState icon={<ClipboardCheck className="h-5 w-5" />} title="No adjustment requests" description="Submit a damage, loss, or correction request above for approval." />
        ) : (
          <div className="space-y-2.5">
            {requests.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] p-3.5 text-[12.5px]">
                <div>
                  <span className="font-mono font-semibold">{r.requestNumber}</span> · <span className="font-mono">{r.sku}</span> ({r.warehouse.code}) · {r.adjustmentType}
                  <div className="text-[11.5px] text-[var(--admin-text-muted)]">{r.reason} · Cost impact: PKR {Number(r.costImpact).toLocaleString()}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`admin-tabular font-semibold ${r.quantityDelta >= 0 ? 'text-[#0c8f30]' : 'text-[#dc2626]'}`}>
                    {r.quantityDelta >= 0 ? `+${r.quantityDelta}` : r.quantityDelta}
                  </span>
                  <StatusBadge label={r.status} tone={r.status === 'POSTED' ? 'green' : r.status === 'REJECTED' ? 'red' : 'yellow'} />
                  {r.status === 'SUBMITTED' && (
                    <>
                      <button type="button" onClick={async () => { await inventoryEnterpriseApi.decideAdjustment(r.id, true); toast.success('Approved & posted'); void qc.invalidateQueries({ queryKey: invKeys.all }); }} className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#10b83f] text-white" title="Approve & Post"><Check className="h-3.5 w-3.5" /></button>
                      <button type="button" onClick={async () => { await inventoryEnterpriseApi.decideAdjustment(r.id, false); toast.success('Rejected'); void qc.invalidateQueries({ queryKey: invKeys.all }); }} className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full bg-[#dc2626] text-white" title="Reject"><X className="h-3.5 w-3.5" /></button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
