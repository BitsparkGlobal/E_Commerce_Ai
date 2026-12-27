'use client';

import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Mic,
  MicOff,
  Shield,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { AuraOrb } from './AuraOrb';
import { useAura } from './AuraProvider';

const SUGGESTIONS = [
  'Show today business summary',
  'Show black T-shirts in medium with stock below 20',
  'Create a black oversized cotton T-shirt priced at 2500 with 20% discount',
  'Show pending COD orders from Karachi above 5000',
  'Whenever a customer completes their third order and spent more than Rs. 25,000 classify them as VIP',
];

export function AuraOverlay() {
  const {
    open,
    setOpen,
    state,
    privacyMode,
    setPrivacyMode,
    voiceEnabled,
    setVoiceEnabled,
    listening,
    speaking,
    transcript,
    lastResult,
    briefing,
    pendingApproval,
    submitCommand,
    startListening,
    stopListening,
    stopSpeaking,
    decidePendingApproval,
    refreshBriefing,
  } = useAura();
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (open) {
      void refreshBriefing();
    }
  }, [open, refreshBriefing]);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    const val = input.trim();
    if (!val || busy) return;
    setBusy(true);
    setInput('');
    try {
      await submitCommand(val);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex flex-col bg-white/88 backdrop-blur-2xl"
          role="dialog"
          aria-modal="true"
          aria-label="AURA Intelligence Overlay"
        >
          {/* Top Bar */}
          <div className="flex items-center justify-between border-b border-black/5 px-6 py-4">
            <div className="flex items-center gap-3">
              <span className="h-2.5 w-2.5 rounded-full bg-[#4f8df5]" />
              <span className="text-[13px] font-semibold tracking-[0.2em] text-[#17171a]">
                AURA
              </span>
              <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
                {state}
              </span>
              {lastResult?.llm_mode ? (
                <span className="hidden rounded-full border border-black/8 bg-white px-2.5 py-0.5 text-[11px] text-[#64748b] sm:inline">
                  {lastResult.llm_mode}
                </span>
              ) : null}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPrivacyMode(!privacyMode)}
                className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[12px] font-medium transition ${
                  privacyMode
                    ? 'bg-[#17171a] text-white'
                    : 'border border-black/10 bg-white text-[#475569] hover:bg-[#f8fafc]'
                }`}
              >
                <Shield className="h-3.5 w-3.5" />
                {privacyMode ? 'Privacy On' : 'Privacy'}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (speaking) stopSpeaking();
                  setVoiceEnabled(!voiceEnabled);
                }}
                aria-label="Toggle voice synthesis"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-black/10 bg-white text-[#475569] hover:bg-[#f8fafc]"
              >
                {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <Link
                href="/admin/aura"
                onClick={() => setOpen(false)}
                className="hidden h-9 items-center gap-1 rounded-full border border-black/10 bg-white px-3 text-[12px] font-medium text-[#17171a] hover:bg-[#f8fafc] sm:inline-flex"
              >
                Control Center
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AURA overlay"
                className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-[#f1f5f9] text-[#17171a] hover:bg-[#e2e8f0]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Center Intelligence Canvas (No chat bubbles) */}
          <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center gap-6 overflow-y-auto px-6 py-8">
            <AuraOrb
              state={state}
              size={196}
              audioLevel={listening ? 0.75 : speaking ? 0.6 : 0}
              onClick={() => (listening ? stopListening() : startListening())}
            />

            <div className="max-w-2xl text-center">
              <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#64748b]">
                {lastResult ? `${lastResult.selected_agent} agent · ${lastResult.intent}` : 'Autonomous Unified Retail Assistant'}
              </p>
              <p className="mt-2 text-[17px] font-medium leading-relaxed text-[#17171a]">
                {lastResult?.display_summary ||
                  'Speak or issue a command to analyze live business data, retrieve policies, navigate the dashboard, or prepare authorized actions.'}
              </p>
              {transcript ? (
                <p className="mt-2 text-[12px] text-[#64748b]">Last command: “{transcript}”</p>
              ) : null}
            </div>

            {/* Approval Preview Card (Level 3–6) */}
            {pendingApproval ? (
              <div className="w-full max-w-2xl rounded-2xl border border-[#d99126]/35 bg-[#fffaf0] p-5 shadow-sm">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#b46c0d]">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Approval Required · {pendingApproval.riskLevel}
                    </p>
                    <h3 className="mt-1 text-[15px] font-semibold text-[#17171a]">
                      {pendingApproval.title}
                    </h3>
                    <p className="mt-1 text-[13px] text-[#475569]">{pendingApproval.summary}</p>
                    <p className="mt-1.5 font-mono text-[10px] text-[#94a3b8]">
                      Digest: {pendingApproval.payloadDigest.slice(0, 20)}… · Expires {new Date(pendingApproval.expiresAt).toLocaleTimeString()}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void decidePendingApproval('REJECT')}
                      className="h-9 cursor-pointer rounded-full border border-black/15 bg-white px-4 text-[12px] font-medium text-[#17171a] hover:bg-[#f8fafc]"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => void decidePendingApproval('APPROVE')}
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#17171a] px-4 text-[12px] font-medium text-white hover:bg-black"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Approve
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {/* Live Authoritative Snapshot Cards */}
            {briefing ? (
              <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'Products', value: briefing.metrics.products ?? 0 },
                  { label: 'Available Units', value: briefing.metrics.availableUnits ?? 0 },
                  { label: 'Orders (Pending)', value: `${briefing.metrics.totalOrders ?? 0} (${briefing.metrics.pendingOrders ?? 0})` },
                  { label: 'Customers', value: briefing.metrics.customers ?? 0 },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="rounded-2xl border border-black/6 bg-white/90 px-4 py-3.5 shadow-[0_2px_10px_rgba(15,23,42,0.03)]"
                  >
                    <p className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#64748b]">
                      {k.label}
                    </p>
                    <p className="mt-1 text-[20px] font-semibold tracking-tight text-[#17171a]">
                      {k.value}
                    </p>
                  </div>
                ))}
              </div>
            ) : null}

            {/* Grounded RAG Citations */}
            {lastResult?.citations && lastResult.citations.length > 0 ? (
              <div className="w-full rounded-2xl border border-black/6 bg-white/90 p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#64748b]">
                  Grounded Sources ({lastResult.citations.length})
                </p>
                <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                  {lastResult.citations.map((c) => (
                    <div key={c.chunk_id} className="rounded-xl border border-black/5 bg-[#f8fafc] p-3">
                      <p className="text-[12px] font-semibold text-[#17171a]">
                        {c.title} · v{c.version} (p.{c.page})
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#475569] line-clamp-2">{c.excerpt}</p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            {/* Quick Voice/Command Prompts */}
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void submitCommand(s)}
                  className="cursor-pointer rounded-full border border-black/8 bg-white/90 px-3.5 py-1.5 text-[12px] text-[#334155] transition hover:border-[#4f8df5]/40 hover:bg-[#f0f7ff]"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          {/* Single Accessible Voice + Command Bar */}
          <div className="border-t border-black/5 bg-white/95 px-6 py-4">
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="mx-auto flex max-w-3xl items-center gap-2 rounded-full border border-black/10 bg-[#f8fafc] px-2.5 py-1.5 shadow-sm focus-within:border-[#4f8df5]/50 focus-within:bg-white"
            >
              <button
                type="button"
                onClick={() => (listening ? stopListening() : startListening())}
                aria-label={listening ? 'Stop listening' : 'Start voice command'}
                className={`flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full transition ${
                  listening
                    ? 'bg-[#4f8df5] text-white'
                    : 'bg-white text-[#17171a] shadow-sm hover:bg-[#eef4ff]'
                }`}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask AURA in English, Urdu, or Roman Urdu… (Ctrl+Space)"
                className="flex-1 bg-transparent px-2 text-[14px] text-[#17171a] placeholder:text-[#94a3b8] focus:outline-none"
              />
              <button
                type="submit"
                disabled={busy || !input.trim()}
                className="h-9 cursor-pointer rounded-full bg-[#17171a] px-5 text-[12px] font-medium text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-40"
              >
                {busy ? 'Thinking…' : 'Execute'}
              </button>
            </form>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
