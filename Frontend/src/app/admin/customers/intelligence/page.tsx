'use client';

import { useState } from 'react';
import { apiClient } from '@/services/api-client';
import { CustomersSubNav } from '@/features/admin/customers/components/CustomersSubNav';
import { Sparkles } from 'lucide-react';

interface ChatMsg {
  role: 'user' | 'ai';
  text: string;
  tool?: string;
}

const PROMPTS = [
  'Show VIP customers and RFM summary',
  'How much store credit liability remains?',
  'Summarize overall CRM retention and CLV',
];

export default function CustomerIntelligencePage() {
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [busy, setBusy] = useState(false);

  async function send(question: string) {
    if (!question.trim()) return;
    setMessages((m) => [...m, { role: 'user', text: question }]);
    setInput('');
    setBusy(true);
    try {
      const res = await apiClient.post('/admin/customers/intelligence/query', { question });
      const d = res.data?.data ?? res.data;
      setMessages((m) => [...m, { role: 'ai', text: d?.answer ?? 'No response.', tool: d?.tool }]);
    } catch {
      setMessages((m) => [...m, { role: 'ai', text: 'AI service unavailable — please try again.' }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#171717]">AI Customer Intelligence</h1>
        <p className="text-[13px] text-[#737373]">Permission-scoped CRM assistant backed by live MySQL & Python ML pipelines (no arbitrary SQL)</p>
      </div>
      <CustomersSubNav />

      <div className="rounded-2xl border border-[#ececea] bg-white p-5 space-y-4">
        <div className="flex flex-wrap gap-2">
          {PROMPTS.map((p) => (
            <button key={p} onClick={() => void send(p)} className="rounded-full border border-[#e5e5e3] bg-[#fafaf8] px-3 py-1 text-[12px] text-[#333] hover:border-[#171717]">
              {p}
            </button>
          ))}
        </div>

        <div className="min-h-[180px] space-y-3 rounded-xl bg-[#fafaf8] p-4">
          {messages.length === 0 ? (
            <div className="flex items-center gap-2 text-[13px] text-[#737373]">
              <Sparkles className="h-4 w-4" /> Ask a question about customer segments, RFM, store credit, or CLV status.
            </div>
          ) : (
            messages.map((m, i) => (
              <div key={i} className={`rounded-xl px-3.5 py-2.5 text-[13px] ${m.role === 'user' ? 'bg-[#171717] text-white ml-12' : 'bg-white border border-[#ececea] mr-12'}`}>
                {m.tool && <div className="mb-1 text-[10px] font-mono uppercase text-[#737373]">Tool: {m.tool}</div>}
                {m.text}
              </div>
            ))
          )}
        </div>

        <form
          onSubmit={(e) => { e.preventDefault(); void send(input); }}
          className="flex gap-2"
        >
          <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask CRM intelligence…" className="flex-1 rounded-xl border border-[#e5e5e3] px-3.5 py-2.5 text-[13px] outline-none focus:border-[#171717]" />
          <button type="submit" disabled={busy || !input.trim()} className="rounded-xl bg-[#171717] px-5 py-2.5 text-[13px] font-medium text-white disabled:opacity-50">
            {busy ? '…' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
}
