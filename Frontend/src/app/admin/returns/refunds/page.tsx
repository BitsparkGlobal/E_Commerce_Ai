'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { ReturnsSubNav } from '@/features/admin/returns/components/ReturnsSubNav';

interface RefundRow {
  id: string;
  refundNumber: string;
  method: string;
  status: string;
  requestedAmount: number;
  processedAmount: number;
  bankReference: string | null;
  createdAt: string;
}

export default function RefundsPage() {
  const { data, isLoading } = useQuery<RefundRow[]>({
    queryKey: ['admin-returns-refunds'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/returns/refunds/list');
      return res.data?.data ?? res.data;
    },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#171717]">Refunds Register</h1>
        <p className="text-[13px] text-[#737373]">Ceiling-guarded refund requests, settlements & audit references</p>
      </div>
      <ReturnsSubNav />
      <div className="rounded-2xl border border-[#ececea] bg-white p-4 overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#ececea] text-[12px] text-[#737373]">
            <tr>
              <th className="px-3 py-2.5">Refund #</th>
              <th className="px-3 py-2.5">Method</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5">Bank / Ref</th>
              <th className="px-3 py-2.5 text-right">Requested</th>
              <th className="px-3 py-2.5 text-right">Processed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f2f2ef]">
            {isLoading ? (
              <tr><td colSpan={6} className="py-8 text-center text-[#737373]">Loading refunds…</td></tr>
            ) : !data?.length ? (
              <tr><td colSpan={6} className="py-8 text-center text-[#737373]">No refund records yet.</td></tr>
            ) : (
              data.map((f) => (
                <tr key={f.id} className="hover:bg-[#fafaf8]">
                  <td className="px-3 py-2.5 font-medium">{f.refundNumber}</td>
                  <td className="px-3 py-2.5">{f.method}</td>
                  <td className="px-3 py-2.5">
                    <span className="rounded-full bg-[#f5f4f1] px-2.5 py-0.5 text-[11px] font-medium">{f.status}</span>
                  </td>
                  <td className="px-3 py-2.5 text-[#737373]">{f.bankReference ?? '—'}</td>
                  <td className="px-3 py-2.5 text-right">PKR {Number(f.requestedAmount).toLocaleString()}</td>
                  <td className="px-3 py-2.5 text-right font-medium">PKR {Number(f.processedAmount).toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
