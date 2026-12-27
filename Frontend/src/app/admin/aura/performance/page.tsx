'use client';

import { useQuery } from '@tanstack/react-query';
import { auraApi } from '@/features/aura/api/aura.api';
import { AuraSubNav } from '@/features/aura/components/AuraSubNav';

function formatKvEntries(obj: Record<string, unknown>): Array<[string, string]> {
  return Object.entries(obj).map(([k, v]) => [
    k.replace(/([A-Z])/g, ' $1').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase()),
    typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v ?? '—'),
  ]);
}

export default function AuraPerformancePage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['aura-resources'],
    queryFn: auraApi.getResources,
    refetchInterval: 10_000,
  });

  const record = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#17171a]">Hardware &amp; Resource Monitor</h1>
          <p className="text-[13px] text-[#64748b]">Real-time CPU, RAM, disk, GPU/VRAM, and concurrency telemetry from the host runtime.</p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          className="h-8 cursor-pointer rounded-full border border-black/10 bg-white px-3.5 text-[12px] font-medium"
        >
          Refresh
        </button>
      </div>
      <AuraSubNav />

      {isLoading ? (
        <div className="rounded-2xl border border-black/6 bg-white p-6 text-center text-[13px] text-[#64748b]">
          Loading runtime telemetry…
        </div>
      ) : isError || !record ? (
        <div className="rounded-2xl border border-[#fde68a] bg-[#fffbeb] p-6 text-center text-[13px] text-[#92400e]">
          AI service is currently unreachable. Resource metrics will appear automatically when it responds.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {formatKvEntries(record).map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-black/6 bg-white p-4 shadow-xs">
              <div className="text-[11px] font-medium uppercase tracking-wide text-[#64748b]">{label}</div>
              <div className="mt-1.5 break-words font-mono text-[13px] font-medium text-[#17171a]">{value}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
