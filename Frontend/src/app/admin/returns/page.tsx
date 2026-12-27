'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { ReturnsSubNav } from '@/features/admin/returns/components/ReturnsSubNav';
import {
  RotateCcw,
  RefreshCw,
  Wallet,
  ShieldCheck,
  Sparkles,
  PackageCheck,
} from 'lucide-react';

interface ReturnsDashboard {
  kpis: {
    totalReturns: number;
    pendingApproval: number;
    awaitingPickup: number;
    inTransit: number;
    received: number;
    pendingInspection: number;
    disputed: number;
    totalExchanges: number;
    completedExchanges: number;
    totalRefunds: number;
    pendingRefundAmount: number;
    processedRefundAmount: number;
    storeCreditLiability: number;
    restoredCostValue: number;
    returnShippingExpenses: number;
    damagedUnits: number;
    deliveredUnits: number;
    returnedUnits: number;
    returnRatePct: number;
  };
  charts: {
    byReason: Array<{ reason: string; count: number }>;
    byStatus: Array<{ status: string; count: number }>;
    sizeTransitionMatrix: Array<{ transition: string; count: number }>;
  };
}

export default function ReturnsDashboardPage() {
  const [question, setQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const { data, isLoading } = useQuery<ReturnsDashboard>({
    queryKey: ['admin-returns-dashboard'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/returns/dashboard');
      return res.data?.data ?? res.data;
    },
  });

  async function askAi(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    setAsking(true);
    try {
      const res = await apiClient.post('/admin/returns/intelligence/query', { question });
      setAiAnswer((res.data?.data ?? res.data)?.answer ?? 'No answer available.');
    } catch {
      setAiAnswer('Unable to reach the Returns AI assistant right now. Please try again.');
    } finally {
      setAsking(false);
    }
  }

  const k = data?.kpis;
  const cards = [
    { label: 'Total Returns', value: k?.totalReturns ?? 0, icon: RotateCcw },
    { label: 'Pending Approval', value: k?.pendingApproval ?? 0, icon: ShieldCheck },
    { label: 'Pending Inspection', value: k?.pendingInspection ?? 0, icon: PackageCheck },
    { label: 'Total Exchanges', value: k?.totalExchanges ?? 0, icon: RefreshCw },
    { label: 'Pending Refunds', value: `PKR ${(k?.pendingRefundAmount ?? 0).toLocaleString()}`, icon: Wallet },
    { label: 'Store Credit Liability', value: `PKR ${(k?.storeCreditLiability ?? 0).toLocaleString()}`, icon: Wallet },
    { label: 'Recovered Cost (FIFO)', value: `PKR ${(k?.restoredCostValue ?? 0).toLocaleString()}`, icon: PackageCheck },
    { label: 'Return Rate', value: `${k?.returnRatePct ?? 0}%`, icon: RotateCcw },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-[#171717]">
          Returns, Exchanges & Refunds
        </h1>
        <p className="text-[13px] text-[#737373]">
          M09 Reverse Logistics, Quality Inspection, FIFO Recovery & Store Credit Ledger
        </p>
      </div>

      <ReturnsSubNav />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div
              key={c.label}
              className="rounded-2xl border border-[#ececea] bg-white p-4 shadow-[0_1px_2px_rgba(16,16,16,0.03)]"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-medium text-[#737373]">{c.label}</span>
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#f5f4f1] text-[#171717]">
                  <Icon className="h-3.5 w-3.5" />
                </div>
              </div>
              <div className="text-[20px] font-semibold text-[#171717]">
                {isLoading ? '—' : c.value}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#ececea] bg-white p-5">
          <h2 className="mb-3 text-[14px] font-semibold text-[#171717]">
            Size Exchange Transition Matrix
          </h2>
          {data?.charts.sizeTransitionMatrix.length ? (
            <div className="space-y-2">
              {data.charts.sizeTransitionMatrix.map((row) => (
                <div key={row.transition} className="flex items-center justify-between rounded-xl bg-[#f9f9f7] px-3 py-2 text-[13px]">
                  <span className="font-medium text-[#171717]">{row.transition}</span>
                  <span className="text-[#737373]">{row.count} exchange(s)</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-[#737373]">
              No size exchange transitions recorded yet. Live transitions appear here automatically once exchanges are submitted.
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-[#ececea] bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#171717]" />
            <h2 className="text-[14px] font-semibold text-[#171717]">Returns AI Assistant</h2>
          </div>
          <form onSubmit={askAi} className="flex gap-2">
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about pending refunds, size exchanges, or recovery…"
              className="flex-1 rounded-xl border border-[#e5e5e3] bg-[#fafaf8] px-3 py-2 text-[13px] outline-none focus:border-[#171717]"
            />
            <button
              type="submit"
              disabled={asking}
              className="rounded-xl bg-[#171717] px-4 py-2 text-[13px] font-medium text-white hover:bg-black disabled:opacity-50"
            >
              {asking ? '…' : 'Ask'}
            </button>
          </form>
          {aiAnswer && (
            <div className="mt-3 rounded-xl bg-[#f5f4f1] p-3 text-[13px] text-[#171717]">
              {aiAnswer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
