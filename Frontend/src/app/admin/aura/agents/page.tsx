'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { auraApi } from '@/features/aura/api/aura.api';
import { AuraSubNav } from '@/features/aura/components/AuraSubNav';

export default function AuraAgentsPage() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['aura-agents'], queryFn: auraApi.listAgents });
  const toggle = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) => auraApi.toggleAgent(id, enabled),
    onSuccess: () => {
      toast.success('Agent status updated.');
      void qc.invalidateQueries({ queryKey: ['aura-agents'] });
    },
  });
  const agents = data?.items ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#17171a]">Specialized AI Agents</h1>
        <p className="text-[13px] text-[#64748b]">Modular agent registry connected across M01–M10 and extensible to M11–M30.</p>
      </div>
      <AuraSubNav />
      {agents.length === 0 ? (
        <div className="rounded-2xl border border-black/6 bg-white p-6 text-[13px] text-[#64748b]">
          FastAPI AI service is offline or unreachable. Start `Ai/` to manage agent states.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {agents.map((a) => (
            <div key={a.id} className="rounded-2xl border border-black/6 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#64748b]">
                    {a.module} · Ceiling {a.risk_ceiling}
                  </p>
                  <h2 className="mt-0.5 text-[15px] font-semibold text-[#17171a]">{a.name}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => toggle.mutate({ id: a.id, enabled: !a.enabled })}
                  className={`h-8 cursor-pointer rounded-full px-3.5 text-[11px] font-medium transition ${
                    a.enabled ? 'bg-[#17171a] text-white' : 'bg-[#f1f5f9] text-[#64748b]'
                  }`}
                >
                  {a.enabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
              <p className="mt-2 text-[13px] text-[#475569]">{a.description}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {a.tools.map((t) => (
                  <span key={t} className="rounded-full bg-[#f8fafc] px-2.5 py-0.5 font-mono text-[10px] text-[#475569]">
                    {t}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
