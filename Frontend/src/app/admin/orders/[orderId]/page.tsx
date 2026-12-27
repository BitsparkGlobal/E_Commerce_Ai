'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CheckCircle2, FileDown, Truck, XCircle } from 'lucide-react';
import Link from 'next/link';
import { Suspense, use, useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { orderKeys, ordersApi } from '@/features/admin/orders/api/orders.api';

function OrderDetailInner({ orderId }: { orderId: string }) {
  const qc = useQueryClient();
  const [payAmt, setPayAmt] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [showDispatchForm, setShowDispatchForm] = useState(false);
  const [courierName, setCourierName] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const { data: order, isLoading } = useQuery({
    queryKey: orderKeys.detail(orderId),
    queryFn: () => ordersApi.getOrder(orderId),
  });

  if (isLoading) return <div className="admin-card p-10 text-center text-[13px]">Loading order…</div>;
  if (!order) return <div className="admin-card p-10 text-center text-[13px]">Order not found.</div>;

  const refresh = async () => {
    await qc.invalidateQueries({ queryKey: orderKeys.all });
    await qc.invalidateQueries({ queryKey: ['admin', 'inventory'] });
  };

  const canDispatch =
    order.shipmentStatus !== 'DISPATCHED' &&
    order.shipmentStatus !== 'DELIVERED' &&
    order.orderStatus !== 'CANCELLED';

  const canCancel =
    order.orderStatus !== 'CANCELLED' &&
    order.shipmentStatus !== 'DISPATCHED' &&
    order.shipmentStatus !== 'DELIVERED';

  const handleDispatch = async () => {
    const cleanCourier = courierName.trim();
    const cleanWaybill = trackingNumber.trim();
    if (cleanCourier.length < 2) {
      toast.error('Enter the actual courier service name before dispatching.');
      return;
    }
    if (cleanWaybill.length < 4) {
      toast.error('Enter a valid booking/waybill tracking number (minimum 4 characters).');
      return;
    }
    if (busyAction) return;
    setBusyAction('dispatch');
    try {
      await ordersApi.dispatchOrder(order.id, {
        courierName: cleanCourier,
        trackingNumber: cleanWaybill,
      });
      toast.success('Order dispatched & stock deducted.');
      setShowDispatchForm(false);
      setCourierName('');
      setTrackingNumber('');
      await refresh();
    } catch {
      toast.error('Failed to dispatch order. Verify booking details and try again.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeliver = async () => {
    if (busyAction) return;
    setBusyAction('deliver');
    try {
      await ordersApi.deliverOrder(order.id);
      toast.success('Order marked delivered.');
      await refresh();
    } catch {
      toast.error('Failed to mark order as delivered.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCancel = async () => {
    if (busyAction) return;
    if (typeof window !== 'undefined' && !window.confirm(`Cancel order ${order.orderNumber} and release reserved stock? This action cannot be undone.`)) {
      return;
    }
    setBusyAction('cancel');
    try {
      await ordersApi.cancelOrder(order.id, 'Cancelled from order detail');
      toast.success('Order cancelled & reserved stock released.');
      await refresh();
    } catch {
      toast.error('Failed to cancel order.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRecordPayment = async () => {
    if (busyAction) return;
    const parsed = Number(payAmt);
    const maxAllowed = Number(order.outstandingBalance);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      toast.error('Enter a positive payment amount.');
      return;
    }
    if (maxAllowed > 0 && parsed > maxAllowed) {
      toast.error(`Payment cannot exceed outstanding balance (PKR ${maxAllowed.toLocaleString()}).`);
      return;
    }
    setBusyAction('payment');
    try {
      await ordersApi.recordPayment(order.id, { amount: parsed, method: order.paymentMethod });
      setPayAmt('');
      toast.success('Payment recorded.');
      await refresh();
    } catch {
      toast.error('Failed to record payment.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddNote = async () => {
    if (busyAction || !noteBody.trim()) return;
    setBusyAction('note');
    try {
      await ordersApi.addNote(order.id, noteBody.trim());
      setNoteBody('');
      await refresh();
    } catch {
      toast.error('Failed to add internal note.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-3">
          <Link href="/admin/orders/all" className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--admin-border)] bg-white">
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-[20px] font-semibold">{order.orderNumber}</h1>
              <StatusBadge label={order.orderStatus} tone={order.orderStatus === 'COMPLETED' ? 'green' : order.orderStatus === 'CANCELLED' ? 'red' : 'blue'} />
              <StatusBadge label={order.paymentStatus} tone={order.paymentStatus === 'PAID' ? 'green' : 'yellow'} />
              <StatusBadge label={order.shipmentStatus.replace(/_/g, ' ')} tone="neutral" />
            </div>
            <p className="text-[12px] text-[var(--admin-text-muted)]">
              {order.salesChannel} · Risk: {order.riskLevel} ({order.riskScore}/100) · Public Token: <span className="font-mono">{order.trackingToken.slice(0, 12)}…</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={`/api/v1/admin/orders/${order.id}/invoice.pdf`} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-3.5 text-[12px] font-medium">
            <FileDown className="h-3.5 w-3.5" /> Invoice PDF
          </a>
          {canDispatch && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => setShowDispatchForm((v) => !v)}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#2878ff] px-4 text-[12px] font-medium text-white disabled:opacity-50"
            >
              <Truck className="h-3.5 w-3.5" /> {showDispatchForm ? 'Close Dispatch' : 'Dispatch'}
            </button>
          )}
          {order.shipmentStatus === 'DISPATCHED' && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleDeliver()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#10b83f] px-4 text-[12px] font-medium text-white disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> {busyAction === 'deliver' ? 'Updating…' : 'Mark Delivered'}
            </button>
          )}
          {canCancel && (
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleCancel()}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-[#dc2626] px-4 text-[12px] font-medium text-white disabled:opacity-50"
            >
              <XCircle className="h-3.5 w-3.5" /> {busyAction === 'cancel' ? 'Cancelling…' : 'Cancel'}
            </button>
          )}
        </div>
      </div>

      {showDispatchForm && canDispatch && (
        <section className="admin-card space-y-3 border border-[#2878ff]/30 p-4">
          <div>
            <h2 className="text-[14px] font-medium">Confirm Courier Booking &amp; Dispatch</h2>
            <p className="text-[12px] text-[var(--admin-text-muted)]">
              Enter the real courier name and verified waybill / shipment tracking number before deducting stock.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <input
              value={courierName}
              onChange={(e) => setCourierName(e.target.value)}
              placeholder="Courier (e.g. TCS, Leopards, PostEx)"
              className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]"
            />
            <input
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              placeholder="Real waybill / tracking number"
              className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 font-mono text-[12.5px]"
            />
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => void handleDispatch()}
              className="h-9 cursor-pointer rounded-full bg-[#202024] px-5 text-[12.5px] font-medium text-white disabled:opacity-50"
            >
              {busyAction === 'dispatch' ? 'Dispatching…' : 'Confirm Dispatch'}
            </button>
          </div>
        </section>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <section className="admin-card p-5">
            <h2 className="mb-3 text-[15px] font-medium">Ordered Items ({order.items.length})</h2>
            <div className="divide-y divide-[var(--admin-divider)] text-[13px]">
              {order.items.map((i) => (
                <div key={i.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex items-center gap-3">
                    {i.thumbnailUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={i.thumbnailUrl} alt={i.productTitle} className="h-11 w-11 rounded-lg border border-[var(--admin-border)] object-cover" />
                    )}
                    <div>
                      <div className="font-medium">{i.productTitle} · {i.variantTitle}</div>
                      <div className="font-mono text-[11px] text-[var(--admin-text-muted)]">{i.sku} · Qty {i.quantity} (Disp: {i.dispatchedQty})</div>
                    </div>
                  </div>
                  <div className="admin-tabular font-medium">PKR {Number(i.lineTotal).toLocaleString()}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-1 border-t border-[var(--admin-divider)] pt-3 text-right text-[13px]">
              <div>Subtotal: PKR {order.grossSubtotal.toLocaleString()}</div>
              {order.itemDiscountTotal + order.couponDiscountTotal > 0 && <div className="text-[#0c8f30]">Discounts: -PKR {(order.itemDiscountTotal + order.couponDiscountTotal).toLocaleString()}</div>}
              <div>Shipping: PKR {order.shippingCharge.toLocaleString()}</div>
              <div className="text-[15px] font-semibold">Grand Total: PKR {order.grandTotal.toLocaleString()}</div>
              <div className="text-[12px] text-[var(--admin-text-muted)]">Paid: PKR {order.paidAmount.toLocaleString()} · Balance: PKR {order.outstandingBalance.toLocaleString()}</div>
            </div>
          </section>

          <section className="admin-card p-5">
            <h2 className="mb-3 text-[15px] font-medium">Timeline</h2>
            <div className="space-y-2 text-[12.5px]">
              {order.statusHistory.map((h) => (
                <div key={h.id} className="flex justify-between rounded-lg bg-[var(--admin-surface-secondary)] px-3 py-2">
                  <span><b>{h.field}:</b> {h.previousStatus ?? '—'} → {h.newStatus} {h.reason ? `· ${h.reason}` : ''}</span>
                  <span className="admin-tabular text-[11px] text-[var(--admin-text-muted)]">{new Date(h.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <section className="admin-card space-y-2 p-5 text-[12.5px]">
            <h2 className="text-[15px] font-medium">Customer &amp; Shipping</h2>
            <div className="font-medium">{order.customerName}</div>
            <div>{order.customerPhone}</div>
            {order.customerEmail && <div>{order.customerEmail}</div>}
            {order.addresses[0] && (
              <div className="pt-2 text-[var(--admin-text-secondary)]">
                {order.addresses[0].streetLine}, {order.addresses[0].city}
              </div>
            )}
          </section>

          <section className="admin-card space-y-3 p-5 text-[12.5px]">
            <h2 className="text-[15px] font-medium">Record Payment / COD</h2>
            <div className="flex gap-2">
              <input
                type="number"
                min={0.01}
                step="0.01"
                max={order.outstandingBalance > 0 ? order.outstandingBalance : undefined}
                value={payAmt}
                onChange={(e) => setPayAmt(e.target.value)}
                placeholder={`Max ${order.outstandingBalance}`}
                className="h-9 flex-1 rounded-[10px] border border-[var(--admin-border)] px-3"
              />
              <button
                type="button"
                disabled={busyAction !== null || order.outstandingBalance <= 0}
                onClick={() => void handleRecordPayment()}
                className="h-9 cursor-pointer rounded-full bg-[#202024] px-4 font-medium text-white disabled:opacity-50"
              >
                {busyAction === 'payment' ? 'Saving…' : 'Capture'}
              </button>
            </div>
          </section>

          <section className="admin-card space-y-2 p-5 text-[12.5px]">
            <h2 className="text-[15px] font-medium">Internal Notes</h2>
            <div className="flex gap-2">
              <input
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Add internal note…"
                className="h-9 flex-1 rounded-[10px] border border-[var(--admin-border)] px-3"
              />
              <button
                type="button"
                disabled={busyAction !== null || !noteBody.trim()}
                onClick={() => void handleAddNote()}
                className="h-9 cursor-pointer rounded-full border border-[var(--admin-border)] px-3 font-medium disabled:opacity-50"
              >
                Add
              </button>
            </div>
            {order.notes.map((n) => (
              <div key={n.id} className="rounded-lg bg-[var(--admin-surface-secondary)] p-2">{n.body}</div>
            ))}
          </section>
        </aside>
      </div>
    </div>
  );
}

export default function OrderDetailPage({ params }: { params: Promise<{ orderId: string }> }) {
  return (
    <Suspense fallback={<div className="admin-card p-10 text-center text-[13px]">Loading order…</div>}>
      <OrderDetailLoader params={params} />
    </Suspense>
  );
}

function OrderDetailLoader({ params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = use(params);
  return <OrderDetailInner orderId={orderId} />;
}
