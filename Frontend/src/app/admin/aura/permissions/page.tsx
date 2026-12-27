'use client';

import { useQuery } from '@tanstack/react-query';
import { auraApi } from '@/features/aura/api/aura.api';
import { AuraSubNav } from '@/features/aura/components/AuraSubNav';

const POLICY_GUIDANCE = [
  { level: 'LEVEL 0', name: 'General Knowledge', behavior: 'Execute directly' },
  { level: 'LEVEL 1', name: 'Authorized Business Reads', behavior: 'Execute automatically within org/role scope' },
  { level: 'LEVEL 2', name: 'Dashboard Navigation & Filtering', behavior: 'Typed UI command registry only' },
  { level: 'LEVEL 3', name: 'Draft Creation & Previews', behavior: 'Prepare draft & preview before saving' },
  { level: 'LEVEL 4', name: 'Record Mutations', behavior: 'Confirmation required by default' },
  { level: 'LEVEL 5', name: 'Financial / Inventory / Identity', behavior: 'Explicit authorized approval bound to payload digest' },
  { level: 'LEVEL 6', name: 'Critical Admin Operations', behavior: 'Restricted policy workflow' },
];

export default function AuraPermissionsPage() {
  const { data: toolsData, isLoading, isError } = useQuery({
    queryKey: ['aura-tools'],
    queryFn: auraApi.listTools,
  });

  const tools = toolsData?.items ?? [];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[22px] font-semibold text-[#17171a]">Effective Permissions &amp; Policy</h1>
        <p className="text-[13px] text-[#64748b]">
          Live registered AURA tools and enforcement policy. AURA inherits authenticated JWT/session authority and never bypasses NestJS RBAC.
        </p>
      </div>
      <AuraSubNav />

      <section className="overflow-x-auto rounded-2xl border border-black/6 bg-white shadow-sm">
        <div className="border-b border-black/6 px-4 py-3">
          <h2 className="text-[14px] font-semibold text-[#17171a]">
            Live Registered Tools ({isLoading ? 'Loading…' : isError ? 'Unavailable' : tools.length})
          </h2>
          <p className="text-[12px] text-[#64748b]">Loaded dynamically from the authenticated NestJS AURA tool registry.</p>
        </div>
        {isLoading ? (
          <div className="p-6 text-center text-[13px] text-[#64748b]">Loading effective tool registry…</div>
        ) : isError ? (
          <div className="p-6 text-center text-[13px] text-[#b91c1c]">Could not load live AURA tool permissions.</div>
        ) : (
          <table className="w-full text-left text-[12.5px]">
            <thead className="border-b border-black/6 bg-[#f8fafc] text-[11px] uppercase tracking-[0.1em] text-[#64748b]">
              <tr>
                <th className="px-4 py-2.5">Tool</th>
                <th className="px-4 py-2.5">Module</th>
                <th className="px-4 py-2.5">Risk</th>
                <th className="px-4 py-2.5">Approval</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {tools.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-2.5 font-mono text-[12px] font-medium text-[#17171a]">{t.name}</td>
                  <td className="px-4 py-2.5 text-[#475569]">{t.module}</td>
                  <td className="px-4 py-2.5 text-[#475569]">{t.riskLevel}</td>
                  <td className="px-4 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${t.requiresApproval ? 'bg-[#fef3c7] text-[#b45309]' : 'bg-[#ecfdf5] text-[#15803d]'}`}>
                      {t.requiresApproval ? 'Required' : 'Auto (Read)'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className="overflow-x-auto rounded-2xl border border-black/6 bg-white shadow-sm">
        <div className="border-b border-black/6 px-4 py-3">
          <h2 className="text-[14px] font-semibold text-[#17171a]">Reference Governance Levels (Static Guidance)</h2>
        </div>
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-black/6 bg-[#f8fafc] text-[11px] uppercase tracking-[0.12em] text-[#64748b]">
            <tr>
              <th className="px-4 py-3">Level</th>
              <th className="px-4 py-3">Action Class</th>
              <th className="px-4 py-3">Enforcement Behavior</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {POLICY_GUIDANCE.map((l) => (
              <tr key={l.level}>
                <td className="px-4 py-3 font-mono text-[12px] font-semibold text-[#17171a]">{l.level}</td>
                <td className="px-4 py-3 font-medium">{l.name}</td>
                <td className="px-4 py-3 text-[#475569]">{l.behavior}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
