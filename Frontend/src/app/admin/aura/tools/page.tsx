'use client';

import { useQuery } from '@tanstack/react-query';
import { auraApi } from '@/features/aura/api/aura.api';
import { AuraSubNav } from '@/features/aura/components/AuraSubNav';

export default function AuraToolsPage() {
  const { data } = useQuery({ queryKey: ['aura-tools'], queryFn: auraApi.listTools });
  const tools = data?.items ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#17171a]">Authorized Tool Registry</h1>
        <p className="text-[13px] text-[#64748b]">Typed enterprise tool allowlist mapped to NestJS business services. No arbitrary SQL or shell execution.</p>
      </div>
      <AuraSubNav />
      <div className="overflow-x-auto rounded-2xl border border-black/6 bg-white shadow-sm">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-black/6 bg-[#f8fafc] text-[11px] uppercase tracking-[0.12em] text-[#64748b]">
            <tr>
              <th className="px-4 py-3">Tool ID</th>
              <th className="px-4 py-3">Module</th>
              <th className="px-4 py-3">Mode</th>
              <th className="px-4 py-3">Risk</th>
              <th className="px-4 py-3">Approval</th>
              <th className="px-4 py-3">Description</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {tools.map((t) => (
              <tr key={t.id}>
                <td className="px-4 py-3 font-mono text-[12px] text-[#17171a]">{t.id}</td>
                <td className="px-4 py-3">{t.module}</td>
                <td className="px-4 py-3">{t.mode}</td>
                <td className="px-4 py-3">{t.riskLevel}</td>
                <td className="px-4 py-3">{t.requiresApproval ? 'Required' : 'Auto'}</td>
                <td className="px-4 py-3 text-[#475569]">{t.description}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
