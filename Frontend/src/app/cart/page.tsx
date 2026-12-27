'use client';

import { ShoppingBag, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { CartProvider, useCart } from '@/features/storefront/cart/CartContext';

function FullCartInner() {
  const { cart, updateQty, removeItem, refreshCart } = useCart();
  const [couponInput, setCouponInput] = useState('');

  const applyCoupon = async () => {
    await refreshCart(couponInput.trim());
    if (couponInput.trim()) toast.success('Coupon checked against live pricing engine.');
  };

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#242424]">
      <header className="flex items-center justify-between border-b border-[#EAEAE7] bg-white px-6 py-4">
        <Link href="/shop" className="text-[15px] font-bold tracking-[0.26em] text-[#101010]">FORME</Link>
        <Link href="/shop" className="text-[13px] text-[#717171] hover:text-[#101010]">Continue Shopping</Link>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-10">
        <h1 className="mb-6 text-[28px] font-medium tracking-[-0.025em]">Shopping Bag ({cart.itemCount})</h1>

        {cart.items.length === 0 ? (
          <div className="rounded-2xl border border-[#EAEAE7] bg-white p-14 text-center">
            <ShoppingBag className="mx-auto mb-3 h-8 w-8 text-[#929292]" />
            <p className="text-[14px] text-[#717171]">Your shopping bag is empty.</p>
            <Link href="/shop" className="mt-4 inline-flex h-10 items-center rounded-full bg-[#101010] px-6 text-[13px] font-medium text-white">
              Browse Collection
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_360px]">
            <div className="overflow-x-auto rounded-2xl border border-[#EAEAE7] bg-white p-5">
              <table className="w-full min-w-[580px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-[#EAEAE7] text-[11.5px] text-[#717171]">
                    <th className="py-2.5 pr-3">Product</th>
                    <th className="px-2.5 py-2.5">Variant</th>
                    <th className="px-2.5 py-2.5">Qty</th>
                    <th className="px-2.5 py-2.5 text-right">Price</th>
                    <th className="px-2.5 py-2.5 text-right">Total</th>
                    <th className="py-2.5 pl-2" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EAEAE7]">
                  {cart.items.map((item) => (
                    <tr key={item.variantId}>
                      <td className="py-3 pr-3">
                        <div className="flex items-center gap-3">
                          {item.thumbnailUrl && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={item.thumbnailUrl} alt={item.productName} className="h-16 w-12 rounded-lg object-cover" />
                          )}
                          <div>
                            <div className="font-medium text-[#101010]">{item.productName}</div>
                            <div className="font-mono text-[11px] text-[#929292]">{item.sku}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-2.5 py-3 text-[#555]">{item.variantTitle}</td>
                      <td className="px-2.5 py-3">
                        <div className="inline-flex items-center rounded-full border border-[#DADAD7]">
                          <button type="button" onClick={() => void updateQty(item.variantId, item.quantity - 1)} className="cursor-pointer px-2.5 py-0.5">−</button>
                          <span className="admin-tabular px-2 text-[12px] font-medium">{item.quantity}</span>
                          <button type="button" onClick={() => void updateQty(item.variantId, item.quantity + 1)} className="cursor-pointer px-2.5 py-0.5">+</button>
                        </div>
                      </td>
                      <td className="admin-tabular px-2.5 py-3 text-right">
                        <div>Rs. {item.unitPrice.toLocaleString()}</div>
                        {item.compareAtPrice && <div className="text-[11px] text-[#929292] line-through">Rs. {item.compareAtPrice.toLocaleString()}</div>}
                      </td>
                      <td className="admin-tabular px-2.5 py-3 text-right font-semibold">Rs. {item.lineTotal.toLocaleString()}</td>
                      <td className="py-3 pl-2 text-right">
                        <button type="button" onClick={() => void removeItem(item.variantId)} className="cursor-pointer text-[#929292] hover:text-[#dc2626]"><Trash2 className="h-4 w-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <aside className="h-fit space-y-4 rounded-2xl border border-[#EAEAE7] bg-white p-6">
              <h2 className="text-[16px] font-medium">Order Summary</h2>
              <div className="flex gap-2">
                <input value={couponInput} onChange={(e) => setCouponInput(e.target.value)} placeholder="Coupon code" className="h-9 flex-1 rounded-full border border-[#DADAD7] px-3.5 text-[12.5px] uppercase outline-none focus:border-[#101010]" />
                <button type="button" onClick={() => void applyCoupon()} className="h-9 cursor-pointer rounded-full border border-[#101010] px-4 text-[12px] font-medium">Apply</button>
              </div>
              <div className="space-y-2 border-t border-[#EAEAE7] pt-3 text-[13px]">
                <div className="flex justify-between"><span>Subtotal</span><span className="admin-tabular">Rs. {cart.subtotal.toLocaleString()}</span></div>
                {cart.couponDiscount > 0 && <div className="flex justify-between text-[#15803D]"><span>Coupon ({cart.couponCode})</span><span className="admin-tabular">−Rs. {cart.couponDiscount.toLocaleString()}</span></div>}
                <div className="flex justify-between"><span>Delivery</span><span className="admin-tabular">{cart.shippingEstimate === 0 ? 'Free' : `Rs. ${cart.shippingEstimate.toLocaleString()}`}</span></div>
                <div className="flex justify-between border-t border-[#EAEAE7] pt-2.5 text-[15px] font-semibold"><span>Grand Total</span><span className="admin-tabular">Rs. {cart.grandTotal.toLocaleString()}</span></div>
              </div>
              <Link href="/checkout" className="flex h-11 w-full items-center justify-center rounded-full bg-[#101010] text-[13px] font-medium text-white hover:bg-[#242424]">
                Proceed to Checkout
              </Link>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}

export default function CartPage() {
  return (
    <CartProvider>
      <FullCartInner />
    </CartProvider>
  );
}
