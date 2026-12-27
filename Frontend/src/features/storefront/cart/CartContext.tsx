'use client';

import { ShoppingBag, X } from 'lucide-react';
import Link from 'next/link';
import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

export interface CartLine {
  variantId: string;
  productId: string;
  productName: string;
  variantTitle: string;
  sku: string;
  thumbnailUrl: string | null;
  quantity: number;
  available: number;
  unitPrice: number;
  compareAtPrice: number | null;
  lineTotal: number;
  outOfStock: boolean;
}

export interface CartState {
  cartId?: string;
  items: CartLine[];
  subtotal: number;
  compareAtTotal: number;
  savings: number;
  couponDiscount: number;
  couponCode: string | null;
  shippingEstimate: number;
  freeShippingThreshold: number;
  remainingForFreeShipping: number;
  grandTotal: number;
  itemCount: number;
}

const EMPTY_CART: CartState = {
  items: [],
  subtotal: 0,
  compareAtTotal: 0,
  savings: 0,
  couponDiscount: 0,
  couponCode: null,
  shippingEstimate: 0,
  freeShippingThreshold: 5000,
  remainingForFreeShipping: 5000,
  grandTotal: 0,
  itemCount: 0,
};

function getGuestToken(): string {
  if (typeof window === 'undefined') return 'anon-ssr';
  let t = localStorage.getItem('forme_guest_cart_token');
  if (!t) {
    t = `g_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem('forme_guest_cart_token', t);
  }
  return t;
}

const CartContext = createContext<{
  cart: CartState;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  refreshCart: (coupon?: string) => Promise<void>;
  addToCart: (variantId: string, quantity?: number) => Promise<void>;
  updateQty: (variantId: string, quantity: number) => Promise<void>;
  removeItem: (variantId: string) => Promise<void>;
  guestToken: string;
}>({
  cart: EMPTY_CART,
  drawerOpen: false,
  setDrawerOpen: () => {},
  refreshCart: async () => {},
  addToCart: async () => {},
  updateQty: async () => {},
  removeItem: async () => {},
  guestToken: 'anon-default',
});

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartState>(EMPTY_CART);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [guestToken, setGuestToken] = useState('anon-default');
  // Monotonic revision counter prevents slower out-of-order responses from overwriting newer cart state.
  const mutationSeqRef = useRef(0);
  const appliedSeqRef = useRef(0);

  const applyCartIfLatest = useCallback((seq: number, next: CartState) => {
    if (seq >= appliedSeqRef.current) {
      appliedSeqRef.current = seq;
      setCart(next);
    }
  }, []);

  const refreshCart = useCallback(async (coupon?: string) => {
    const seq = ++mutationSeqRef.current;
    const t = getGuestToken();
    setGuestToken(t);
    const qs = coupon ? `?coupon=${encodeURIComponent(coupon)}` : '';
    const res = await fetch(`/api/v1/cart${qs}`, { headers: { 'x-guest-token': t } });
    if (!res.ok) {
      toast.error('Could not refresh shopping bag.');
      return;
    }
    const json = (await res.json()) as { data?: CartState };
    applyCartIfLatest(seq, json.data ?? (json as unknown as CartState));
  }, [applyCartIfLatest]);

  useEffect(() => {
    let active = true;
    const seq = ++mutationSeqRef.current;
    const t = getGuestToken();
    fetch('/api/v1/cart', { headers: { 'x-guest-token': t } })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { data?: CartState } | null) => {
        if (!active || !json) return;
        setGuestToken(t);
        applyCartIfLatest(seq, json.data ?? (json as unknown as CartState));
      })
      .catch(() => {
        if (active) toast.error('Unable to sync shopping bag. Please retry.');
      });
    return () => {
      active = false;
    };
  }, [applyCartIfLatest]);

  const addToCart = async (variantId: string, quantity = 1) => {
    const seq = ++mutationSeqRef.current;
    const t = getGuestToken();
    const res = await fetch('/api/v1/cart/items', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-guest-token': t },
      body: JSON.stringify({ variantId, quantity }),
    });
    if (!res.ok) {
      toast.error('Unable to add item to bag.');
      return;
    }
    const json = (await res.json()) as { data?: CartState };
    applyCartIfLatest(seq, json.data ?? (json as unknown as CartState));
    setDrawerOpen(true);
    toast.success('Added to shopping bag.');
  };

  const updateQty = async (variantId: string, quantity: number) => {
    const seq = ++mutationSeqRef.current;
    const t = getGuestToken();
    const res = await fetch(`/api/v1/cart/items/${variantId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'x-guest-token': t },
      body: JSON.stringify({ quantity }),
    });
    if (!res.ok) {
      toast.error('Unable to update quantity. Please retry.');
      return;
    }
    const json = (await res.json()) as { data?: CartState };
    applyCartIfLatest(seq, json.data ?? (json as unknown as CartState));
  };

  const removeItem = async (variantId: string) => {
    const seq = ++mutationSeqRef.current;
    const t = getGuestToken();
    const res = await fetch(`/api/v1/cart/items/${variantId}`, {
      method: 'DELETE',
      headers: { 'x-guest-token': t },
    });
    if (!res.ok) {
      toast.error('Unable to remove item from bag.');
      return;
    }
    const json = (await res.json()) as { data?: CartState };
    applyCartIfLatest(seq, json.data ?? (json as unknown as CartState));
    toast.success('Removed from bag.');
  };

  const freePct = Math.min(100, Math.round((cart.subtotal / cart.freeShippingThreshold) * 100));

  return (
    <CartContext.Provider
      value={{ cart, drawerOpen, setDrawerOpen, refreshCart, addToCart, updateQty, removeItem, guestToken }}
    >
      {children}

      {/* Slide-in Luxury Cart Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-[9990] flex justify-end bg-black/30 backdrop-blur-[2px]">
          <div className="flex h-full w-full max-w-md flex-col bg-[#FAF9F7] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#EAEAE7] bg-white px-5 py-4">
              <div className="flex items-center gap-2 text-[14px] font-medium">
                <ShoppingBag className="h-4 w-4" />
                Shopping Bag ({cart.itemCount})
              </div>
              <button type="button" onClick={() => setDrawerOpen(false)} className="cursor-pointer rounded-full p-1 hover:bg-[#F5F4F1]">
                <X className="h-4 w-4" />
              </button>
            </div>

            {cart.items.length > 0 && (
              <div className="border-b border-[#EAEAE7] bg-white px-5 py-3 text-[12px] text-[#555]">
                {cart.remainingForFreeShipping > 0 ? (
                  <>Add <b>Rs. {cart.remainingForFreeShipping.toLocaleString()}</b> more to unlock free delivery.</>
                ) : (
                  <span className="font-medium text-[#15803D]">You qualify for free standard delivery!</span>
                )}
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#F0EFEC]">
                  <div className="h-full rounded-full bg-[#101010] transition-all" style={{ width: `${freePct}%` }} />
                </div>
              </div>
            )}

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {cart.items.length === 0 ? (
                <div className="py-16 text-center text-[13px] text-[#717171]">
                  Your bag is currently empty.
                </div>
              ) : (
                cart.items.map((item) => (
                  <div key={item.variantId} className="flex gap-3 rounded-2xl border border-[#EAEAE7] bg-white p-3">
                    {item.thumbnailUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.thumbnailUrl} alt={item.productName} className="h-20 w-16 rounded-lg object-cover" />
                    )}
                    <div className="flex min-w-0 flex-1 flex-col justify-between">
                      <div>
                        <div className="truncate text-[13px] font-medium text-[#101010]">{item.productName}</div>
                        <div className="text-[11.5px] text-[#717171]">{item.variantTitle}</div>
                      </div>
                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-full border border-[#DADAD7]">
                          <button type="button" onClick={() => void updateQty(item.variantId, item.quantity - 1)} className="cursor-pointer px-2.5 py-0.5 text-[13px]">−</button>
                          <span className="admin-tabular px-2 text-[12px] font-medium">{item.quantity}</span>
                          <button type="button" onClick={() => void updateQty(item.variantId, item.quantity + 1)} className="cursor-pointer px-2.5 py-0.5 text-[13px]">+</button>
                        </div>
                        <div className="text-right text-[12.5px]">
                          <div className="font-semibold">Rs. {item.lineTotal.toLocaleString()}</div>
                          <button type="button" onClick={() => void removeItem(item.variantId)} className="cursor-pointer text-[11px] text-[#929292] underline hover:text-[#dc2626]">Remove</button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {cart.items.length > 0 && (
              <div className="space-y-3 border-t border-[#EAEAE7] bg-white p-5">
                <div className="flex justify-between text-[13.5px]">
                  <span className="text-[#717171]">Estimated Subtotal</span>
                  <span className="admin-tabular font-semibold">Rs. {cart.subtotal.toLocaleString()}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Link href="/cart" onClick={() => setDrawerOpen(false)} className="flex h-10 items-center justify-center rounded-full border border-[#101010] text-[12.5px] font-medium text-[#101010]">
                    View Bag
                  </Link>
                  <Link href="/checkout" onClick={() => setDrawerOpen(false)} className="flex h-10 items-center justify-center rounded-full bg-[#101010] text-[12.5px] font-medium text-white">
                    Checkout
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
