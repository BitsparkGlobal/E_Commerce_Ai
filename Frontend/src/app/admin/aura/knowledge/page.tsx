'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { auraApi } from '@/features/aura/api/aura.api';
import { AuraSubNav } from '@/features/aura/components/AuraSubNav';
import type { AuraCitation } from '@/features/aura/types/aura.types';

export default function AuraKnowledgePage() {
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{
    evidence_status: string;
    latency_ms: number;
    backend: string;
    embedding_model: string;
    citations: AuraCitation[];
  } | null>(null);

  const runSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setBusy(true);
    try {
      const res = await auraApi.searchKnowledge(query.trim(), 5);
      setResult(res);
      if (!res) toast.error('FastAPI RAG service is offline.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#17171a]">Hybrid RAG Knowledge Search</h1>
        <p className="text-[13px] text-[#64748b]">Dense + BM25 + exact SKU retrieval fused with Reciprocal Rank Fusion (k=60).</p>
      </div>
      <AuraSubNav />
      <form onSubmit={(e) => void runSearch(e)} className="flex gap-2 rounded-2xl border border-black/6 bg-white p-3 shadow-sm">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search policies, size charts, or exact SKUs (e.g., FRM-TSH-001)…"
          className="flex-1 bg-transparent px-2 text-[14px] text-[#17171a] focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy}
          className="h-9 cursor-pointer rounded-full bg-[#202024] px-5 text-[12px] font-medium text-white disabled:opacity-50"
        >
          {busy ? 'Searching…' : 'Retrieve'}
        </button>
      </form>
      {result ? (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3 text-[12px] text-[#64748b]">
            <span>Status: <strong className="text-[#17171a]">{result.evidence_status}</strong></span>
            <span>Latency: <strong className="text-[#17171a]">{result.latency_ms} ms</strong></span>
            <span>Backend: <strong className="text-[#17171a]">{result.backend}</strong></span>
            <span>Model: <strong className="text-[#17171a]">{result.embedding_model}</strong></span>
          </div>
          {result.citations.length === 0 ? (
            <div className="rounded-2xl border border-black/6 bg-white p-5 text-[13px] text-[#64748b]">
              Insufficient evidence found in authorized documents.
            </div>
          ) : (
            result.citations.map((c) => (
              <div key={c.chunk_id} className="rounded-2xl border border-black/6 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[14px] font-semibold text-[#17171a]">
                    {c.title} · v{c.version} — {c.section} (p.{c.page})
                  </p>
                  <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 font-mono text-[10px] text-[#475569]">
                    RRF {c.rrf_score} · {c.channels.join('+')}
                  </span>
                </div>
                <p className="mt-2 text-[13px] text-[#475569]">{c.excerpt}</p>
              </div>
            ))
          )}
        </div>
      ) : null}
    </div>
  );
}
