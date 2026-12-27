'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ClipboardList, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import { inventoryEnterpriseApi, invKeys } from '@/features/admin/inventory/api/inventory.api';
import { InventorySubNav } from '@/features/admin/inventory/components/InventorySubNav';

export default function InventoryCountsPage() {
  const qc = useQueryClient();
  const [whId, setWhId] = useState('');
  const [countType, setCountType] = useState('CYCLE');
  const [isBlind, setIsBlind] = useState(false);

  const { data: warehouses = [] } = useQuery({ queryKey: invKeys.warehouses(), queryFn: inventoryEnterpriseApi.listWarehouses });
  const { data: counts = [] } = useQuery({ queryKey: invKeys.counts(), queryFn: inventoryEnterpriseApi.listCounts });

  const createCount = async () => {
    const w = whId || warehouses[0]?.id;
    if (!w) return;
    await inventoryEnterpriseApi.createCount({ warehouseId: w, countType, isBlind });
    toast.success('Stock count snapshot created.');
    await qc.invalidateQueries({ queryKey: invKeys.all });
  };

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">Stock Counting & Reconciliation</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">
          Phase 4.10 · Cycle, full, and blind physical stock verification with variance posting
        </p>
      </div>

      <InventorySubNav />

      <section className="admin-card flex flex-wrap items-center gap-3 p-5">
        <div className="w-56">
          <CustomSelect className="w-full" size="sm" value={whId || warehouses[0]?.id || ''} onChange={setWhId} options={warehouses.map((w) => ({ value: w.id, label: `${w.name} (${w.code})` }))} ariaLabel="Warehouse" />
        </div>
        <div className="w-40">
          <CustomSelect className="w-full" size="sm" value={countType} onChange={setCountType} options={[{ value: 'CYCLE', label: 'Cycle Count' }, { value: 'FULL', label: 'Full Count' }, { value: 'BLIND', label: 'Blind Count' }]} ariaLabel="Count type" />
        </div>
        <button type="button" onClick={() => setIsBlind((b) => !b)} className={`h-9 cursor-pointer rounded-full border px-3.5 text-[12px] font-medium ${isBlind ? 'border-[#202024] bg-[#202024] text-white' : 'border-[var(--admin-border)] bg-white'}`}>
          {isBlind ? '✓ Blind Mode' : 'Blind Mode'}
        </button>
        <button type="button" onClick={() => void createCount()} className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white">
          <Plus className="h-3.5 w-3.5" /> Start Count Snapshot
        </button>
      </section>

      <section className="admin-card p-5">
        {counts.length === 0 ? (
          <EmptyState icon={<ClipboardList className="h-5 w-5" />} title="No stock counts yet" description="Start a snapshot count above to verify physical warehouse quantities." />
        ) : (
          <div className="space-y-3">
            {counts.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] p-4">
                <div>
                  <div className="font-mono text-[13px] font-semibold">{c.countNumber} · {c.warehouse.code} ({c.countType})</div>
                  <div className="text-[12px] text-[var(--admin-text-muted)]">
                    {c.lines.length} SKU lines · {c.isBlind ? 'Blind count' : 'Standard count'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge label={c.status} tone={c.status === 'POSTED' ? 'green' : 'blue'} />
                  {c.status !== 'POSTED' && (
                    <button
                      type="button"
                      onClick={async () => {
                        await inventoryEnterpriseApi.postCount(c.id);
                        toast.success('Count variances reconciled to ledger');
                        void qc.invalidateQueries({ queryKey: invKeys.all });
                      }}
                      className="cursor-pointer rounded-full bg-[#10b83f] px-3.5 py-1 text-[11.5px] font-medium text-white"
                    >
                      Approve & Post
                    </button>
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
