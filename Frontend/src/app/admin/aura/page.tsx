'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { auraApi } from '@/features/aura/api/aura.api';
import { AuraOrb } from '@/features/aura/components/AuraOrb';
import { useAura } from '@/features/aura/components/AuraProvider';
import { AuraSubNav } from '@/features/aura/components/AuraSubNav';

export default function AuraOverviewPage() {
  const aura = useAura();
  const { data, isLoading } = useQuery({
    queryKey: ['aura-status'],
    queryFn: auraApi.getStatus,
    refetchInterval: 30_000,
  });

  const ai = (data?.ai ?? {}) as {
    llm?: { mode?: string; available?: boolean; active_model?: string | null };
    rag?: { total_chunks?: number; total_documents?: number; backend?: string };
    resources?: { ram_used_percent?: number; gpu_name?: string; vram_total_mb?: number };
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-[24px] font-semibold tracking-tight text-[#17171a]">
            AURA Control Center
          </h1>
          <p className="text-[13px] text-[#64748b]">
            Autonomous Unified Retail Assistant · M24 Operating Layer
          </p>
        </div>
        <button
          type="button"
          onClick={() => aura.setOpen(true)}
          className="h-10 cursor-pointer rounded-full bg-[#202024] px-5 text-[13px] font-medium text-white transition hover:bg-black"
        >
          Open Voice Overlay (Ctrl+Space)
        </button>
      </div>

      <AuraSubNav />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="flex flex-col items-center justify-center rounded-3xl border border-black/6 bg-white p-6 shadow-sm">
          <AuraOrb state={aura.state} size={160} onClick={() => aura.setOpen(true)} />
          <p className="mt-3 text-[12px] font-semibold uppercase tracking-[0.16em] text-[#64748b]">
            {aura.state}
          </p>
          <p className="mt-1 text-[13px] text-[#475569]">
            {data?.aiServiceConnected ? 'FastAPI AI Connected' : 'NestJS Deterministic Mode'}
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
          {[
            { label: 'System Status', value: isLoading ? '…' : data?.status ?? 'offline' },
            { label: 'Registered Tools', value: data?.toolsCount ?? 0 },
            { label: 'Pending Approvals', value: data?.pendingApprovals ?? 0 },
            { label: 'LLM Runtime Mode', value: ai.llm?.mode ?? 'deterministic_offline' },
            { label: 'Indexed Knowledge Chunks', value: ai.rag?.total_chunks ?? 0 },
            { label: 'Live Products / Units', value: `${data?.business?.metrics?.products ?? 0} / ${data?.business?.metrics?.availableUnits ?? 0}` },
            { label: 'Redis / MySQL', value: `${data?.redis ?? '—'} / ${data?.database ?? 'up'}` },
            { label: 'GPU', value: ai.resources?.gpu_name ?? 'CPU mode' },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-2xl border border-black/6 bg-white px-4 py-3.5 shadow-sm"
            >
              <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#64748b]">
                {card.label}
              </p>
              <p className="mt-1 truncate text-[15px] font-semibold text-[#17171a]">
                {String(card.value)}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Proactive Alerts */}
      <div className="rounded-3xl border border-black/6 bg-white p-5 shadow-sm">
        <h2 className="text-[15px] font-semibold text-[#17171a]">Proactive Operational Signals</h2>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          {(data?.business?.proactiveAlerts ?? []).map((a) => (
            <Link
              key={a.id}
              href={a.route}
              className="rounded-2xl border border-black/6 bg-[#f8fafc] p-4 transition hover:bg-[#f1f5f9]"
            >
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#64748b]">
                {a.module} · {a.severity}
              </p>
              <p className="mt-1 text-[14px] font-medium text-[#17171a]">{a.title}</p>
              <p className="mt-0.5 text-[12px] text-[#475569]">{a.detail}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
