'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, BarChart3, Layers, TrendingUp } from 'lucide-react';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { inventoryEnterpriseApi, invKeys } from '@/features/admin/inventory/api/inventory.api';
import { InventorySubNav } from '@/features/admin/inventory/components/InventorySubNav';

export default function InventoryReplenishmentPage() {
  const { data } = useQuery({
    queryKey: invKeys.replenishment(),
    queryFn: inventoryEnterpriseApi.getReplenishment,
  });

  const abc = data?.abcSummary;
  const recs = data?.recommendations ?? [];
  const broken = data?.brokenSizeRuns ?? [];
  const fc = data?.forecast;

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">Replenishment, ABC & Forecasting</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">
          Phase 4.12 · Pareto ABC classification, reorder recommendations, broken size runs & honest demand forecasting
        </p>
      </div>

      <InventorySubNav />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard index={0} title="Class A SKUs (80% Value)" value={String(abc?.aCount ?? 0)} icon={TrendingUp} accent="green" footerLabel="Priority monitoring" periodLabel="ABC" />
        <StatCard index={1} title="Class B / C SKUs" value={`${abc?.bCount ?? 0} / ${abc?.cCount ?? 0}`} icon={BarChart3} accent="blue" footerLabel="Standard / periodic review" periodLabel="ABC" />
        <StatCard index={2} title="Reorder Suggestions" value={String(recs.length)} icon={AlertTriangle} accent="orange" footerLabel="At or below reorder point" periodLabel="ROP" />
        <StatCard index={3} title="Broken Size Runs" value={String(broken.length)} icon={Layers} accent="pink" footerLabel="Products missing sizes" periodLabel="Fashion" />
      </section>

      <section className="admin-card p-5">
        <h2 className="mb-2 text-[15px] font-medium">Demand Forecast Status</h2>
        {fc?.status === 'INSUFFICIENT_DATA' ? (
          <p className="rounded-xl bg-[var(--admin-surface-secondary)] p-4 text-[13px] text-[var(--admin-text-secondary)]">
            <strong>Insufficient historical sales data</strong> to produce a validated multi-day forecast yet (minimum 7 daily movement points required). Once orders and dispatches accumulate, MAE/WAPE-validated forecasts will render automatically.
          </p>
        ) : (
          <div className="flex flex-wrap items-center gap-4 text-[13px]">
            <StatusBadge label={`Model: ${fc?.model ?? '—'}`} tone="blue" />
            <span>Avg Daily Demand: <strong>{fc?.avgDailyDemand ?? 0}</strong></span>
            <span>30-Day Forecast Total: <strong>{fc?.forecastTotal ?? 0} units</strong></span>
            {fc?.wape !== null && <span>WAPE: <strong>{((fc?.wape ?? 0) * 100).toFixed(1)}%</strong></span>}
          </div>
        )}
      </section>

      <section className="admin-card p-5">
        <h2 className="mb-3 text-[15px] font-medium">ABC Classification Matrix (Top 50)</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--admin-divider)] text-[11px] text-[var(--admin-text-muted)]">
                <th className="py-2 pr-3">SKU</th>
                <th className="px-2.5 py-2">Product</th>
                <th className="px-2.5 py-2">Warehouse</th>
                <th className="px-2.5 py-2 text-right">Available</th>
                <th className="px-2.5 py-2 text-right">Stock Value (PKR)</th>
                <th className="py-2 pl-2.5">ABC Class</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--admin-divider)]">
              {(data?.abcItems ?? []).map((item) => (
                <tr key={item.id}>
                  <td className="py-2 pr-3 font-mono text-[11.5px] font-medium">{item.sku}</td>
                  <td className="px-2.5 py-2">{item.product} · {item.variant}</td>
                  <td className="px-2.5 py-2 font-mono text-[11.5px]">{item.warehouse}</td>
                  <td className="admin-tabular px-2.5 py-2 text-right">{item.available}</td>
                  <td className="admin-tabular px-2.5 py-2 text-right">{item.annualValue.toLocaleString()}</td>
                  <td className="py-2 pl-2.5">
                    <StatusBadge label={`Class ${item.abcClass}`} tone={item.abcClass === 'A' ? 'green' : item.abcClass === 'B' ? 'blue' : 'neutral'} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
