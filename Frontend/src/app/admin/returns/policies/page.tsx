'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { ReturnsSubNav } from '@/features/admin/returns/components/ReturnsSubNav';
import { toast } from 'sonner';

interface PolicyRow {
  id: string;
  name: string;
  version: number;
  returnWindowDays: number;
  exchangeWindowDays: number;
  returnShippingFee: number;
  exchangeShippingFee: number;
  freeFirstExchange: boolean;
  isDefault: boolean;
}

export default function ReturnPoliciesPage() {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [days, setDays] = useState('14');
  const [retFee, setRetFee] = useState('150');
  const [excFee, setExcFee] = useState('250');

  const { data, isLoading } = useQuery<PolicyRow[]>({
    queryKey: ['admin-returns-policies'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/returns/policies');
      return res.data?.data ?? res.data;
    },
  });

  const create = useMutation({
    mutationFn: async () => {
      await apiClient.post('/admin/returns/policies', {
        name,
        returnWindowDays: Number(days),
        exchangeWindowDays: Number(days),
        returnShippingFee: Number(retFee),
        exchangeShippingFee: Number(excFee),
        isDefault: true,
      });
    },
    onSuccess: () => {
      toast.success('Policy saved');
      setName('');
      qc.invalidateQueries({ queryKey: ['admin-returns-policies'] });
    },
    onError: () => toast.error('Could not save policy'),
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#171717]">Return Policies</h1>
        <p className="text-[13px] text-[#737373]">Versioned return & exchange windows, fees & eligibility rules</p>
      </div>
      <ReturnsSubNav />

      <div className="rounded-2xl border border-[#ececea] bg-white p-4">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-5">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Policy name" className="sm:col-span-2 rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
          <input value={days} onChange={(e) => setDays(e.target.value)} type="number" placeholder="Window days" className="rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
          <input value={retFee} onChange={(e) => setRetFee(e.target.value)} type="number" placeholder="Return fee" className="rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
          <button
            onClick={() => create.mutate()}
            disabled={!name || create.isPending}
            className="rounded-xl bg-[#171717] px-4 py-2 text-[13px] font-medium text-white disabled:opacity-50"
          >
            Add Policy
          </button>
        </div>
        <div className="mt-2 flex items-center gap-2 text-[12px] text-[#737373]">
          <span>Exchange shipping fee (PKR):</span>
          <input value={excFee} onChange={(e) => setExcFee(e.target.value)} type="number" className="w-24 rounded-lg border border-[#e5e5e3] px-2 py-1 text-[12px]" />
        </div>
      </div>

      <div className="rounded-2xl border border-[#ececea] bg-white p-4 overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#ececea] text-[12px] text-[#737373]">
            <tr>
              <th className="px-3 py-2.5">Policy Name</th>
              <th className="px-3 py-2.5">Version</th>
              <th className="px-3 py-2.5">Window</th>
              <th className="px-3 py-2.5 text-right">Return Fee</th>
              <th className="px-3 py-2.5 text-right">Exchange Fee</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f2f2ef]">
            {isLoading ? (
              <tr><td colSpan={5} className="py-8 text-center text-[#737373]">Loading policies…</td></tr>
            ) : !data?.length ? (
              <tr><td colSpan={5} className="py-8 text-center text-[#737373]">Using built-in default 14-day policy. Add a custom policy above.</td></tr>
            ) : (
              data.map((p) => (
                <tr key={p.id}>
                  <td className="px-3 py-2.5 font-medium">{p.name}</td>
                  <td className="px-3 py-2.5">v{p.version}</td>
                  <td className="px-3 py-2.5">{p.returnWindowDays} days</td>
                  <td className="px-3 py-2.5 text-right">PKR {Number(p.returnShippingFee).toLocaleString()}</td>
                  <td className="px-3 py-2.5 text-right">PKR {Number(p.exchangeShippingFee).toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
