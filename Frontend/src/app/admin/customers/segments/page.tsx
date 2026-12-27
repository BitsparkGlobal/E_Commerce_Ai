'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { CustomersSubNav } from '@/features/admin/customers/components/CustomersSubNav';
import { toast } from 'sonner';

interface SegmentRow {
  id: string;
  name: string;
  description: string | null;
  logic: string;
  memberCount: number;
}

export default function CustomerSegmentsPage() {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [city, setCity] = useState('Karachi');
  const [minSpend, setMinSpend] = useState('20000');

  const { data, isLoading } = useQuery<SegmentRow[]>({
    queryKey: ['admin-customers-segments'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/customers/segments');
      return res.data?.data ?? res.data;
    },
  });

  const create = useMutation({
    mutationFn: () =>
      apiClient.post('/admin/customers/segments', {
        name,
        logic: 'AND',
        rules: [
          ...(city ? [{ field: 'city', op: 'EQ', value: city }] : []),
          { field: 'netSpending', op: 'GTE', value: Number(minSpend) || 0 },
        ],
      }),
    onSuccess: () => {
      setName('');
      toast.success('Dynamic segment created');
      qc.invalidateQueries({ queryKey: ['admin-customers-segments'] });
    },
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#171717]">Dynamic Segments</h1>
        <p className="text-[13px] text-[#737373]">Safe typed rule-based customer groups (no arbitrary SQL)</p>
      </div>
      <CustomersSubNav />

      <div className="rounded-2xl border border-[#ececea] bg-white p-4 grid grid-cols-1 gap-2 sm:grid-cols-4">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Segment name" className="rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
        <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City (optional)" className="rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
        <input value={minSpend} onChange={(e) => setMinSpend(e.target.value)} type="number" placeholder="Min Spend PKR" className="rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
        <button onClick={() => create.mutate()} disabled={!name.trim()} className="rounded-xl bg-[#171717] px-4 py-2 text-[13px] font-medium text-white disabled:opacity-50">Create Segment</button>
      </div>

      <div className="rounded-2xl border border-[#ececea] bg-white p-4">
        {isLoading ? (
          <p className="py-6 text-center text-[13px] text-[#737373]">Loading segments…</p>
        ) : !data?.length ? (
          <p className="py-6 text-center text-[13px] text-[#737373]">No segments created yet.</p>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((s) => (
              <div key={s.id} className="rounded-xl border border-[#ececea] p-4">
                <div className="text-[14px] font-semibold text-[#171717]">{s.name}</div>
                <div className="mt-1 text-[12px] text-[#737373]">Logic: {s.logic}</div>
                <div className="mt-3 text-[20px] font-semibold text-[#171717]">{s.memberCount} <span className="text-[12px] font-normal text-[#737373]">member(s)</span></div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
