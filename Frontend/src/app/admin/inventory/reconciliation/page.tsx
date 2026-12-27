'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Layers, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { inventoryEnterpriseApi, invKeys } from '@/features/admin/inventory/api/inventory.api';
import { InventorySubNav } from '@/features/admin/inventory/components/InventorySubNav';

export default function InventoryReconciliationPage() {
  const qc = useQueryClient();
  const [backfilling, setBackfilling] = useState(false);

  const { data, isFetching, refetch } = useQuery({
    queryKey: invKeys.reconciliation(),
    queryFn: inventoryEnterpriseApi.reconcile,
  });

  const runBackfill = async () => {
    setBackfilling(true);
    try {
      const res = await inventoryEnterpriseApi.backfillCostLayers();
      toast.success(`Backfill complete: created ${res.layersCreated} FIFO cost layer(s) across ${res.scanned} balances.`);
      await qc.invalidateQueries({ queryKey: invKeys.all });
    } catch {
      toast.error('Cost layer backfill failed.');
    } finally {
      setBackfilling(false);
    }
  };

  const discs = data?.discrepancies ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.025em]">Inventory Reconciliation</h1>
          <p className="text-[12.5px] text-[var(--admin-text-muted)]">
            Phase 4.16.2 · 5-invariant check: Negative buckets, Movement ledger, Active reservations, In-transit transfers & FIFO cost layers
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {(data?.costLayerDiscrepancies ?? 0) > 0 && (
            <button
              type="button"
              disabled={backfilling}
              onClick={() => void runBackfill()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#2878ff] px-4 text-[12px] font-medium text-white disabled:opacity-50"
            >
              <Layers className="h-3.5 w-3.5" /> {backfilling ? 'Backfilling…' : 'Backfill Missing Cost Layers'}
            </button>
          )}
          <button
            type="button"
            onClick={() => void refetch()}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} /> Run All 5 Checks
          </button>
        </div>
      </div>

      <InventorySubNav />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard index={0} title="Balances Checked" value={String(data?.totalChecked ?? 0)} icon={ShieldCheck} accent="blue" footerLabel="Across all warehouses" periodLabel="Live" />
        <StatCard index={1} title="Ledger Diffs" value={String(data?.ledgerDiscrepancies ?? 0)} icon={CheckCircle2} accent="green" footerLabel="Physical vs Movements" periodLabel="Check" />
        <StatCard index={2} title="Reservation / Transit Diffs" value={`${data?.reservationDiscrepancies ?? 0} / ${data?.transitDiscrepancies ?? 0}`} icon={ShieldAlert} accent="orange" footerLabel="Open docs vs Buckets" periodLabel="Check" />
        <StatCard index={3} title="Cost Layer Diffs" value={String(data?.costLayerDiscrepancies ?? 0)} icon={Layers} accent="pink" footerLabel="FIFO layers vs On-Hand" periodLabel="Check" />
      </section>

      <section className="admin-card p-5">
        {discs.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-5 w-5 text-[#10b83f]" />}
            title="All 5 reconciliation checks passed"
            description="Physical balances, immutable movement ledger, reservations, in-transit transfers, and FIFO cost layers are 100% consistent."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--admin-divider)] text-[11px] text-[var(--admin-text-muted)]">
                  <th className="py-2.5 pr-3">Check</th>
                  <th className="px-2.5 py-2.5">SKU</th>
                  <th className="px-2.5 py-2.5">Warehouse</th>
                  <th className="px-2.5 py-2.5 text-right">Expected</th>
                  <th className="px-2.5 py-2.5 text-right">Actual</th>
                  <th className="px-2.5 py-2.5 text-right">Diff</th>
                  <th className="px-2.5 py-2.5 text-right">Impact (PKR)</th>
                  <th className="py-2.5 pl-2.5">Possible Cause</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-divider)]">
                {discs.map((d, idx) => (
                  <tr key={`${d.balanceId}-${d.checkType}-${idx}`}>
                    <td className="py-2 pr-3"><StatusBadge label={String(d.checkType ?? 'CHECK')} tone="yellow" /></td>
                    <td className="px-2.5 py-2 font-mono text-[11.5px] font-medium">{d.sku}</td>
                    <td className="px-2.5 py-2 font-mono text-[11.5px]">{d.warehouse}</td>
                    <td className="admin-tabular px-2.5 py-2 text-right">{d.expectedQty}</td>
                    <td className="admin-tabular px-2.5 py-2 text-right">{d.actualQty}</td>
                    <td className="admin-tabular px-2.5 py-2 text-right font-semibold text-[#dc2626]">{d.diff}</td>
                    <td className="admin-tabular px-2.5 py-2 text-right">{(d.financialImpact ?? 0).toLocaleString()}</td>
                    <td className="py-2 pl-2.5 text-[11.5px] text-[var(--admin-text-muted)]">{d.possibleCause}</td>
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
