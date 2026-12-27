'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { CustomersSubNav } from '@/features/admin/customers/components/CustomersSubNav';
import { toast } from 'sonner';

interface DuplicatePair {
  score: number;
  signals: string[];
  a: { id: string; customerCode: string; displayName: string; primaryEmail: string | null; primaryPhone: string | null };
  b: { id: string; customerCode: string; displayName: string; primaryEmail: string | null; primaryPhone: string | null };
}

export default function DuplicateCustomersPage() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery<DuplicatePair[]>({
    queryKey: ['admin-customers-duplicates'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/customers/duplicates');
      return res.data?.data ?? res.data;
    },
  });

  const merge = useMutation({
    mutationFn: (pair: DuplicatePair) =>
      apiClient.post('/admin/customers/merge', {
        survivingId: pair.a.id,
        mergedId: pair.b.id,
        reason: `Approved merge (${pair.signals.join(', ')})`,
      }),
    onSuccess: () => {
      toast.success('Duplicate profiles merged safely');
      qc.invalidateQueries({ queryKey: ['admin-customers-duplicates'] });
    },
    onError: () => toast.error('Merge failed'),
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#171717]">Duplicate Detection & Merge</h1>
        <p className="text-[13px] text-[#737373]">Jaro-Winkler & canonical contact scoring — always requires manual human approval</p>
      </div>
      <CustomersSubNav />
      <div className="rounded-2xl border border-[#ececea] bg-white p-4 space-y-3">
        {isLoading ? (
          <p className="py-6 text-center text-[13px] text-[#737373]">Scanning customer identities…</p>
        ) : !data?.length ? (
          <p className="py-6 text-center text-[13px] text-[#737373]">No duplicate candidates detected.</p>
        ) : (
          data.map((p, idx) => (
            <div key={idx} className="rounded-xl border border-[#ececea] p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 text-[13px]">
                <div className="font-semibold text-[#171717]">Match Score: {p.score}% <span className="text-[11px] font-normal text-[#737373]">({p.signals.join(' · ')})</span></div>
                <div className="text-[#555]">{p.a.customerCode} — {p.a.displayName} ({p.a.primaryPhone ?? p.a.primaryEmail ?? '—'})</div>
                <div className="text-[#555]">{p.b.customerCode} — {p.b.displayName} ({p.b.primaryPhone ?? p.b.primaryEmail ?? '—'})</div>
              </div>
              <button
                onClick={() => merge.mutate(p)}
                disabled={merge.isPending}
                className="rounded-xl bg-[#171717] px-4 py-2 text-[12px] font-medium text-white"
              >
                Keep {p.a.customerCode} & Merge
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
