'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, TicketPercent } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import { OrderSubNav } from '@/features/admin/orders/components/OrderSubNav';
import { apiClient } from '@/services/api-client';

function unwrap<T>(p: unknown): T {
  return p && typeof p === 'object' && 'data' in p ? (p as { data: T }).data : (p as T);
}

export default function AdminCouponsPage() {
  const qc = useQueryClient();
  const [code, setCode] = useState('');
  const [type, setType] = useState<'PERCENTAGE' | 'FIXED'>('PERCENTAGE');
  const [val, setVal] = useState('10');
  const [minOrder, setMinOrder] = useState('0');
  const [limit, setLimit] = useState('100');

  const { data: coupons = [] } = useQuery({
    queryKey: ['admin', 'orders', 'coupons'],
    queryFn: async () =>
      unwrap<
        Array<{
          id: string;
          code: string;
          discountType: string;
          discountValue: string | number;
          minOrderAmount: string | number;
          usageLimit: number | null;
          usedCount: number;
          isActive: boolean;
        }>
      >((await apiClient.get('/admin/orders/coupons')).data),
  });

  const create = async () => {
    if (!code.trim() || Number(val) <= 0) {
      toast.error('Enter a coupon code and positive value.');
      return;
    }
    await apiClient.post('/admin/orders/coupons', {
      code,
      discountType: type,
      discountValue: Number(val),
      minOrderAmount: Number(minOrder || 0),
      usageLimit: limit ? Number(limit) : undefined,
    });
    setCode('');
    toast.success('Coupon created.');
    await qc.invalidateQueries({ queryKey: ['admin', 'orders', 'coupons'] });
  };

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">Coupons & Promotions</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">Concurrency-safe redemption limits integrated with Cart, Checkout & Manual Orders</p>
      </div>
      <OrderSubNav />
      <section className="admin-card grid grid-cols-1 gap-2.5 p-5 md:grid-cols-6">
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code (SAVE10)" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 font-mono text-[12px] uppercase" />
        <CustomSelect className="w-full" size="sm" value={type} onChange={(v) => setType(v as typeof type)} options={[{ value: 'PERCENTAGE', label: 'Percentage (%)' }, { value: 'FIXED', label: 'Fixed (PKR)' }]} ariaLabel="Type" />
        <input type="number" value={val} onChange={(e) => setVal(e.target.value)} placeholder="Value" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
        <input type="number" value={minOrder} onChange={(e) => setMinOrder(e.target.value)} placeholder="Min order" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
        <input type="number" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="Usage limit" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
        <button type="button" onClick={() => void create()} className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white"><Plus className="h-3.5 w-3.5" /> Create</button>
      </section>
      <section className="admin-card p-5">
        {coupons.length === 0 ? (
          <EmptyState icon={<TicketPercent className="h-5 w-5" />} title="No coupons configured" description="Create a percentage or fixed coupon above to use in checkout." />
        ) : (
          <div className="divide-y divide-[var(--admin-divider)] text-[13px]">
            {coupons.map((c) => (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-mono font-semibold">{c.code}</span> · {c.discountType === 'PERCENTAGE' ? `${Number(c.discountValue)}%` : `PKR ${Number(c.discountValue)}`} off (min PKR {Number(c.minOrderAmount).toLocaleString()})
                </div>
                <div className="flex items-center gap-2">
                  <span className="admin-tabular text-[12px] text-[var(--admin-text-muted)]">Used: {c.usedCount}{c.usageLimit ? ` / ${c.usageLimit}` : ''}</span>
                  <button
                    type="button"
                    onClick={async () => { await apiClient.post(`/admin/orders/coupons/${c.id}/toggle`, {}); void qc.invalidateQueries({ queryKey: ['admin', 'orders', 'coupons'] }); }}
                    className="cursor-pointer"
                  >
                    <StatusBadge label={c.isActive ? 'ACTIVE' : 'PAUSED'} tone={c.isActive ? 'green' : 'neutral'} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
