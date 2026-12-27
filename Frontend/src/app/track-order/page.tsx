'use client';

import { Search } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';

export default function TrackOrderPublicPage() {
  const [token, setToken] = useState('');
  const [result, setResult] = useState<{
    orderNumber: string;
    orderStatus: string;
    shipmentStatus: string;
    paymentStatus: string;
    city: string | null;
    grandTotal: number;
    trackingNumber: string | null;
    courierName: string | null;
    items: Array<{ productTitle: string; variantTitle: string; quantity: number; lineTotal: string | number }>;
  } | null>(null);
  const [loading, setLoading] = useState(false);

  const track = async () => {
    const t = token.trim();
    if (!t) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/orders/track/${encodeURIComponent(t)}`);
      if (!res.ok) throw new Error('Not found');
      const json = (await res.json()) as { data?: typeof result };
      setResult((json.data ?? json) as typeof result);
    } catch {
      setResult(null);
      toast.error('Invalid or unknown tracking token.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6 px-4 py-14">
      <div className="text-center">
        <div className="text-[12px] font-bold tracking-[0.25em] text-[#202024]">FORME</div>
        <h1 className="mt-2 text-[30px] font-medium tracking-[-0.025em]">Track Your Order</h1>
        <p className="mt-1 text-[13px] text-[#717171]">Enter your secure order tracking token to view live shipment progress.</p>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-[#717171]" />
          <input
            value={token}
            onChange={(e) => setToken(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void track()}
            placeholder="Paste secure tracking token…"
            className="h-11 w-full rounded-full border border-[#d4d4d4] bg-white pr-4 pl-11 font-mono text-[13px] outline-none focus:border-[#101010]"
          />
        </div>
        <button type="button" disabled={loading} onClick={() => void track()} className="h-11 cursor-pointer rounded-full bg-[#101010] px-6 text-[13px] font-medium text-white disabled:opacity-50">
          {loading ? 'Checking…' : 'Track'}
        </button>
      </div>

      {result && (
        <div className="space-y-4 rounded-2xl border border-[#e5e7eb] bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[18px] font-semibold">{result.orderNumber}</span>
            <span className="rounded-full bg-[#10b83f]/10 px-3 py-1 text-[12px] font-medium text-[#0c8f30]">
              {result.shipmentStatus.replace(/_/g, ' ')}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-3 text-[13px] text-[#555]">
            <div>Status: <b>{result.orderStatus}</b></div>
            <div>Payment: <b>{result.paymentStatus}</b></div>
            <div>City: <b>{result.city ?? '—'}</b></div>
            <div>Total: <b>PKR {result.grandTotal.toLocaleString()}</b></div>
            {result.courierName && <div>Courier: <b>{result.courierName}</b></div>}
            {result.trackingNumber && <div>Tracking #: <b className="font-mono">{result.trackingNumber}</b></div>}
          </div>
          <div className="divide-y divide-[#eee] border-t border-[#eee] pt-3 text-[13px]">
            {result.items.map((i, idx) => (
              <div key={idx} className="flex justify-between py-2">
                <span>{i.productTitle} ({i.variantTitle}) × {i.quantity}</span>
                <b>PKR {Number(i.lineTotal).toLocaleString()}</b>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
