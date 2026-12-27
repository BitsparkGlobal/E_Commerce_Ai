'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { CustomersSubNav } from '@/features/admin/customers/components/CustomersSubNav';
import { AlertTriangle, CheckCircle2, HelpCircle } from 'lucide-react';

interface ReconDashboard {
  kpis?: {
    totalCustomers?: number;
    historicalNetValue?: number;
    totalRefunds?: number;
    totalStoreCredit?: number;
    predictedClvStatus?: string;
    cacStatus?: string;
  };
}

interface ReconRow {
  metric: string;
  authoritative: number | null;
  crmDerived: number | null;
  hasError: boolean;
  isLoading: boolean;
}

function toFiniteNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function toMinorUnits(val: number): number {
  return Math.round(val * 100);
}

export default function CustomerReconciliationPage() {
  const crmQ = useQuery<ReconDashboard>({
    queryKey: ['admin-customers-dashboard'],
    queryFn: async () => (await apiClient.get('/admin/customers/dashboard')).data?.data,
  });
  const ordersQ = useQuery<{ kpis?: { totalOrders?: number; grossPlacedValue?: number } }>({
    queryKey: ['admin-orders-dashboard'],
    queryFn: async () => (await apiClient.get('/admin/orders/dashboard')).data?.data,
  });
  const returnsQ = useQuery<{ kpis?: { processedRefundAmount?: number; storeCreditLiability?: number } }>({
    queryKey: ['admin-returns-dashboard'],
    queryFn: async () => (await apiClient.get('/admin/returns/dashboard')).data?.data,
  });

  const rows: ReconRow[] = [
    {
      metric: 'Processed Refunds (M09 ↔ M10)',
      authoritative: toFiniteNumber(returnsQ.data?.kpis?.processedRefundAmount),
      crmDerived: toFiniteNumber(crmQ.data?.kpis?.totalRefunds),
      hasError: returnsQ.isError || crmQ.isError,
      isLoading: returnsQ.isLoading || crmQ.isLoading,
    },
    {
      metric: 'Store Credit Liability (M09 ↔ M10)',
      authoritative: toFiniteNumber(returnsQ.data?.kpis?.storeCreditLiability),
      crmDerived: toFiniteNumber(crmQ.data?.kpis?.totalStoreCredit),
      hasError: returnsQ.isError || crmQ.isError,
      isLoading: returnsQ.isLoading || crmQ.isLoading,
    },
  ];

  const totalOrders = toFiniteNumber(ordersQ.data?.kpis?.totalOrders);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#171717]">CRM Financial Reconciliation</h1>
        <p className="text-[13px] text-[#737373]">
          Live cross-module verification across Orders, Returns &amp; CRM using exact minor-unit (paisa) comparison
        </p>
      </div>
      <CustomersSubNav />

      <div className="overflow-x-auto rounded-2xl border border-[#ececea] bg-white p-5">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#ececea] text-[12px] text-[#737373]">
            <tr>
              <th className="px-3 py-2.5">Reconciled Metric</th>
              <th className="px-3 py-2.5 text-right">Authoritative Ledger</th>
              <th className="px-3 py-2.5 text-right">CRM Derived</th>
              <th className="px-3 py-2.5 text-right">Discrepancy</th>
              <th className="px-3 py-2.5 text-right">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f2f2ef]">
            {rows.map((r) => {
              const bothPresent = r.authoritative !== null && r.crmDerived !== null;
              const diffMinor = bothPresent
                ? Math.abs(toMinorUnits(r.authoritative!) - toMinorUnits(r.crmDerived!))
                : null;
              const isMatch = !r.hasError && !r.isLoading && diffMinor === 0;
              const isMismatch = !r.hasError && !r.isLoading && diffMinor !== null && diffMinor > 0;

              return (
                <tr key={r.metric}>
                  <td className="px-3 py-3 font-medium text-[#171717]">{r.metric}</td>
                  <td className="px-3 py-3 text-right">
                    {r.isLoading ? 'Loading…' : r.authoritative === null ? 'Unavailable' : `PKR ${r.authoritative.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                  </td>
                  <td className="px-3 py-3 text-right">
                    {r.isLoading ? 'Loading…' : r.crmDerived === null ? 'Unavailable' : `PKR ${r.crmDerived.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                  </td>
                  <td className="px-3 py-3 text-right font-mono">
                    {diffMinor === null ? '—' : `PKR ${(diffMinor / 100).toFixed(2)}`}
                  </td>
                  <td className="px-3 py-3 text-right">
                    {r.isLoading ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#f4f4f2] px-2.5 py-0.5 text-[11px] font-medium text-[#737373]">
                        LOADING
                      </span>
                    ) : isMatch ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#ecfdf5] px-2.5 py-0.5 text-[11px] font-medium text-[#15803d]">
                        <CheckCircle2 className="h-3 w-3" /> MATCH
                      </span>
                    ) : isMismatch ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#fee2e2] px-2.5 py-0.5 text-[11px] font-medium text-[#dc2626]">
                        <AlertTriangle className="h-3 w-3" /> MISMATCH
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#fef3c7] px-2.5 py-0.5 text-[11px] font-medium text-[#b45309]">
                        <HelpCircle className="h-3 w-3" /> {r.hasError ? 'ERROR' : 'MISSING DATA'}
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="mt-4 text-[12px] text-[#737373]">
          Total Orders: <strong>{ordersQ.isLoading ? 'Loading…' : totalOrders === null ? 'Unavailable' : totalOrders}</strong> · Predictive CLV Status:{' '}
          <strong>{crmQ.data?.kpis?.predictedClvStatus ?? (crmQ.isError ? 'ERROR' : 'UNAVAILABLE')}</strong>
        </div>
      </div>
    </div>
  );
}
