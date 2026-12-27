'use client';

import { useQuery } from '@tanstack/react-query';
import { DollarSign, Layers, TrendingUp } from 'lucide-react';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import { inventoryEnterpriseApi, invKeys } from '@/features/admin/inventory/api/inventory.api';
import { InventorySubNav } from '@/features/admin/inventory/components/InventorySubNav';

export default function InventoryValuationPage() {
  const { data } = useQuery({
    queryKey: invKeys.valuation(),
    queryFn: inventoryEnterpriseApi.getValuation,
  });

  const s = data?.summary;
  const items = data?.items ?? [];

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">Inventory Valuation & Cost Layers</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">
          Phase 4.11 · Decimal-accurate acquisition cost, retail value, gross margin & FIFO layer tracking
        </p>
      </div>

      <InventorySubNav />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard index={0} title="Total Cost Basis" value={`PKR ${(s?.totalCost ?? 0).toLocaleString()}`} icon={DollarSign} accent="pink" footerLabel={`${s?.totalLayers ?? 0} FIFO cost layers`} periodLabel="Cost" />
        <StatCard index={1} title="Estimated Retail Value" value={`PKR ${(s?.totalRetail ?? 0).toLocaleString()}`} icon={Layers} accent="blue" footerLabel="At selling price" periodLabel="Retail" />
        <StatCard index={2} title="Potential Gross Profit" value={`PKR ${(s?.potentialProfit ?? 0).toLocaleString()}`} icon={TrendingUp} accent="green" footerLabel={`FIFO ref COGS: PKR ${(s?.fifoReferenceCheck.exampleCogs ?? 0).toLocaleString()}`} periodLabel="Margin" />
      </section>

      <section className="admin-card p-5">
        <h2 className="mb-3 text-[15px] font-medium">SKU Valuation Breakdown</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-[12.5px]">
            <thead>
              <tr className="border-b border-[var(--admin-divider)] text-[11px] text-[var(--admin-text-muted)]">
                <th className="py-2.5 pr-3">SKU</th>
                <th className="px-2.5 py-2.5">Product</th>
                <th className="px-2.5 py-2.5">Warehouse</th>
                <th className="px-2.5 py-2.5 text-right">Qty</th>
                <th className="px-2.5 py-2.5 text-right">Unit Cost</th>
                <th className="px-2.5 py-2.5 text-right">Cost Value</th>
                <th className="px-2.5 py-2.5 text-right">Retail Value</th>
                <th className="py-2.5 pl-2.5 text-right">Margin %</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--admin-divider)]">
              {items.slice(0, 60).map((i) => (
                <tr key={i.id}>
                  <td className="py-2 pr-3 font-mono text-[11.5px] font-medium">{i.sku}</td>
                  <td className="px-2.5 py-2">{i.product} · {i.variant}</td>
                  <td className="px-2.5 py-2 font-mono text-[11.5px]">{i.warehouse}</td>
                  <td className="admin-tabular px-2.5 py-2 text-right">{i.onHand}</td>
                  <td className="admin-tabular px-2.5 py-2 text-right">{i.unitCost.toLocaleString()}</td>
                  <td className="admin-tabular px-2.5 py-2 text-right">{i.costValue.toLocaleString()}</td>
                  <td className="admin-tabular px-2.5 py-2 text-right">{i.retailValue.toLocaleString()}</td>
                  <td className="admin-tabular py-2 pl-2.5 text-right text-[#0c8f30]">{i.grossMarginPct}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
