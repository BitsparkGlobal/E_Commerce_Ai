'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { ReturnsSubNav } from '@/features/admin/returns/components/ReturnsSubNav';
import { toast } from 'sonner';

interface ReturnRow {
  id: string;
  rmaNumber: string;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  resolutionType: string;
  status: string;
  inspectionStatus: string;
  netRefundAmount: number;
  createdAt: string;
}

export default function AllReturnsPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery<{ items: ReturnRow[] }>({
    queryKey: ['admin-returns-list', search],
    queryFn: async () => {
      const res = await apiClient.get('/admin/returns', { params: { search: search || undefined } });
      return res.data?.data ?? res.data;
    },
  });

  const action = useMutation({
    mutationFn: async ({ id, kind }: { id: string; kind: 'approve' | 'receive' }) => {
      await apiClient.post(`/admin/returns/${id}/${kind}`, {});
    },
    onSuccess: () => {
      toast.success('Return status updated');
      qc.invalidateQueries({ queryKey: ['admin-returns-list'] });
      qc.invalidateQueries({ queryKey: ['admin-returns-dashboard'] });
    },
    onError: () => toast.error('Action failed'),
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#171717]">All Returns</h1>
          <p className="text-[13px] text-[#737373]">RMA authorizations, approvals & warehouse quarantine receiving</p>
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search RMA, order, customer…"
          className="w-64 rounded-xl border border-[#e5e5e3] bg-white px-3 py-2 text-[13px] outline-none focus:border-[#171717]"
        />
      </div>

      <ReturnsSubNav />

      <div className="rounded-2xl border border-[#ececea] bg-white p-4">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-[13px]">
            <thead className="border-b border-[#ececea] text-[12px] text-[#737373]">
              <tr>
                <th className="px-3 py-2.5">RMA</th>
                <th className="px-3 py-2.5">Order</th>
                <th className="px-3 py-2.5">Customer</th>
                <th className="px-3 py-2.5">Resolution</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Inspection</th>
                <th className="px-3 py-2.5 text-right">Net Refund</th>
                <th className="px-3 py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f2f2ef]">
              {isLoading ? (
                <tr><td colSpan={8} className="py-8 text-center text-[#737373]">Loading returns…</td></tr>
              ) : !data?.items?.length ? (
                <tr><td colSpan={8} className="py-8 text-center text-[#737373]">No return requests yet.</td></tr>
              ) : (
                data.items.map((r) => (
                  <tr key={r.id} className="hover:bg-[#fafaf8]">
                    <td className="px-3 py-2.5 font-medium text-[#171717]">{r.rmaNumber}</td>
                    <td className="px-3 py-2.5 text-[#555]">{r.orderNumber}</td>
                    <td className="px-3 py-2.5">{r.customerName}</td>
                    <td className="px-3 py-2.5">{r.resolutionType}</td>
                    <td className="px-3 py-2.5">
                      <span className="rounded-full bg-[#f5f4f1] px-2.5 py-0.5 text-[11px] font-medium text-[#171717]">{r.status}</span>
                    </td>
                    <td className="px-3 py-2.5 text-[#737373]">{r.inspectionStatus}</td>
                    <td className="px-3 py-2.5 text-right font-medium">PKR {r.netRefundAmount.toLocaleString()}</td>
                    <td className="px-3 py-2.5 text-right">
                      <div className="inline-flex gap-1.5">
                        {r.status === 'SUBMITTED' && (
                          <button
                            onClick={() => action.mutate({ id: r.id, kind: 'approve' })}
                            className="rounded-lg bg-[#171717] px-2.5 py-1 text-[11px] font-medium text-white"
                          >
                            Approve
                          </button>
                        )}
                        {r.status === 'APPROVED' && (
                          <button
                            onClick={() => action.mutate({ id: r.id, kind: 'receive' })}
                            className="rounded-lg border border-[#d4d4d4] px-2.5 py-1 text-[11px] font-medium text-[#171717]"
                          >
                            Receive (Q)
                          </button>
                        )}
                        <a
                          href={`/api/v1/admin/returns/${r.id}/credit-note.pdf`}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border border-[#e5e5e3] px-2.5 py-1 text-[11px] font-medium text-[#555] hover:text-[#171717]"
                        >
                          Credit Note PDF
                        </a>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
