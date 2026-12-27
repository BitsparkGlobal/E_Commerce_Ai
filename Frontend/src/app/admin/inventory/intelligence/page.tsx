'use client';

import { Bot, Send, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { inventoryEnterpriseApi } from '@/features/admin/inventory/api/inventory.api';
import { InventorySubNav } from '@/features/admin/inventory/components/InventorySubNav';

const SAMPLE_PROMPTS = [
  'What is our total inventory value right now?',
  'Show warehouse stock distribution',
  'Which products are low or need restocking?',
  'Check ledger reconciliation and anomalies',
];

export default function InventoryIntelligencePage() {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<Array<{ q: string; tool: string; answer: string }>>([]);

  const ask = async (q: string) => {
    const text = q.trim();
    if (!text) return;
    setLoading(true);
    try {
      const res = await inventoryEnterpriseApi.queryAi(text);
      setHistory((prev) => [{ q: text, tool: res.tool, answer: res.answer }, ...prev]);
      setQuestion('');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">AI Inventory Intelligence</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">
          Phase 4.14 · Authenticated natural-language tool queries backed by live MySQL balances & ledger
        </p>
      </div>

      <InventorySubNav />

      <section className="admin-card space-y-4 p-5">
        <div className="flex flex-wrap gap-2">
          {SAMPLE_PROMPTS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => void ask(p)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)] px-3.5 py-1.5 text-[12px] hover:bg-white"
            >
              <Sparkles className="h-3 w-3 text-[#2878ff]" /> {p}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void ask(question)}
            placeholder="Ask about stock levels, valuation, low stock, warehouses, or anomalies…"
            className="h-11 flex-1 rounded-full border border-[var(--admin-border)] px-4 text-[13px] outline-none focus:border-[#202024]"
          />
          <button
            type="button"
            disabled={loading}
            onClick={() => void ask(question)}
            className="inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-full bg-[#202024] px-5 text-[12.5px] font-medium text-white disabled:opacity-50"
          >
            <Send className="h-3.5 w-3.5" /> {loading ? 'Thinking…' : 'Ask'}
          </button>
        </div>

        <div className="space-y-3 pt-2">
          {history.map((item, idx) => (
            <div key={idx} className="rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)]/50 p-4">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[var(--admin-text-primary)]">{item.q}</span>
                <StatusBadge label={item.tool} tone="blue" />
              </div>
              <div className="flex items-start gap-2 text-[13px] text-[var(--admin-text-secondary)]">
                <Bot className="mt-0.5 h-4 w-4 shrink-0 text-[#202024]" />
                <span>{item.answer}</span>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
