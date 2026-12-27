'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { CustomSelect } from '@/components/ui/custom-select';
import { catalogApi } from '@/features/admin/catalog/api/catalog.api';
import { createAttemptId } from '@/shared/idempotency';
import { orderKeys, ordersApi } from '@/features/admin/orders/api/orders.api';

interface LineDraft {
  variantId: string;
  sku: string;
  label: string;
  unitPrice: number;
  quantity: number;
  discountPct: number;
}

export default function CreateOrderPage() {
  const router = useRouter();
  const qc = useQueryClient();

  const [salesChannel, setSalesChannel] = useState('MANUAL_ADMIN');
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [shippingCity, setShippingCity] = useState('Karachi');
  const [shippingStreetLine, setShippingStreetLine] = useState('');
  const [shippingCharge, setShippingCharge] = useState('250');
  const [advancePayment, setAdvancePayment] = useState('0');
  const [orderDiscount, setOrderDiscount] = useState('0');
  const [customerNote, setCustomerNote] = useState('');

  const [pickVariantId, setPickVariantId] = useState('');
  const [lines, setLines] = useState<LineDraft[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const attemptIdRef = useRef<string | null>(null);

  const { data: variants = [] } = useQuery({
    queryKey: ['admin', 'catalog', 'variants', 'all'],
    queryFn: catalogApi.listVariants,
  });

  const addLine = () => {
    const v = variants.find((x) => x.id === pickVariantId);
    if (!v) return;
    if (lines.some((l) => l.variantId === v.id)) {
      setLines((prev) => prev.map((l) => (l.variantId === v.id ? { ...l, quantity: l.quantity + 1 } : l)));
      return;
    }
    setLines((prev) => [
      ...prev,
      {
        variantId: v.id,
        sku: v.sku,
        label: `${v.product?.name ?? ''} · ${v.title}`,
        unitPrice: Number(v.sellingPrice ?? 0),
        quantity: 1,
        discountPct: 0,
      },
    ]);
  };

  const totals = useMemo(() => {
    let gross = 0;
    let itemDisc = 0;
    for (const l of lines) {
      const g = l.unitPrice * l.quantity;
      const d = (g * (l.discountPct || 0)) / 100;
      gross += g;
      itemDisc += d;
    }
    const ship = Number(shippingCharge || 0);
    const oDisc = Number(orderDiscount || 0);
    const grand = Math.max(0, gross - itemDisc - oDisc + ship);
    const adv = Math.min(grand, Math.max(0, Number(advancePayment || 0)));
    return { gross, itemDisc, ship, oDisc, grand, adv, cod: Math.max(0, grand - adv) };
  }, [lines, shippingCharge, orderDiscount, advancePayment]);

  const submit = async (confirmImmediately: boolean) => {
    if (!customerName.trim() || !customerPhone.trim()) {
      toast.error('Enter customer name and phone.');
      return;
    }
    if (lines.length === 0) {
      toast.error('Add at least one product variant.');
      return;
    }
    setSubmitting(true);
    try {
      const created = await ordersApi.createOrder({
        salesChannel,
        paymentMethod,
        customerName,
        customerPhone,
        customerEmail: customerEmail || undefined,
        shippingCity,
        shippingStreetLine: shippingStreetLine || undefined,
        shippingCharge: Number(shippingCharge || 0),
        orderDiscount: Number(orderDiscount || 0),
        advancePayment: Number(advancePayment || 0),
        customerNote: customerNote || undefined,
        confirmImmediately,
        idempotencyKey: attemptIdRef.current ?? (attemptIdRef.current = createAttemptId('ord')),
        items: lines.map((l) => ({
          variantId: l.variantId,
          quantity: l.quantity,
          discountPct: l.discountPct,
        })),
      });
      await qc.invalidateQueries({ queryKey: orderKeys.all });
      await qc.invalidateQueries({ queryKey: ['admin', 'inventory'] });
      attemptIdRef.current = null;
      toast.success(`Order ${created.orderNumber} ${confirmImmediately ? 'confirmed & stock reserved' : 'saved as draft'}.`);
      router.push(`/admin/orders/${created.id}`);
    } catch (e: unknown) {
      toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message ?? 'Failed to create order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="flex items-center gap-3">
          <Link href="/admin/orders" className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--admin-border)] bg-white"><ArrowLeft className="h-4 w-4" /></Link>
          <div>
            <h1 className="text-[22px] font-medium tracking-[-0.02em]">Create Manual Order</h1>
            <p className="text-[12px] text-[var(--admin-text-muted)]">Atomic stock reservation & Decimal.js exact pricing</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={submitting} onClick={() => void submit(false)} className="h-9 cursor-pointer rounded-full border border-[var(--admin-border)] bg-white px-4 text-[12.5px] font-medium">Save Draft</button>
          <button type="button" disabled={submitting} onClick={() => void submit(true)} className="h-9 cursor-pointer rounded-full bg-[#202024] px-5 text-[12.5px] font-medium text-white disabled:opacity-50">
            {submitting ? 'Creating…' : 'Confirm Order & Reserve Stock'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          <section className="admin-card grid grid-cols-1 gap-3 p-5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[12px] text-[var(--admin-text-secondary)]">Sales Channel</label>
              <CustomSelect className="w-full" size="sm" value={salesChannel} onChange={setSalesChannel} options={[{ value: 'MANUAL_ADMIN', label: 'Manual Admin' }, { value: 'WEBSITE', label: 'Website' }, { value: 'INSTAGRAM', label: 'Instagram' }, { value: 'WHATSAPP', label: 'WhatsApp' }, { value: 'FACEBOOK', label: 'Facebook' }, { value: 'POS', label: 'Physical Store / POS' }]} ariaLabel="Sales channel" />
            </div>
            <div>
              <label className="mb-1 block text-[12px] text-[var(--admin-text-secondary)]">Payment Method</label>
              <CustomSelect className="w-full" size="sm" value={paymentMethod} onChange={setPaymentMethod} options={[{ value: 'COD', label: 'Cash on Delivery (COD)' }, { value: 'BANK_TRANSFER', label: 'Bank Transfer' }, { value: 'CASH', label: 'Cash' }, { value: 'ONLINE', label: 'Online Payment' }]} ariaLabel="Payment method" />
            </div>
          </section>

          <section className="admin-card space-y-3 p-5">
            <h2 className="text-[15px] font-medium">Customer & Delivery Address</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="Full name *" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
              <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="Phone (0300-1234567) *" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
              <input value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} placeholder="Email (optional)" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
              <input value={shippingCity} onChange={(e) => setShippingCity(e.target.value)} placeholder="City (e.g. Karachi)" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
            </div>
            <input value={shippingStreetLine} onChange={(e) => setShippingStreetLine(e.target.value)} placeholder="Street address / house / apartment / landmark" className="h-9 w-full rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
            <input value={customerNote} onChange={(e) => setCustomerNote(e.target.value)} placeholder="Customer or delivery instructions (optional)" className="h-9 w-full rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          </section>

          <section className="admin-card space-y-3 p-5">
            <h2 className="text-[15px] font-medium">Products & Variants</h2>
            <div className="flex gap-2">
              <div className="flex-1">
                <CustomSelect className="w-full" size="sm" value={pickVariantId} onChange={setPickVariantId} placeholder="Select SKU / Product Variant…" options={variants.slice(0, 100).map((v) => ({ value: v.id, label: `${v.sku} · ${v.product?.name ?? ''} (${v.title}) — PKR ${Number(v.sellingPrice ?? 0).toLocaleString()}` }))} ariaLabel="Select variant" />
              </div>
              <button type="button" onClick={addLine} className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white">
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>

            {lines.length > 0 && (
              <div className="divide-y divide-[var(--admin-divider)] text-[12.5px]">
                {lines.map((l) => (
                  <div key={l.variantId} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{l.label}</div>
                      <div className="font-mono text-[11px] text-[var(--admin-text-muted)]">{l.sku} · PKR {l.unitPrice.toLocaleString()}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input type="number" min={1} value={l.quantity} onChange={(e) => setLines((p) => p.map((x) => x.variantId === l.variantId ? { ...x, quantity: Math.max(1, Number(e.target.value)) } : x))} className="admin-tabular h-8 w-16 rounded-lg border border-[var(--admin-border)] px-2 text-center" />
                      <input type="number" min={0} max={100} value={l.discountPct} onChange={(e) => setLines((p) => p.map((x) => x.variantId === l.variantId ? { ...x, discountPct: Math.min(100, Math.max(0, Number(e.target.value))) } : x))} placeholder="%" className="admin-tabular h-8 w-14 rounded-lg border border-[var(--admin-border)] px-2 text-center" title="Discount %" />
                      <span className="admin-tabular w-24 text-right font-medium">PKR {(l.unitPrice * l.quantity * (1 - l.discountPct / 100)).toLocaleString()}</span>
                      <button type="button" onClick={() => setLines((p) => p.filter((x) => x.variantId !== l.variantId))} className="cursor-pointer p-1 text-[#dc2626]"><Trash2 className="h-3.5 w-3.5" /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Sticky Order Summary */}
        <aside className="admin-card h-fit space-y-3 p-5 lg:sticky lg:top-[92px]">
          <h2 className="text-[15px] font-medium">Order Summary</h2>
          <div className="space-y-2 text-[12.5px]">
            <div className="flex justify-between"><span>Gross Subtotal</span><span className="admin-tabular">PKR {totals.gross.toLocaleString()}</span></div>
            <div className="flex justify-between text-[#0c8f30]"><span>Item Discounts</span><span className="admin-tabular">-PKR {totals.itemDisc.toLocaleString()}</span></div>
            <div className="flex items-center justify-between gap-2">
              <span>Order Discount</span>
              <input type="number" min={0} value={orderDiscount} onChange={(e) => setOrderDiscount(e.target.value)} className="admin-tabular h-7 w-24 rounded-lg border border-[var(--admin-border)] px-2 text-right" />
            </div>
            <div className="flex items-center justify-between gap-2">
              <span>Shipping</span>
              <input type="number" min={0} value={shippingCharge} onChange={(e) => setShippingCharge(e.target.value)} className="admin-tabular h-7 w-24 rounded-lg border border-[var(--admin-border)] px-2 text-right" />
            </div>
            <div className="flex justify-between border-t border-[var(--admin-divider)] pt-2 text-[15px] font-semibold">
              <span>Grand Total</span>
              <span className="admin-tabular">PKR {totals.grand.toLocaleString()}</span>
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <span>Advance Paid</span>
              <input type="number" min={0} value={advancePayment} onChange={(e) => setAdvancePayment(e.target.value)} className="admin-tabular h-7 w-24 rounded-lg border border-[var(--admin-border)] px-2 text-right" />
            </div>
            <div className="flex justify-between rounded-xl bg-[var(--admin-surface-secondary)] px-3 py-2 font-medium">
              <span>Remaining COD</span>
              <span className="admin-tabular">PKR {totals.cod.toLocaleString()}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
