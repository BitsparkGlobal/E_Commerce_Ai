'use client';

import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { apiClient } from '@/services/api-client';

interface VerifiedReceipt {
  orderNumber: string;
  orderStatus: string;
  paymentStatus: string;
  grandTotal: string | number;
  currency?: string;
}

function SuccessInner() {
  const sp = useSearchParams();
  const orderNumber = sp.get('order')?.trim() ?? '';
  const token = sp.get('token')?.trim() ?? '';

  const [status, setStatus] = useState<'loading' | 'verified' | 'invalid'>(
    token ? 'loading' : 'invalid',
  );
  const [receipt, setReceipt] = useState<VerifiedReceipt | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    apiClient
      .get(`/orders/track/${encodeURIComponent(token)}`)
      .then((res) => {
        if (cancelled) return;
        const data = (res.data?.data ?? res.data) as VerifiedReceipt | null;
        if (data?.orderNumber && (!orderNumber || data.orderNumber === orderNumber)) {
          setReceipt(data);
          setStatus('verified');
        } else {
          setStatus('invalid');
        }
      })
      .catch(() => {
        if (!cancelled) setStatus('invalid');
      });
    return () => {
      cancelled = true;
    };
  }, [orderNumber, token]);

  if (status === 'loading') {
    return (
      <div className="mx-auto flex min-h-[70dvh] max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
        <Loader2 className="mb-4 h-9 w-9 animate-spin text-[#717171]" />
        <h1 className="text-[22px] font-medium tracking-[-0.02em]">Verifying order receipt…</h1>
        <p className="mt-2 text-[13px] text-[#717171]">
          Confirming your order status directly with FORME.
        </p>
      </div>
    );
  }

  if (status === 'invalid' || !receipt) {
    return (
      <div className="mx-auto flex min-h-[70dvh] max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
        <AlertCircle className="mb-4 h-12 w-12 text-[#B45309]" />
        <h1 className="text-[26px] font-medium tracking-[-0.025em]">Order Could Not Be Verified</h1>
        <p className="mt-2 text-[13.5px] text-[#717171]">
          We could not verify a confirmed order receipt for this link. If you completed checkout,
          please check your order using your order number and tracking token.
        </p>
        <div className="mt-6 flex gap-3">
          <Link href="/track-order" className="inline-flex h-10 items-center rounded-full border border-[#101010] px-5 text-[13px] font-medium">
            Track Order
          </Link>
          <Link href="/shop" className="inline-flex h-10 items-center rounded-full bg-[#101010] px-5 text-[13px] font-medium text-white">
            Return to Shop
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[70dvh] max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <CheckCircle2 className="mb-4 h-12 w-12 text-[#15803D]" />
      <h1 className="text-[28px] font-medium tracking-[-0.025em]">Order Confirmed</h1>
      <p className="mt-2 text-[13.5px] text-[#717171]">
        Thank you for shopping with FORME. Your order receipt has been verified.
      </p>
      <div className="mt-6 w-full space-y-2 rounded-2xl border border-[#EAEAE7] bg-white p-5 text-[13px]">
        <div className="flex justify-between"><span className="text-[#717171]">Order Number</span><b className="font-mono">{receipt.orderNumber}</b></div>
        <div className="flex justify-between"><span className="text-[#717171]">Order Status</span><b>{receipt.orderStatus}</b></div>
        <div className="flex justify-between"><span className="text-[#717171]">Payment Status</span><b>{receipt.paymentStatus}</b></div>
        <div className="flex justify-between">
          <span className="text-[#717171]">Verified Total</span>
          <b>{receipt.currency ?? 'PKR'} {Number(receipt.grandTotal ?? 0).toLocaleString('en-US')}</b>
        </div>
      </div>
      <div className="mt-6 flex gap-3">
        <Link href="/track-order" className="inline-flex h-10 items-center rounded-full border border-[#101010] px-5 text-[13px] font-medium">
          Track Order
        </Link>
        <Link href="/shop" className="inline-flex h-10 items-center rounded-full bg-[#101010] px-5 text-[13px] font-medium text-white">
          Continue Shopping
        </Link>
      </div>
    </div>
  );
}

export default function CheckoutSuccessPage() {
  return (
    <Suspense fallback={<div className="p-16 text-center text-[13px]">Loading confirmation…</div>}>
      <SuccessInner />
    </Suspense>
  );
}
