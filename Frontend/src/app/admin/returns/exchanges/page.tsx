'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { ReturnsSubNav } from '@/features/admin/returns/components/ReturnsSubNav';

interface ExchangeRow {
  id: string;
  exchangeNumber: string;
  exchangeType: string;
  status: string;
  originalSku: string;
  replacementSku: string;
  quantity: number;
  exchangeCredit: number;
  replacementAmount: number;
  priceDifference: number;
}

export default function ExchangesPage() {
  const { data, isLoading } = useQuery<ExchangeRow[]>({
    queryKey: ['admin-returns-exchanges'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/returns/exchanges/list');
      return res.data?.data ?? res.data;
    },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#171717]">Exchanges</h1>
        <p className="text-[13px] text-[#737373]">Size, color, product & defective replacement exchanges with live reservations</p>
      </div>
      <ReturnsSubNav />
      <div className="rounded-2xl border border-[#ececea] bg-white p-4 overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#ececea] text-[12px] text-[#737373]">
            <tr>
              <th className="px-3 py-2.5">Exchange #</th>
              <th className="px-3 py-2.5">Type</th>
              <th className="px-3 py-2.5">Original SKU</th>
              <th className="px-3 py-2.5">Replacement SKU</th>
              <th className="px-3 py-2.5">Status</th>
              <th className="px-3 py-2.5 text-right">Credit</th>
              <th className="px-3 py-2.5 text-right">Difference</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f2f2ef]">
            {isLoading ? (
              <tr><td colSpan={7} className="py-8 text-center text-[#737373]">Loading exchanges…</td></tr>
            ) : !data?.length ? (
              <tr><td colSpan={7} className="py-8 text-center text-[#737373]">No exchange requests yet.</td></tr>
            ) : (
              data.map((e) => (
                <tr key={e.id} className="hover:bg-[#fafaf8]">
                  <td className="px-3 py-2.5 font-medium">{e.exchangeNumber}</td>
                  <td className="px-3 py-2.5">{e.exchangeType}</td>
                  <td className="px-3 py-2.5 font-mono text-[12px]">{e.originalSku}</td>
                  <td className="px-3 py-2.5 font-mono text-[12px]">{e.replacementSku}</td>
                  <td className="px-3 py-2.5">
                    <span className="rounded-full bg-[#f5f4f1] px-2.5 py-0.5 text-[11px] font-medium">{e.status}</span>
                  </td>
                  <td className="px-3 py-2.5 text-right">PKR {Number(e.exchangeCredit).toLocaleString()}</td>
                  <td className="px-3 py-2.5 text-right font-medium">
                    {Number(e.priceDifference) > 0 ? `+PKR ${Number(e.priceDifference).toLocaleString()}` : `PKR ${Number(e.priceDifference).toLocaleString()}`}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
