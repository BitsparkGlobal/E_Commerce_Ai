'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { auraApi } from '@/features/aura/api/aura.api';
import { AuraSubNav } from '@/features/aura/components/AuraSubNav';

export default function AuraApprovalsPage() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['aura-approvals'], queryFn: auraApi.listApprovals });
  const decide = useMutation({
    mutationFn: ({ id, decision, digest }: { id: string; decision: 'APPROVE' | 'REJECT' | 'CANCEL'; digest: string }) =>
      auraApi.decideApproval(id, decision, digest),
    onSuccess: () => {
      toast.success('Decision recorded.');
      void qc.invalidateQueries({ queryKey: ['aura-approvals'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const items = data?.items ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#17171a]">Approval Center</h1>
        <p className="text-[13px] text-[#64748b]">Payload-digest-bound, expiring, idempotent approvals for Level 3–6 actions.</p>
      </div>
      <AuraSubNav />
      {items.length === 0 ? (
        <div className="rounded-2xl border border-black/6 bg-white p-5 text-[13px] text-[#64748b]">
          No approval requests recorded in this session.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((a) => (
            <div key={a.id} className="rounded-2xl border border-black/6 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#64748b]">
                    {a.riskLevel} · {a.status} · {a.toolId}
                  </p>
                  <h2 className="mt-1 text-[15px] font-semibold text-[#17171a]">{a.title}</h2>
                  <p className="mt-0.5 text-[13px] text-[#475569]">{a.summary}</p>
                  <p className="mt-1 font-mono text-[10px] text-[#94a3b8]">Digest: {a.payloadDigest.slice(0, 24)}…</p>
                </div>
                {a.status === 'PENDING' ? (
                  <div className="flex gap-2">
                    <button type="button" onClick={() => decide.mutate({ id: a.id, decision: 'REJECT', digest: a.payloadDigest })} className="h-8 cursor-pointer rounded-full border border-black/15 px-3.5 text-[12px]">Reject</button>
                    <button type="button" onClick={() => decide.mutate({ id: a.id, decision: 'APPROVE', digest: a.payloadDigest })} className="h-8 cursor-pointer rounded-full bg-[#202024] px-3.5 text-[12px] text-white">Approve</button>
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
