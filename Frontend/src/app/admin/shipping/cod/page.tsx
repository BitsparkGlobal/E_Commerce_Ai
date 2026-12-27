'use client';

import { useQuery } from '@tanstack/react-query';
import { DollarSign } from 'lucide-react';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { shipKeys, shippingApi } from '@/features/admin/shipping/api/shipping.api';
import { ShippingSubNav } from '@/features/admin/shipping/components/ShippingSubNav';

export default function CodSettlementsPage() {
  const { data: settlements = [] } = useQuery({
    queryKey: shipKeys.settlements(),
    queryFn: shippingApi.listSettlements,
  });

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">COD Settlements & Reconciliation</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">Expected Settlement = COD Collected − Shipping − COD Fee − Deductions</p>
      </div>
      <ShippingSubNav />
      <section className="admin-card p-5">
        {settlements.length === 0 ? (
          <EmptyState icon={<DollarSign className="h-5 w-5" />} title="No courier settlements recorded yet" description="Post courier remittance statements to automatically detect variances and shortages." />
        ) : (
          <div className="divide-y divide-[var(--admin-divider)] text-[13px]">
            {settlements.map((s) => (
              <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div>
                  <span className="font-mono font-semibold">{s.settlementNumber}</span> · {s.courierAccount.providerCode}
                </div>
                <div className="flex items-center gap-3">
                  <span className="admin-tabular">Exp: {Number(s.expectedAmount).toLocaleString()} · Act: {Number(s.actualAmount).toLocaleString()} · Var: <b>{Number(s.variance).toLocaleString()}</b></span>
                  <StatusBadge label={s.status} tone={s.status === 'RECONCILED' ? 'green' : 'red'} />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
