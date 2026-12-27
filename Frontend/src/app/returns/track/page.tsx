'use client';

import { useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/services/api-client';

interface ReturnTracking {
  rmaNumber: string;
  orderNumber: string;
  status: string;
  inspectionStatus: string;
  refundStatus: string;
  resolutionType: string;
  netRefundAmount: number;
  items: Array<{ productTitle: string; variantTitle: string; requestedQty: number; reason: string }>;
  timeline: Array<{ field: string; newStatus: string; createdAt: string }>;
}

export default function TrackReturnPage() {
  const [token, setToken] = useState('');
  const [result, setResult] = useState<ReturnTracking | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!token.trim()) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const res = await apiClient.get(`/returns/track/${encodeURIComponent(token.trim())}`);
      setResult(res.data?.data ?? res.data);
    } catch {
      setError('No return record matched that tracking token. Please double-check your confirmation link.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#faf9f7] px-4 py-14">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/shop" className="text-[18px] font-bold tracking-[0.2em] text-[#171717]">
            FORME
          </Link>
          <Link href="/track-order" className="text-[13px] text-[#737373] hover:text-[#171717]">
            Track Order
          </Link>
        </div>

        <div className="rounded-3xl border border-[#ececea] bg-white p-6 shadow-sm">
          <h1 className="text-[22px] font-semibold text-[#171717]">Track Your Return</h1>
          <p className="mt-1 text-[13px] text-[#737373]">
            Enter the secure tracking token from your RMA confirmation message.
          </p>
          <form onSubmit={submit} className="mt-4 flex gap-2">
            <input
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste return tracking token…"
              className="flex-1 rounded-xl border border-[#e5e5e3] bg-[#fafaf8] px-3.5 py-2.5 text-[13px] outline-none focus:border-[#171717]"
            />
            <button
              type="submit"
              disabled={loading}
              className="rounded-xl bg-[#171717] px-5 py-2.5 text-[13px] font-medium text-white hover:bg-black disabled:opacity-50"
            >
              {loading ? 'Checking…' : 'Track'}
            </button>
          </form>
          {error && <p className="mt-3 text-[13px] text-[#dc2626]">{error}</p>}
        </div>

        {result && (
          <div className="rounded-3xl border border-[#ececea] bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[12px] text-[#737373]">RMA Reference</div>
                <div className="text-[18px] font-semibold text-[#171717]">{result.rmaNumber}</div>
              </div>
              <span className="rounded-full bg-[#171717] px-3 py-1 text-[11px] font-medium text-white">
                {result.status}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-[13px] border-y border-[#f0efec] py-3">
              <div><span className="text-[#737373]">Order:</span> {result.orderNumber}</div>
              <div><span className="text-[#737373]">Resolution:</span> {result.resolutionType}</div>
              <div><span className="text-[#737373]">Inspection:</span> {result.inspectionStatus}</div>
              <div><span className="text-[#737373]">Est. Refund:</span> PKR {result.netRefundAmount.toLocaleString()}</div>
            </div>
            <div>
              <h2 className="mb-2 text-[13px] font-semibold text-[#171717]">Timeline</h2>
              <div className="space-y-2">
                {result.timeline.map((t, i) => (
                  <div key={i} className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-[#171717]">{t.newStatus}</span>
                    <span className="text-[#737373]">{new Date(t.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
