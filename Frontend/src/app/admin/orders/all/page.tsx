'use client';

import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Eye, Plus, Search, ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import { orderKeys, ordersApi } from '@/features/admin/orders/api/orders.api';
import { OrderSubNav } from '@/features/admin/orders/components/OrderSubNav';

export default function OrdersExplorerPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [channel, setChannel] = useState('');
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: orderKeys.list({ search, status, paymentStatus, channel, page }),
    queryFn: () =>
      ordersApi.listOrders({
        search: search || undefined,
        status: status || undefined,
        paymentStatus: paymentStatus || undefined,
        channel: channel || undefined,
        page,
        limit: 20,
      }),
  });

  const items = data?.items ?? [];
  const meta = data?.meta ?? { total: 0, page: 1, limit: 20, totalPages: 1 };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
        <div>
          <h1 className="text-[28px] font-medium tracking-[-0.025em]">Order Explorer</h1>
          <p className="text-[12.5px] text-[var(--admin-text-muted)]">Search, filter, inspect, dispatch, and manage all orders</p>
        </div>
        <Link href="/admin/orders/new" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12.5px] font-medium text-white">
          <Plus className="h-3.5 w-3.5" /> Create Order
        </Link>
      </div>

      <OrderSubNav />

      <section className="admin-card p-5">
        <div className="mb-4 grid grid-cols-1 gap-2.5 md:grid-cols-[1fr_180px_180px_180px]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--admin-text-muted)]" />
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search order #, customer, phone, SKU, city…" className="h-9 w-full rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)] pr-4 pl-10 text-[12.5px]" />
          </div>
          <CustomSelect className="w-full" size="sm" value={status} onChange={(v) => { setStatus(v); setPage(1); }} options={[{ value: '', label: 'All Order Status' }, { value: 'DRAFT', label: 'Draft' }, { value: 'CONFIRMED', label: 'Confirmed' }, { value: 'UNDER_REVIEW', label: 'Under Review' }, { value: 'PROCESSING', label: 'Processing' }, { value: 'COMPLETED', label: 'Completed' }, { value: 'CANCELLED', label: 'Cancelled' }]} ariaLabel="Order status" />
          <CustomSelect className="w-full" size="sm" value={paymentStatus} onChange={(v) => { setPaymentStatus(v); setPage(1); }} options={[{ value: '', label: 'All Payment Status' }, { value: 'UNPAID', label: 'Unpaid' }, { value: 'PARTIALLY_PAID', label: 'Partially Paid' }, { value: 'PAID', label: 'Paid' }]} ariaLabel="Payment status" />
          <CustomSelect className="w-full" size="sm" value={channel} onChange={(v) => { setChannel(v); setPage(1); }} options={[{ value: '', label: 'All Channels' }, { value: 'MANUAL_ADMIN', label: 'Manual Admin' }, { value: 'WEBSITE', label: 'Website' }, { value: 'INSTAGRAM', label: 'Instagram' }, { value: 'WHATSAPP', label: 'WhatsApp' }, { value: 'POS', label: 'POS' }]} ariaLabel="Sales channel" />
        </div>

        {isLoading ? (
          <div className="py-10 text-center text-[13px] text-[var(--admin-text-muted)]">Loading orders…</div>
        ) : items.length === 0 ? (
          <EmptyState icon={<ShoppingBag className="h-5 w-5" />} title="No orders match" description="Create an order or adjust your filters." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--admin-divider)] text-[11px] text-[var(--admin-text-muted)]">
                  <th className="py-2.5 pr-3">Order #</th>
                  <th className="px-2.5 py-2.5">Customer</th>
                  <th className="px-2.5 py-2.5">Channel</th>
                  <th className="px-2.5 py-2.5 text-right">Qty</th>
                  <th className="px-2.5 py-2.5 text-right">Total (PKR)</th>
                  <th className="px-2.5 py-2.5">Status</th>
                  <th className="px-2.5 py-2.5">Payment</th>
                  <th className="px-2.5 py-2.5">Shipment</th>
                  <th className="py-2.5 pl-2.5 text-right">View</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-divider)]">
                {items.map((o) => (
                  <tr key={o.id} className="hover:bg-[var(--admin-surface-secondary)]/50">
                    <td className="py-2.5 pr-3 font-mono font-semibold">{o.orderNumber}</td>
                    <td className="px-2.5 py-2.5">
                      <div className="font-medium">{o.customerName}</div>
                      <div className="text-[11px] text-[var(--admin-text-muted)]">{o.customerPhone} · {o.shippingCity ?? '—'}</div>
                    </td>
                    <td className="px-2.5 py-2.5 text-[11.5px]">{o.salesChannel.replace(/_/g, ' ')}</td>
                    <td className="admin-tabular px-2.5 py-2.5 text-right">{o.totalQuantity}</td>
                    <td className="admin-tabular px-2.5 py-2.5 text-right font-semibold">{o.grandTotal.toLocaleString()}</td>
                    <td className="px-2.5 py-2.5"><StatusBadge label={o.orderStatus} tone={o.orderStatus === 'COMPLETED' ? 'green' : o.orderStatus === 'CANCELLED' ? 'red' : 'blue'} /></td>
                    <td className="px-2.5 py-2.5"><StatusBadge label={o.paymentStatus} tone={o.paymentStatus === 'PAID' ? 'green' : 'yellow'} /></td>
                    <td className="px-2.5 py-2.5"><StatusBadge label={o.shipmentStatus.replace(/_/g, ' ')} tone={o.shipmentStatus === 'DELIVERED' ? 'green' : o.shipmentStatus === 'DISPATCHED' ? 'blue' : 'neutral'} /></td>
                    <td className="py-2.5 pl-2.5 text-right">
                      <Link href={`/admin/orders/${o.id}`} className="inline-flex h-7 w-7 items-center justify-center rounded-full hover:bg-[var(--admin-surface-secondary)]"><Eye className="h-3.5 w-3.5" /></Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {meta.total > 0 && (
          <div className="mt-4 flex items-center justify-between border-t border-[var(--admin-divider)] pt-4 text-[12px]">
            <span className="admin-tabular text-[var(--admin-text-muted)]">Page {meta.page} of {meta.totalPages} · {meta.total} orders</span>
            <div className="flex gap-1">
              <button type="button" disabled={meta.page <= 1} onClick={() => setPage((p) => p - 1)} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--admin-border)] disabled:opacity-40"><ChevronLeft className="h-4 w-4" /></button>
              <button type="button" disabled={meta.page >= meta.totalPages} onClick={() => setPage((p) => p + 1)} className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--admin-border)] disabled:opacity-40"><ChevronRight className="h-4 w-4" /></button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
