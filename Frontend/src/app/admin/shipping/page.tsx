'use client';

import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, DollarSign, Truck, Users } from 'lucide-react';
import Link from 'next/link';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { shipKeys, shippingApi } from '@/features/admin/shipping/api/shipping.api';
import { ShippingSubNav } from '@/features/admin/shipping/components/ShippingSubNav';

export default function ShippingDashboardPage() {
  const { data } = useQuery({ queryKey: shipKeys.dashboard(), queryFn: shippingApi.getDashboard });
  const k = data?.kpis;
  const recent = data?.recentShipments ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.025em]">Shipping & Logistics (M08)</h1>
          <p className="text-[12.5px] text-[var(--admin-text-muted)]">
            Phase 6 · Pakistani Multi-Courier Integration (TCS, Leopards, PostEx, M&P, Trax, BlueEX), Rate Engine & COD Reconciliation
          </p>
        </div>
        <Link href="/admin/shipping/couriers" className="inline-flex h-9 items-center rounded-full bg-[#202024] px-4 text-[12.5px] font-medium text-white">
          Configure Couriers
        </Link>
      </div>

      <ShippingSubNav />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard index={0} title="Total Shipments" value={String(k?.totalShipments ?? 0)} icon={Truck} accent="blue" footerLabel={`${k?.booked ?? 0} booked · ${k?.inTransit ?? 0} in transit`} periodLabel="Live" />
        <StatCard index={1} title="Delivered / RTO" value={`${k?.delivered ?? 0} / ${k?.rto ?? 0}`} icon={CheckCircle2} accent="green" footerLabel={k?.deliverySuccessRate !== null && k?.deliverySuccessRate !== undefined ? `${k.deliverySuccessRate}% success rate` : 'No completed deliveries yet'} periodLabel="SLA" />
        <StatCard index={2} title="COD Outstanding" value={`PKR ${(k?.codOutstanding ?? 0).toLocaleString()}`} icon={DollarSign} accent="pink" footerLabel={`Expenses: PKR ${(k?.shippingExpenses ?? 0).toLocaleString()}`} periodLabel="COD" />
        <StatCard index={3} title="Active Couriers / Riders" value={`${k?.activeCouriers ?? 0} / ${k?.activeRiders ?? 0}`} icon={Users} accent="orange" footerLabel={`Discrepancy: PKR ${(k?.totalDiscrepancy ?? 0).toLocaleString()}`} periodLabel="Fleet" />
      </section>

      <section className="admin-card p-5">
        <h2 className="mb-3 text-[15px] font-medium">Recent Shipments</h2>
        {recent.length === 0 ? (
          <EmptyState icon={<AlertTriangle className="h-5 w-5" />} title="No shipments booked yet" description="Configure a courier account in MANUAL/SANDBOX mode or simulate shipping rates with our calculator." action={<Link href="/admin/shipping/rates" className="inline-flex h-9 items-center rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white">Open Rate Simulator</Link>} />
        ) : (
          <div className="divide-y divide-[var(--admin-divider)] text-[13px]">
            {recent.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-mono font-semibold">{s.shipmentNumber}</span> · {s.providerCode} → {s.destinationCity}
                </div>
                <div className="flex items-center gap-2">
                  <span className="admin-tabular text-[12px]">PKR {s.shippingCost.toLocaleString()}</span>
                  <StatusBadge label={s.status} tone={s.status === 'DELIVERED' ? 'green' : 'blue'} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
