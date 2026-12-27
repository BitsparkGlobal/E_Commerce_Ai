'use client';

import { useQuery } from '@tanstack/react-query';
import { Search, Truck } from 'lucide-react';
import { useState } from 'react';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import { shipKeys, shippingApi } from '@/features/admin/shipping/api/shipping.api';
import { ShippingSubNav } from '@/features/admin/shipping/components/ShippingSubNav';

export default function ShipmentsExplorerPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');

  const { data } = useQuery({
    queryKey: shipKeys.shipments({ search, status }),
    queryFn: () => shippingApi.listShipments({ search: search || undefined, status: status || undefined }),
  });

  const items = data?.items ?? [];

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">Shipments Explorer</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">Track all booked, in-transit, delivered, failed, and RTO shipments</p>
      </div>
      <ShippingSubNav />
      <section className="admin-card p-5">
        <div className="mb-4 grid grid-cols-1 gap-2.5 md:grid-cols-[1fr_200px]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--admin-text-muted)]" />
            <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search shipment #, tracking #, order #, city…" className="h-9 w-full rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)] pr-4 pl-10 text-[12.5px]" />
          </div>
          <CustomSelect className="w-full" size="sm" value={status} onChange={setStatus} options={[{ value: '', label: 'All Statuses' }, { value: 'BOOKED', label: 'Booked' }, { value: 'IN_TRANSIT', label: 'In Transit' }, { value: 'OUT_FOR_DELIVERY', label: 'Out for Delivery' }, { value: 'DELIVERED', label: 'Delivered' }, { value: 'DELIVERY_FAILED', label: 'Failed' }, { value: 'RTO_INITIATED', label: 'RTO Initiated' }]} ariaLabel="Status" />
        </div>
        {items.length === 0 ? (
          <EmptyState icon={<Truck className="h-5 w-5" />} title="No shipments found" description="Shipments appear here once booked from orders." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--admin-divider)] text-[11px] text-[var(--admin-text-muted)]">
                  <th className="py-2 pr-3">Shipment #</th>
                  <th className="px-2.5 py-2">Tracking #</th>
                  <th className="px-2.5 py-2">Courier</th>
                  <th className="px-2.5 py-2">Customer / City</th>
                  <th className="px-2.5 py-2 text-right">COD (PKR)</th>
                  <th className="px-2.5 py-2 text-right">Cost</th>
                  <th className="py-2 pl-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-divider)]">
                {items.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2 pr-3 font-mono font-semibold">{s.shipmentNumber}</td>
                    <td className="px-2.5 py-2 font-mono text-[11.5px]">{s.trackingNumber ?? '—'}</td>
                    <td className="px-2.5 py-2">{s.providerCode}</td>
                    <td className="px-2.5 py-2">{s.customerName} · {s.destinationCity}</td>
                    <td className="admin-tabular px-2.5 py-2 text-right">{s.codAmount.toLocaleString()}</td>
                    <td className="admin-tabular px-2.5 py-2 text-right">{s.shippingCost.toLocaleString()}</td>
                    <td className="py-2 pl-2.5"><StatusBadge label={s.status} tone={s.status === 'DELIVERED' ? 'green' : 'blue'} /></td>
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
