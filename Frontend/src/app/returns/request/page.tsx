'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/services/api-client';
import { createAttemptId } from '@/shared/idempotency';
import { toast } from 'sonner';

interface LookupItem {
  orderItemId: string;
  productTitle: string;
  variantTitle: string;
  sku: string;
  thumbnailUrl: string | null;
  deliveredQty: number;
  returnableQty: number;
  unitPrice: number;
  eligible: boolean;
}

interface LookupResult {
  orderId: string;
  orderNumber: string;
  customerName: string;
  shipmentStatus: string;
  returnShippingFee: number;
  items: LookupItem[];
}

const REASONS = [
  'Size too small',
  'Size too large',
  'Wrong color',
  'Fabric quality issue',
  'Stitching defect',
  'Damaged product',
  'Wrong item received',
  'Missing piece',
  'Changed mind',
];

export default function ReturnRequestPortalPage() {
  const [orderNumber, setOrderNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [lookup, setLookup] = useState<LookupResult | null>(null);
  const [selected, setSelected] = useState<Record<string, { qty: number; reason: string }>>({});
  const [resolutionType, setResolutionType] = useState('REFUND');
  const [notes, setNotes] = useState('');
  const [confirmation, setConfirmation] = useState<{ rmaNumber: string; trackingToken: string; netRefundAmount: number } | null>(null);
  const [loading, setLoading] = useState(false);
  const attemptIdRef = useRef<string | null>(null);

  async function doLookup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setLookup(null);
    setConfirmation(null);
    try {
      const res = await apiClient.post('/returns/request/lookup', { orderNumber, customerPhone: phone });
      setLookup(res.data?.data ?? res.data);
    } catch {
      toast.error('Order not found or phone number does not match.');
    } finally {
      setLoading(false);
    }
  }

  function toggleItem(item: LookupItem) {
    setSelected((prev) => {
      if (prev[item.orderItemId]) {
        const next = { ...prev };
        delete next[item.orderItemId];
        return next;
      }
      return { ...prev, [item.orderItemId]: { qty: 1, reason: REASONS[0] } };
    });
  }

  async function submitReturn() {
    if (!lookup) return;
    const items = Object.entries(selected).map(([orderItemId, v]) => ({
      orderItemId,
      quantity: v.qty,
      reason: v.reason,
    }));
    if (items.length === 0) {
      toast.error('Select at least one item to return.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.post('/returns/request', {
        orderNumber: lookup.orderNumber,
        customerPhone: phone,
        resolutionType,
        customerNotes: notes,
        idempotencyKey: attemptIdRef.current ?? (attemptIdRef.current = createAttemptId('rma')),
        items,
      });
      const d = res.data?.data ?? res.data;
      attemptIdRef.current = null;
      setConfirmation({
        rmaNumber: d.rmaNumber,
        trackingToken: d.trackingToken,
        netRefundAmount: Number(d.netRefundAmount),
      });
      toast.success(`Return submitted: ${d.rmaNumber}`);
    } catch {
      toast.error('Could not submit return request.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#faf9f7] px-4 py-12">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/shop" className="text-[18px] font-bold tracking-[0.2em] text-[#171717]">FORME</Link>
          <div className="flex gap-4 text-[13px] text-[#737373]">
            <Link href="/returns/policy" className="hover:text-[#171717]">Policy</Link>
            <Link href="/returns/track" className="hover:text-[#171717]">Track Return</Link>
          </div>
        </div>

        <div className="rounded-3xl border border-[#ececea] bg-white p-6 shadow-sm">
          <h1 className="text-[22px] font-semibold text-[#171717]">Request a Return or Exchange</h1>
          <p className="mt-1 text-[13px] text-[#737373]">Verify your order with both your order reference and phone number.</p>
          <form onSubmit={doLookup} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input value={orderNumber} onChange={(e) => setOrderNumber(e.target.value)} placeholder="FRM-ORD-2026-..." className="rounded-xl border border-[#e5e5e3] px-3 py-2.5 text-[13px]" required />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03001234567" className="rounded-xl border border-[#e5e5e3] px-3 py-2.5 text-[13px]" required />
            <button type="submit" disabled={loading} className="rounded-xl bg-[#171717] px-4 py-2.5 text-[13px] font-medium text-white disabled:opacity-50">
              {loading ? 'Searching…' : 'Find Order'}
            </button>
          </form>
        </div>

        {confirmation && (
          <div className="rounded-3xl border border-[#15803d]/20 bg-white p-6 shadow-sm space-y-2">
            <div className="text-[12px] font-medium text-[#15803d]">Return Authorized</div>
            <div className="text-[20px] font-semibold text-[#171717]">{confirmation.rmaNumber}</div>
            <p className="text-[13px] text-[#737373]">Estimated net refund/credit: PKR {confirmation.netRefundAmount.toLocaleString()}</p>
            <p className="text-[12px] font-mono bg-[#f5f4f1] p-2.5 rounded-xl break-all">Tracking Token: {confirmation.trackingToken}</p>
            <Link href="/returns/track" className="inline-block mt-2 rounded-xl bg-[#171717] px-4 py-2 text-[13px] font-medium text-white">
              Track Return Status →
            </Link>
          </div>
        )}

        {lookup && !confirmation && (
          <div className="rounded-3xl border border-[#ececea] bg-white p-6 shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-[#f0efec] pb-3">
              <div>
                <div className="text-[15px] font-semibold">{lookup.orderNumber}</div>
                <div className="text-[12px] text-[#737373]">{lookup.customerName} · {lookup.shipmentStatus}</div>
              </div>
            </div>

            <div className="space-y-3">
              {lookup.items.map((item) => {
                const sel = selected[item.orderItemId];
                return (
                  <div key={item.orderItemId} className={`rounded-2xl border p-3.5 ${sel ? 'border-[#171717] bg-[#fafaf8]' : 'border-[#ececea]'}`}>
                    <div className="flex items-center justify-between gap-3">
                      <label className="flex items-center gap-3 cursor-pointer flex-1">
                        <input type="checkbox" disabled={!item.eligible} checked={Boolean(sel)} onChange={() => toggleItem(item)} />
                        <div>
                          <div className="text-[13px] font-medium text-[#171717]">{item.productTitle} ({item.variantTitle})</div>
                          <div className="text-[11px] text-[#737373]">PKR {item.unitPrice.toLocaleString()} · Eligible: {item.returnableQty} / {item.deliveredQty}</div>
                        </div>
                      </label>
                    </div>
                    {sel && (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <input
                          type="number"
                          min={1}
                          max={item.returnableQty}
                          value={sel.qty}
                          onChange={(e) => setSelected((p) => ({ ...p, [item.orderItemId]: { ...sel, qty: Math.min(item.returnableQty, Math.max(1, Number(e.target.value))) } }))}
                          className="rounded-lg border border-[#e5e5e3] bg-white px-2.5 py-1.5 text-[12px]"
                        />
                        <input
                          list={`reasons-${item.orderItemId}`}
                          value={sel.reason}
                          onChange={(e) => setSelected((p) => ({ ...p, [item.orderItemId]: { ...sel, reason: e.target.value } }))}
                          className="rounded-lg border border-[#e5e5e3] bg-white px-2.5 py-1.5 text-[12px]"
                        />
                        <datalist id={`reasons-${item.orderItemId}`}>
                          {REASONS.map((r) => <option key={r} value={r} />)}
                        </datalist>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button type="button" onClick={() => setResolutionType('REFUND')} className={`rounded-xl border py-2 text-[13px] font-medium ${resolutionType === 'REFUND' ? 'bg-[#171717] text-white border-[#171717]' : 'border-[#e5e5e3]'}`}>Refund</button>
              <button type="button" onClick={() => setResolutionType('SIZE_EXCHANGE')} className={`rounded-xl border py-2 text-[13px] font-medium ${resolutionType === 'SIZE_EXCHANGE' ? 'bg-[#171717] text-white border-[#171717]' : 'border-[#e5e5e3]'}`}>Size Exchange</button>
            </div>

            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional comments about fit, tags, or condition…" rows={2} className="w-full rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
            <button type="button" onClick={submitReturn} disabled={loading} className="w-full rounded-xl bg-[#171717] py-3 text-[13px] font-medium text-white hover:bg-black disabled:opacity-50">
              {loading ? 'Submitting…' : 'Submit Return Request'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
