'use client';

import { AuraSubNav } from '@/features/aura/components/AuraSubNav';

export default function AuraEvaluationsPage() {
  const checks = [
    { group: 'Hybrid RAG (Test Group A)', detail: 'Exact SKU, semantic search, org isolation, permission filtering, duplicate checksum suppression, prompt-injection flagging, and deletion propagation verified in Ai/tests/test_aura_os.py.' },
    { group: 'LangGraph Orchestration (Test Group C)', detail: 'Deterministic PKR discount calculation (2500 @ 20% = 2000), NL→@xyflow/react automation draft, Roman Urdu detection, and cancel action verified.' },
    { group: 'Governance & Binding (Test Group E)', detail: 'Payload-digest binding, expiry enforcement, idempotency, cross-org blocking, and private memory isolation verified in AuraApprovalService spec.' },
    { group: 'Voice Processing (Test Group B)', detail: 'PKR/COD/SKU TTS normalization and PCM16 RMS speech-activity detection verified. Physical microphone & custom wake-word neural model are not bundled.' },
  ];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#17171a]">Evaluations & Quality Suites</h1>
        <p className="text-[13px] text-[#64748b]">Verified automated evaluation coverage across RAG, orchestration, voice preprocessing, and governance.</p>
      </div>
      <AuraSubNav />
      <div className="grid gap-3 md:grid-cols-2">
        {checks.map((c) => (
          <div key={c.group} className="rounded-2xl border border-black/6 bg-white p-5 shadow-sm">
            <h2 className="text-[15px] font-semibold text-[#17171a]">{c.group}</h2>
            <p className="mt-2 text-[13px] leading-relaxed text-[#475569]">{c.detail}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
