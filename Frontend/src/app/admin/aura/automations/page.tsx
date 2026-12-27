'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useAura } from '@/features/aura/components/AuraProvider';
import { AuraSubNav } from '@/features/aura/components/AuraSubNav';

export default function AuraAutomationsPage() {
  const aura = useAura();
  const [prompt, setPrompt] = useState(
    'Whenever a customer completes their third order and spent more than Rs. 25,000 classify them as VIP',
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#17171a]">AI Automation Generator</h1>
          <p className="text-[13px] text-[#64748b]">Convert natural-language business rules into validated @xyflow/react workflow drafts.</p>
        </div>
        <Link href="/admin/customers/automations" className="rounded-full border border-black/10 bg-white px-4 py-2 text-[12px] font-medium text-[#17171a]">
          Open Visual Builder
        </Link>
      </div>
      <AuraSubNav />
      <div className="space-y-3 rounded-2xl border border-black/6 bg-white p-5 shadow-sm">
        <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} className="w-full rounded-xl border border-black/10 p-3 text-[13px]" />
        <button
          type="button"
          onClick={() => {
            aura.setOpen(true);
            void aura.submitCommand(prompt);
          }}
          className="h-9 cursor-pointer rounded-full bg-[#202024] px-5 text-[12px] font-medium text-white"
        >
          Generate Workflow Draft
        </button>
      </div>
    </div>
  );
}
