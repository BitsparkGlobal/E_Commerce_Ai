'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { ReturnsSubNav } from '@/features/admin/returns/components/ReturnsSubNav';
import { toast } from 'sonner';

interface CreditAccount {
  id: string;
  customerName: string;
  customerPhone: string;
  balance: number;
  currency: string;
}

export default function StoreCreditPage() {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [amount, setAmount] = useState('');

  const { data, isLoading } = useQuery<CreditAccount[]>({
    queryKey: ['admin-returns-credits'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/returns/store-credit/list');
      return res.data?.data ?? res.data;
    },
  });

  const issue = useMutation({
    mutationFn: async () => {
      await apiClient.post('/admin/returns/store-credit', {
        customerName: name,
        customerPhone: phone,
        amount: Number(amount),
        reason: 'Issued from admin store credit console',
      });
    },
    onSuccess: () => {
      toast.success('Store credit issued');
      setName(''); setPhone(''); setAmount('');
      qc.invalidateQueries({ queryKey: ['admin-returns-credits'] });
    },
    onError: () => toast.error('Failed to issue store credit'),
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#171717]">Store Credit Ledger</h1>
        <p className="text-[13px] text-[#737373]">Append-only customer credit balances with concurrency-safe redemption</p>
      </div>
      <ReturnsSubNav />

      <div className="rounded-2xl border border-[#ececea] bg-white p-4">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Customer name" className="rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (+923...)" className="rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
          <input value={amount} onChange={(e) => setAmount(e.target.value)} type="number" placeholder="Amount (PKR)" className="rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
          <button
            onClick={() => issue.mutate()}
            disabled={!name || !phone || !amount || issue.isPending}
            className="rounded-xl bg-[#171717] px-4 py-2 text-[13px] font-medium text-white disabled:opacity-50"
          >
            Issue Credit
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-[#ececea] bg-white p-4 overflow-x-auto">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#ececea] text-[12px] text-[#737373]">
            <tr>
              <th className="px-3 py-2.5">Customer</th>
              <th className="px-3 py-2.5">Phone</th>
              <th className="px-3 py-2.5 text-right">Available Balance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f2f2ef]">
            {isLoading ? (
              <tr><td colSpan={3} className="py-8 text-center text-[#737373]">Loading balances…</td></tr>
            ) : !data?.length ? (
              <tr><td colSpan={3} className="py-8 text-center text-[#737373]">No store credit accounts yet.</td></tr>
            ) : (
              data.map((a) => (
                <tr key={a.id} className="hover:bg-[#fafaf8]">
                  <td className="px-3 py-2.5 font-medium">{a.customerName}</td>
                  <td className="px-3 py-2.5 text-[#737373]">{a.customerPhone}</td>
                  <td className="px-3 py-2.5 text-right font-semibold">PKR {Number(a.balance).toLocaleString()}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
