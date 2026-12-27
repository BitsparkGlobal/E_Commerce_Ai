'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { CustomSelect } from '@/components/ui/custom-select';
import { CartProvider, useCart } from '@/features/storefront/cart/CartContext';
import { createAttemptId } from '@/shared/idempotency';

const ATTEMPT_STORAGE_KEY = 'forme_checkout_attempt_id';

function getOrCreateCheckoutAttempt(): string {
  if (typeof window === 'undefined') return createAttemptId('chk');
  const existing = sessionStorage.getItem(ATTEMPT_STORAGE_KEY);
  if (existing) return existing;
  const fresh = createAttemptId('chk');
  sessionStorage.setItem(ATTEMPT_STORAGE_KEY, fresh);
  return fresh;
}

function clearCheckoutAttempt(): void {
  if (typeof window !== 'undefined') {
    sessionStorage.removeItem(ATTEMPT_STORAGE_KEY);
  }
}

function CheckoutInner() {
  const router = useRouter();
  const { cart, guestToken, refreshCart } = useCart();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [province, setProvince] = useState('Sindh');
  const [city, setCity] = useState('Karachi');
  const [area, setArea] = useState('');
  const [streetLine, setStreetLine] = useState('');
  const [landmark, setLandmark] = useState('');
  const [deliveryMethod, setDeliveryMethod] = useState<'STANDARD' | 'EXPRESS' | 'PICKUP'>('STANDARD');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'BANK_TRANSFER'>('COD');
  const [placing, setPlacing] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const attemptRef = useRef<string | null>(null);

  // Display estimate only — backend recalculates and enforces authoritative shipping & total.
  const estimatedShipping =
    deliveryMethod === 'PICKUP'
      ? 0
      : deliveryMethod === 'EXPRESS'
        ? cart.shippingEstimate
        : cart.shippingEstimate;
  const estimatedGrandTotal = Math.max(0, cart.subtotal - cart.couponDiscount + estimatedShipping);

  const placeOrder = async () => {
    setFormError(null);
    if (!customerName.trim() || !customerPhone.trim() || !city.trim() || !streetLine.trim()) {
      const msg = 'Please fill in full name, phone number, city, and street address.';
      setFormError(msg);
      toast.error(msg);
      return;
    }
    if (placing) return;
    setPlacing(true);
    try {
      const idempotencyKey = attemptRef.current ?? (attemptRef.current = getOrCreateCheckoutAttempt());
      const res = await fetch('/api/v1/checkout/confirm', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-guest-token': guestToken },
        body: JSON.stringify({
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: customerEmail.trim() || undefined,
          province,
          city: city.trim(),
          area: area.trim() || undefined,
          streetLine: streetLine.trim(),
          landmark: landmark.trim() || undefined,
          deliveryMethod,
          paymentMethod,
          couponCode: cart.couponCode ?? undefined,
          idempotencyKey,
        }),
      });
      const json = (await res.json()) as {
        data?: { orderNumber: string; trackingToken: string; grandTotal: number };
        message?: string;
      };
      if (!res.ok) {
        const msg = json.message ?? 'Checkout failed. Please review your details and retry.';
        setFormError(msg);
        toast.error(msg);
        return;
      }
      const order = json.data ?? (json as unknown as { orderNumber: string; trackingToken: string });
      attemptRef.current = null;
      clearCheckoutAttempt();
      await refreshCart();
      // Do NOT include financial totals in URL; receipt page verifies directly with backend.
      router.push(
        `/checkout/success?order=${encodeURIComponent(order.orderNumber)}&token=${encodeURIComponent(order.trackingToken)}`,
      );
    } catch {
      const msg = 'Network error while confirming order. You can safely retry without creating a duplicate order.';
      setFormError(msg);
      toast.error(msg);
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#242424]">
      <header className="flex items-center justify-between border-b border-[#EAEAE7] bg-white px-6 py-4">
        <Link href="/shop" className="text-[15px] font-bold tracking-[0.26em] text-[#101010]">FORME</Link>
        <Link href="/cart" className="text-[13px] text-[#717171] hover:text-[#101010]">Back to Bag</Link>
      </header>

      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-6 py-10 lg:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          {formError && (
            <div role="alert" className="rounded-xl border border-[#fecaca] bg-[#fef2f2] px-4 py-3 text-[13px] text-[#b91c1c]">
              {formError}
            </div>
          )}

          <section className="space-y-3 rounded-2xl border border-[#EAEAE7] bg-white p-6">
            <h2 className="text-[16px] font-medium">1. Contact Information</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="chk-name" className="block text-[12px] font-medium text-[#555]">
                  Full name <span className="text-[#dc2626]">*</span>
                </label>
                <input
                  id="chk-name"
                  name="name"
                  autoComplete="name"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Ayesha Khan"
                  className="h-10 w-full rounded-xl border border-[#DADAD7] px-3.5 text-[13px]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="chk-phone" className="block text-[12px] font-medium text-[#555]">
                  Mobile number <span className="text-[#dc2626]">*</span>
                </label>
                <input
                  id="chk-phone"
                  name="tel"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="0300-1234567"
                  className="h-10 w-full rounded-xl border border-[#DADAD7] px-3.5 text-[13px]"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="chk-email" className="block text-[12px] font-medium text-[#555]">
                Email (optional, for order updates)
              </label>
              <input
                id="chk-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                placeholder="you@example.com"
                className="h-10 w-full rounded-xl border border-[#DADAD7] px-3.5 text-[13px]"
              />
            </div>
          </section>

          <section className="space-y-3 rounded-2xl border border-[#EAEAE7] bg-white p-6">
            <h2 className="text-[16px] font-medium">2. Shipping Address (Pakistan)</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <label className="block text-[12px] font-medium text-[#555]">Province</label>
                <CustomSelect
                  className="w-full"
                  size="sm"
                  value={province}
                  onChange={setProvince}
                  options={[
                    { value: 'Sindh', label: 'Sindh' },
                    { value: 'Punjab', label: 'Punjab' },
                    { value: 'Islamabad', label: 'Islamabad (ICT)' },
                    { value: 'KP', label: 'Khyber Pakhtunkhwa' },
                    { value: 'Balochistan', label: 'Balochistan' },
                  ]}
                  ariaLabel="Province"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="chk-city" className="block text-[12px] font-medium text-[#555]">
                  City <span className="text-[#dc2626]">*</span>
                </label>
                <input
                  id="chk-city"
                  name="address-level2"
                  autoComplete="address-level2"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Karachi"
                  className="h-9 w-full rounded-[10px] border border-[#DADAD7] px-3 text-[13px]"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="chk-area" className="block text-[12px] font-medium text-[#555]">
                  Area / Phase
                </label>
                <input
                  id="chk-area"
                  value={area}
                  onChange={(e) => setArea(e.target.value)}
                  placeholder="Clifton / DHA"
                  className="h-9 w-full rounded-[10px] border border-[#DADAD7] px-3 text-[13px]"
                />
              </div>
            </div>
            <div className="space-y-1">
              <label htmlFor="chk-street" className="block text-[12px] font-medium text-[#555]">
                House / Apartment / Street Address <span className="text-[#dc2626]">*</span>
              </label>
              <input
                id="chk-street"
                name="street-address"
                autoComplete="street-address"
                required
                value={streetLine}
                onChange={(e) => setStreetLine(e.target.value)}
                placeholder="House 12, Street 4"
                className="h-10 w-full rounded-xl border border-[#DADAD7] px-3.5 text-[13px]"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="chk-landmark" className="block text-[12px] font-medium text-[#555]">
                Landmark (optional)
              </label>
              <input
                id="chk-landmark"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                placeholder="Near central park"
                className="h-10 w-full rounded-xl border border-[#DADAD7] px-3.5 text-[13px]"
              />
            </div>
          </section>

          <section className="space-y-3 rounded-2xl border border-[#EAEAE7] bg-white p-6">
            <h2 className="text-[16px] font-medium">3. Delivery &amp; Payment</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label className="block text-[12px] font-medium text-[#555]">Delivery Method</label>
                <CustomSelect
                  className="w-full"
                  size="sm"
                  value={deliveryMethod}
                  onChange={(v) => setDeliveryMethod(v as typeof deliveryMethod)}
                  options={[
                    { value: 'STANDARD', label: `Standard Delivery (${cart.shippingEstimate === 0 ? 'Free' : `Est. Rs. ${cart.shippingEstimate}`})` },
                    { value: 'EXPRESS', label: 'Express Delivery (calculated at server)' },
                    { value: 'PICKUP', label: 'Warehouse Pickup (Free)' },
                  ]}
                  ariaLabel="Delivery method"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[12px] font-medium text-[#555]">Payment Method</label>
                <CustomSelect
                  className="w-full"
                  size="sm"
                  value={paymentMethod}
                  onChange={(v) => setPaymentMethod(v as typeof paymentMethod)}
                  options={[
                    { value: 'COD', label: 'Cash on Delivery (COD)' },
                    { value: 'BANK_TRANSFER', label: 'Bank Transfer (Manual Verify)' },
                  ]}
                  ariaLabel="Payment method"
                />
              </div>
            </div>
          </section>
        </div>

        <aside className="h-fit space-y-4 rounded-2xl border border-[#EAEAE7] bg-white p-6 lg:sticky lg:top-6">
          <h2 className="text-[16px] font-medium">Order Summary</h2>
          <div className="max-h-64 space-y-2.5 overflow-y-auto">
            {cart.items.map((item) => (
              <div key={item.variantId} className="flex items-center justify-between gap-2 text-[12.5px]">
                <div className="flex min-w-0 items-center gap-2.5">
                  {item.thumbnailUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={item.thumbnailUrl} alt={item.productName} className="h-12 w-10 rounded object-cover" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate font-medium">{item.productName}</div>
                    <div className="text-[11px] text-[#717171]">{item.variantTitle} × {item.quantity}</div>
                  </div>
                </div>
                <span className="admin-tabular shrink-0 font-medium">Rs. {item.lineTotal.toLocaleString()}</span>
              </div>
            ))}
          </div>
          <div className="space-y-1.5 border-t border-[#EAEAE7] pt-3 text-[13px]">
            <div className="flex justify-between"><span>Subtotal</span><span className="admin-tabular">Rs. {cart.subtotal.toLocaleString()}</span></div>
            {cart.couponDiscount > 0 && <div className="flex justify-between text-[#15803D]"><span>Coupon</span><span className="admin-tabular">−Rs. {cart.couponDiscount.toLocaleString()}</span></div>}
            <div className="flex justify-between">
              <span>{deliveryMethod === 'EXPRESS' ? 'Delivery (est., repriced server-side)' : 'Delivery'}</span>
              <span className="admin-tabular">{estimatedShipping === 0 ? 'Free' : `Rs. ${estimatedShipping.toLocaleString()}`}</span>
            </div>
            <div className="flex justify-between border-t border-[#EAEAE7] pt-2 text-[15px] font-semibold">
              <span>Estimated Total</span>
              <span className="admin-tabular">Rs. {estimatedGrandTotal.toLocaleString()}</span>
            </div>
            <p className="text-[11px] text-[#717171]">
              Final payable amount is recalculated authoritatively by the server when placing your order.
            </p>
          </div>
          <button
            type="button"
            disabled={placing || cart.items.length === 0}
            onClick={() => void placeOrder()}
            className="h-11 w-full cursor-pointer rounded-full bg-[#101010] text-[13px] font-medium text-white hover:bg-[#242424] disabled:opacity-40"
          >
            {placing ? 'Placing Order…' : 'Place Order'}
          </button>
        </aside>
      </main>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <CartProvider>
      <CheckoutInner />
    </CartProvider>
  );
}
