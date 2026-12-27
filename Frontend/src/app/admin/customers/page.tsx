'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { CustomersSubNav } from '@/features/admin/customers/components/CustomersSubNav';
import { Users, Crown, AlertTriangle, Wallet, Repeat, Sparkles, TrendingUp } from 'lucide-react';

interface CrmDashboard {
  kpis: {
    totalCustomers: number;
    registeredCustomers: number;
    guestCustomers: number;
    activeCustomers: number;
    repeatCustomers: number;
    repeatPurchaseRatePct: number;
    vipCustomers: number;
    atRiskCustomers: number;
    historicalNetValue: number;
    avgCustomerValue: number;
    totalRefunds: number;
    totalStoreCredit: number;
    cacStatus: string;
    predictedClvStatus: string;
  };
  charts: {
    byRfmSegment: Array<{ segment: string; count: number }>;
    byCity: Array<{ city: string; count: number }>;
    byType: Array<{ type: string; count: number }>;
  };
}

export default function CustomersDashboardPage() {
  const [question, setQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  const { data, isLoading } = useQuery<CrmDashboard>({
    queryKey: ['admin-customers-dashboard'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/customers/dashboard');
      return res.data?.data ?? res.data;
    },
  });

  async function askAi(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    setAsking(true);
    try {
      const res = await apiClient.post('/admin/customers/intelligence/query', { question });
      setAiAnswer((res.data?.data ?? res.data)?.answer ?? 'No answer available.');
    } catch {
      setAiAnswer('Unable to reach Customer AI intelligence right now.');
    } finally {
      setAsking(false);
    }
  }

  const k = data?.kpis;
  const cards = [
    { label: 'Total Customers', value: k?.totalCustomers ?? 0, icon: Users },
    { label: 'VIP / Loyal (RFM)', value: k?.vipCustomers ?? 0, icon: Crown },
    { label: 'At Risk / Cannot Lose', value: k?.atRiskCustomers ?? 0, icon: AlertTriangle },
    { label: 'Repeat Purchase Rate', value: `${k?.repeatPurchaseRatePct ?? 0}%`, icon: Repeat },
    { label: 'Net Purchase Value', value: `PKR ${(k?.historicalNetValue ?? 0).toLocaleString()}`, icon: TrendingUp },
    { label: 'Avg Customer Value', value: `PKR ${(k?.avgCustomerValue ?? 0).toLocaleString()}`, icon: TrendingUp },
    { label: 'Store Credit Liability', value: `PKR ${(k?.totalStoreCredit ?? 0).toLocaleString()}`, icon: Wallet },
    { label: 'Customer Refunds', value: `PKR ${(k?.totalRefunds ?? 0).toLocaleString()}`, icon: Wallet },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[22px] font-semibold tracking-tight text-[#171717]">
          Customer Relationship Management
        </h1>
        <p className="text-[13px] text-[#737373]">
          M10 Customer 360°, RFM Segmentation, Fashion Preferences & Retention Intelligence
        </p>
      </div>

      <CustomersSubNav />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="rounded-2xl border border-[#ececea] bg-white p-4 shadow-[0_1px_2px_rgba(16,16,16,0.03)]">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] font-medium text-[#737373]">{c.label}</span>
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#f5f4f1] text-[#171717]">
                  <Icon className="h-3.5 w-3.5" />
                </div>
              </div>
              <div className="text-[20px] font-semibold text-[#171717]">{isLoading ? '—' : c.value}</div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-[#ececea] bg-white p-5">
          <h2 className="mb-3 text-[14px] font-semibold text-[#171717]">RFM Segment Distribution</h2>
          {data?.charts.byRfmSegment.length ? (
            <div className="space-y-2">
              {data.charts.byRfmSegment.map((row) => (
                <div key={row.segment} className="flex items-center justify-between rounded-xl bg-[#f9f9f7] px-3 py-2 text-[13px]">
                  <span className="font-medium text-[#171717]">{row.segment}</span>
                  <span className="text-[#737373]">{row.count}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-[#737373]">No customer profiles yet. Add your first customer to begin live RFM scoring.</p>
          )}
        </div>

        <div className="rounded-2xl border border-[#ececea] bg-white p-5">
          <h2 className="mb-3 text-[14px] font-semibold text-[#171717]">Top Cities</h2>
          {data?.charts.byCity.length ? (
            <div className="space-y-2">
              {data.charts.byCity.map((row) => (
                <div key={row.city} className="flex items-center justify-between rounded-xl bg-[#f9f9f7] px-3 py-2 text-[13px]">
                  <span className="font-medium text-[#171717]">{row.city}</span>
                  <span className="text-[#737373]">{row.count}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[13px] text-[#737373]">Geographic distribution populates automatically as customers are added.</p>
          )}
        </div>

        <div className="rounded-2xl border border-[#ececea] bg-white p-5">
          <div className="mb-3 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#171717]" />
            <h2 className="text-[14px] font-semibold text-[#171717]">CRM AI Assistant</h2>
          </div>
          <form onSubmit={askAi} className="flex gap-2">
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about VIPs, store credit, or CLV…"
              className="flex-1 rounded-xl border border-[#e5e5e3] bg-[#fafaf8] px-3 py-2 text-[13px] outline-none focus:border-[#171717]"
            />
            <button type="submit" disabled={asking} className="rounded-xl bg-[#171717] px-4 py-2 text-[13px] font-medium text-white disabled:opacity-50">
              {asking ? '…' : 'Ask'}
            </button>
          </form>
          {aiAnswer && <div className="mt-3 rounded-xl bg-[#f5f4f1] p-3 text-[13px] text-[#171717]">{aiAnswer}</div>}
          <div className="mt-4 space-y-1 text-[11px] text-[#737373]">
            <div>• Predictive CLV: <strong>{k?.predictedClvStatus ?? 'INSUFFICIENT_DATA'}</strong></div>
            <div>• Acquisition Cost (CAC): <strong>{k?.cacStatus ?? 'UNAVAILABLE'}</strong></div>
          </div>
        </div>
      </div>
    </div>
  );
}
