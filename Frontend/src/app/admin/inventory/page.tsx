'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  DollarSign,
  PackageCheck,
  PackageX,
  RefreshCw,
  ShieldCheck,
  TrendingUp,
  Truck,
  Warehouse,
} from 'lucide-react';
import Link from 'next/link';
import { toast } from 'sonner';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { inventoryEnterpriseApi, invKeys } from '@/features/admin/inventory/api/inventory.api';
import { InventorySubNav } from '@/features/admin/inventory/components/InventorySubNav';

function BarList({
  title,
  items,
  valueKey,
  labelKey,
  color,
  unit = '',
}: {
  title: string;
  items: Array<Record<string, unknown>>;
  valueKey: string;
  labelKey: string;
  color: string;
  unit?: string;
}) {
  const max = Math.max(1, ...items.map((i) => Number(i[valueKey] ?? 0)));
  return (
    <div className="admin-card p-5">
      <h3 className="mb-4 text-[15px] font-medium text-[var(--admin-text-primary)]">{title}</h3>
      {items.length === 0 ? (
        <p className="py-6 text-center text-[12.5px] text-[var(--admin-text-muted)]">No data recorded yet.</p>
      ) : (
        <div className="space-y-3">
          {items.slice(0, 8).map((item, idx) => {
            const val = Number(item[valueKey] ?? 0);
            const pct = Math.max(2, Math.round((val / max) * 100));
            return (
              <div key={idx} className="space-y-1">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="truncate pr-2 font-medium text-[var(--admin-text-primary)]">
                    {String(item[labelKey] ?? '—')}
                  </span>
                  <span className="admin-tabular shrink-0 text-[var(--admin-text-secondary)]">
                    {val.toLocaleString()}{unit}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--admin-surface-secondary)]">
                  <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, backgroundColor: color }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function InventoryDashboardPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: invKeys.dashboard(),
    queryFn: inventoryEnterpriseApi.getDashboard,
  });

  const { data: recon, refetch: runRecon } = useQuery({
    queryKey: invKeys.reconciliation(),
    queryFn: inventoryEnterpriseApi.reconcile,
  });

  const k = data?.kpis;
  const c = data?.charts;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.025em]">Inventory Intelligence</h1>
          <p className="text-[12.5px] text-[var(--admin-text-muted)]">
            M05 Inventory & M06 Warehouse Management · Authoritative balances, ledger, transfers & analytics
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              const r = await runRecon();
              toast.success(
                r.data?.isConsistent
                  ? `Ledger 100% consistent (${r.data.totalChecked} balances checked)`
                  : `Found ${r.data?.discrepancyCount} discrepancies`,
              );
            }}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-3.5 text-[12px] font-medium"
          >
            <ShieldCheck className="h-3.5 w-3.5 text-[var(--admin-green)]" />
            Reconcile Ledger
          </button>
          <button
            type="button"
            onClick={() => void qc.invalidateQueries({ queryKey: invKeys.all })}
            aria-label="Refresh inventory"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[var(--admin-border)] bg-white"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
          <Link
            href="/admin/inventory/stock"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12.5px] font-medium text-white hover:bg-[#101012]"
          >
            Open Explorer <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      <InventorySubNav />

      {isLoading ? (
        <div className="admin-card p-10 text-center text-[13px] text-[var(--admin-text-muted)]">
          Loading live inventory intelligence…
        </div>
      ) : (
        <>
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard index={0} title="Inventory Cost Value" value={`PKR ${(k?.totalCostValue ?? 0).toLocaleString()}`} icon={DollarSign} accent="pink" footerLabel={`Retail: PKR ${(k?.totalRetailValue ?? 0).toLocaleString()}`} periodLabel="Cost" />
            <StatCard index={1} title="Physical / Available" value={`${(k?.totalOnHand ?? 0).toLocaleString()} / ${(k?.totalAvailable ?? 0).toLocaleString()}`} icon={Boxes} accent="blue" footerLabel={`${k?.totalSkus ?? 0} SKUs · ${k?.totalProducts ?? 0} products`} periodLabel="Live" />
            <StatCard index={2} title="Reserved / In-Transit" value={`${k?.totalReserved ?? 0} / ${k?.totalInTransit ?? 0}`} icon={Truck} accent="green" footerLabel={`${k?.pendingTransfers ?? 0} active transfers`} periodLabel="Flow" />
            <StatCard index={3} title="Low / Out of Stock" value={`${k?.lowStockCount ?? 0} / ${k?.outOfStockCount ?? 0}`} icon={PackageX} accent="orange" footerLabel={`${k?.openAlertsCount ?? 0} open alerts`} periodLabel="Alerts" />
          </section>

          <section className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
            {[
              { label: 'Potential Gross Profit', val: `PKR ${(k?.potentialGrossProfit ?? 0).toLocaleString()}`, icon: TrendingUp },
              { label: 'Active Warehouses', val: String(k?.activeWarehouses ?? 0), icon: Warehouse },
              { label: 'Pending GRN Receipts', val: String(k?.pendingReceiving ?? 0), icon: PackageCheck },
              { label: 'Pending Adjustments', val: String(k?.pendingAdjustments ?? 0), icon: AlertTriangle },
              { label: 'Damaged / Quarantined', val: `${k?.totalDamaged ?? 0} / ${k?.totalQuarantined ?? 0}`, icon: PackageX },
              {
                label: 'Ledger Integrity',
                val: recon?.isConsistent ? '100% Synced' : `${recon?.discrepancyCount ?? 0} diffs`,
                icon: CheckCircle2,
              },
            ].map((item) => (
              <div key={item.label} className="admin-card flex flex-col justify-between gap-1.5 p-4">
                <div className="flex items-center justify-between text-[11px] font-medium text-[var(--admin-text-muted)]">
                  <span>{item.label}</span>
                  <item.icon className="h-3.5 w-3.5" />
                </div>
                <div className="admin-tabular text-[15px] font-semibold text-[var(--admin-text-primary)]">{item.val}</div>
              </div>
            ))}
          </section>

          {/* Interactive Distribution Charts */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <BarList title="Stock by Warehouse" items={c?.byWarehouse ?? []} labelKey="name" valueKey="onHand" color="#2878ff" unit=" units" />
            <BarList title="Stock by Category" items={c?.byCategory ?? []} labelKey="name" valueKey="units" color="#10b83f" unit=" units" />
            <BarList title="Size-Wise Distribution" items={c?.bySize ?? []} labelKey="size" valueKey="units" color="#ff398b" unit=" units" />
            <BarList title="Color-Wise Distribution" items={c?.byColor ?? []} labelKey="color" valueKey="units" color="#202024" unit=" units" />
          </section>

          {/* Status & Operations Summary */}
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="admin-card p-5">
              <h3 className="mb-3 text-[15px] font-medium">Stock Health Breakdown</h3>
              <div className="space-y-2.5">
                {(c?.statusBreakdown ?? []).map((s) => (
                  <div key={s.name} className="flex items-center justify-between rounded-xl bg-[var(--admin-surface-secondary)] px-3.5 py-2.5 text-[13px]">
                    <span>{s.name}</span>
                    <StatusBadge
                      label={`${s.value} SKUs`}
                      tone={s.name === 'In Stock' ? 'green' : s.name.includes('Low') ? 'yellow' : 'red'}
                    />
                  </div>
                ))}
              </div>
            </div>

            <div className="admin-card p-5">
              <h3 className="mb-3 text-[15px] font-medium">Quick Operations</h3>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { label: 'Explore All SKUs', href: '/admin/inventory/stock' },
                  { label: 'Receive Goods (GRN)', href: '/admin/inventory/receiving' },
                  { label: 'Transfer Between Warehouses', href: '/admin/inventory/transfers' },
                  { label: 'Adjustment Approvals', href: '/admin/inventory/adjustments' },
                  { label: 'Physical Stock Count', href: '/admin/inventory/counts' },
                  { label: 'Ask AI Intelligence', href: '/admin/inventory/intelligence' },
                ].map((q) => (
                  <Link
                    key={q.href}
                    href={q.href}
                    className="flex items-center justify-between rounded-xl border border-[var(--admin-border)] px-3.5 py-2.5 text-[12.5px] font-medium hover:bg-[var(--admin-surface-secondary)]"
                  >
                    <span className="truncate">{q.label}</span>
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--admin-text-muted)]" />
                  </Link>
                ))}
              </div>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
