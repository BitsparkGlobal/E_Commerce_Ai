'use client';

import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  DollarSign,
  Plus,
  ShoppingBag,
  Truck,
} from 'lucide-react';
import Link from 'next/link';
import { StatCard } from '@/components/admin/dashboard/StatCard';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { orderKeys, ordersApi } from '@/features/admin/orders/api/orders.api';
import { OrderSubNav } from '@/features/admin/orders/components/OrderSubNav';

export default function OrdersDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: orderKeys.dashboard(),
    queryFn: ordersApi.getDashboard,
  });

  const k = data?.kpis;
  const recent = data?.recentOrders ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.025em]">Order Management (M07)</h1>
          <p className="text-[12.5px] text-[var(--admin-text-muted)]">
            Phase 5 · Centralized order processing, atomic stock reservation, COD verification & PDF invoices
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/orders/all" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-4 text-[12.5px] font-medium">
            Explorer <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          <Link href="/admin/orders/new" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12.5px] font-medium text-white">
            <Plus className="h-3.5 w-3.5" /> Create Order
          </Link>
        </div>
      </div>

      <OrderSubNav />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard index={0} title="Total Orders" value={String(k?.totalOrders ?? 0)} icon={ShoppingBag} accent="blue" footerLabel={`AOV: PKR ${(k?.avgOrderValue ?? 0).toLocaleString()}`} periodLabel="Live" />
        <StatCard index={1} title="Gross Placed Value" value={`PKR ${(k?.grossPlacedValue ?? 0).toLocaleString()}`} icon={DollarSign} accent="pink" footerLabel={`Collected: PKR ${(k?.collectedPayments ?? 0).toLocaleString()}`} periodLabel="PKR" />
        <StatCard index={2} title="COD Outstanding" value={`PKR ${(k?.codOutstanding ?? 0).toLocaleString()}`} icon={Clock} accent="orange" footerLabel={`${k?.pendingConfirmation ?? 0} pending · ${k?.underReview ?? 0} risk review`} periodLabel="COD" />
        <StatCard index={3} title="In Transit / Delivered" value={`${k?.inTransit ?? 0} / ${k?.delivered ?? 0}`} icon={Truck} accent="green" footerLabel={`${k?.readyToShip ?? 0} ready to ship · ${k?.cancelled ?? 0} cancelled`} periodLabel="Flow" />
      </section>

      <section className="admin-card p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-[15px] font-medium">Recent Orders</h2>
          <Link href="/admin/orders/all" className="text-[12px] font-medium text-[#2878ff] hover:underline">View all orders</Link>
        </div>
        {isLoading ? (
          <div className="py-8 text-center text-[13px] text-[var(--admin-text-muted)]">Loading orders…</div>
        ) : recent.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-5 w-5" />}
            title="No orders placed yet"
            description="Your live database has zero artificial orders. Create your first manual order to test reservation, dispatch, COD, and PDF invoices."
            action={
              <Link href="/admin/orders/new" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12.5px] font-medium text-white">
                <Plus className="h-3.5 w-3.5" /> Create first order
              </Link>
            }
          />
        ) : (
          <div className="divide-y divide-[var(--admin-divider)] text-[13px]">
            {recent.map((o) => (
              <Link key={o.id} href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 hover:bg-[var(--admin-surface-secondary)]/50">
                <div>
                  <span className="font-mono font-semibold">{o.orderNumber}</span> · {o.customerName}
                </div>
                <div className="flex items-center gap-2">
                  <span className="admin-tabular font-medium">PKR {o.grandTotal.toLocaleString()}</span>
                  <StatusBadge label={o.orderStatus} tone={o.orderStatus === 'COMPLETED' ? 'green' : o.orderStatus === 'CANCELLED' ? 'red' : 'blue'} />
                  <StatusBadge label={o.paymentStatus} tone={o.paymentStatus === 'PAID' ? 'green' : 'yellow'} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
