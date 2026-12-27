'use client';

import { useQuery } from '@tanstack/react-query';
import { auraApi } from '@/features/aura/api/aura.api';
import { AuraSubNav } from '@/features/aura/components/AuraSubNav';

export default function AuraActivityPage() {
  const { data } = useQuery({ queryKey: ['aura-activity'], queryFn: auraApi.listActivity });
  const items = data?.items ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#17171a]">AI Execution Audit Trail</h1>
        <p className="text-[13px] text-[#64748b]">Traceable history of orchestrated intents, agent selection, risk levels, and decisions.</p>
      </div>
      <AuraSubNav />
      <div className="overflow-x-auto rounded-2xl border border-black/6 bg-white shadow-sm">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-black/6 bg-[#f8fafc] text-[11px] uppercase tracking-[0.12em] text-[#64748b]">
            <tr>
              <th className="px-4 py-3">Time</th>
              <th className="px-4 py-3">Agent</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Risk</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {items.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-6 text-center text-[#64748b]">No AURA executions recorded yet.</td></tr>
            ) : (
              items.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-3 whitespace-nowrap text-[12px] text-[#64748b]">{new Date(l.createdAt).toLocaleString()}</td>
                  <td className="px-4 py-3">{l.agent}</td>
                  <td className="px-4 py-3 font-mono text-[12px]">{l.action}</td>
                  <td className="px-4 py-3">{l.riskLevel}</td>
                  <td className="px-4 py-3">{l.status}</td>
                  <td className="px-4 py-3 text-[#475569]">{l.summary}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
