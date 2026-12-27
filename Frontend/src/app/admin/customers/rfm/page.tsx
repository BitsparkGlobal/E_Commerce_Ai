'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { CustomersSubNav } from '@/features/admin/customers/components/CustomersSubNav';

interface RfmRow {
  customerId: string;
  customerCode: string;
  displayName: string;
  city: string;
  recencyDays: number | null;
  frequency: number;
  monetary: number;
  rScore: number;
  fScore: number;
  mScore: number;
  rfmCode: string;
  segment: string;
}

export default function CustomerRfmPage() {
  const { data, isLoading } = useQuery<RfmRow[]>({
    queryKey: ['admin-customers-rfm'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/customers/rfm');
      return res.data?.data ?? res.data;
    },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#171717]">RFM Analysis</h1>
        <p className="text-[13px] text-[#737373]">Recency, Frequency & Monetary 1–5 scoring across 10 explainable segments</p>
      </div>
      <CustomersSubNav />
      <div className="rounded-2xl border border-[#ececea] bg-white p-4 overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#ececea] text-[12px] text-[#737373]">
            <tr>
              <th className="px-3 py-2.5">Customer</th>
              <th className="px-3 py-2.5">City</th>
              <th className="px-3 py-2.5 text-right">Recency (d)</th>
              <th className="px-3 py-2.5 text-right">Freq</th>
              <th className="px-3 py-2.5 text-right">Monetary</th>
              <th className="px-3 py-2.5 text-center">RFM</th>
              <th className="px-3 py-2.5">Segment</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f2f2ef]">
            {isLoading ? (
              <tr><td colSpan={7} className="py-8 text-center text-[#737373]">Calculating RFM scores…</td></tr>
            ) : !data?.length ? (
              <tr><td colSpan={7} className="py-8 text-center text-[#737373]">No customer profiles yet.</td></tr>
            ) : (
              data.map((r) => (
                <tr key={r.customerId} className="hover:bg-[#fafaf8]">
                  <td className="px-3 py-2.5">
                    <Link href={`/admin/customers/${r.customerId}`} className="font-medium text-[#171717] hover:underline">
                      {r.displayName}
                    </Link>
                    <div className="text-[11px] font-mono text-[#737373]">{r.customerCode}</div>
                  </td>
                  <td className="px-3 py-2.5">{r.city || '—'}</td>
                  <td className="px-3 py-2.5 text-right">{r.recencyDays ?? '—'}</td>
                  <td className="px-3 py-2.5 text-right">{r.frequency}</td>
                  <td className="px-3 py-2.5 text-right font-medium">PKR {r.monetary.toLocaleString()}</td>
                  <td className="px-3 py-2.5 text-center font-mono font-semibold">{r.rfmCode}</td>
                  <td className="px-3 py-2.5"><span className="rounded-full bg-[#f5f4f1] px-2.5 py-0.5 text-[11px] font-medium">{r.segment}</span></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
