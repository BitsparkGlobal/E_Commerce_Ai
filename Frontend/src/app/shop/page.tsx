'use client';

import { ShoppingBag } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { CartProvider, useCart } from '@/features/storefront/cart/CartContext';

interface ShopProduct {
  id: string;
  name: string;
  category: string | null;
  sellingPrice: number;
  compareAtPrice: number | null;
  images: string[];
  variants: Array<{ id: string; title: string; sku: string; sellingPrice: number; available: number }>;
}

function ShopInner() {
  const { cart, setDrawerOpen, addToCart } = useCart();
  const [products, setProducts] = useState<ShopProduct[]>([]);
  const [selectedVariant, setSelectedVariant] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const retryLoad = useCallback(() => {
    setLoading(true);
    setLoadError(null);
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/v1/storefront/catalog')
      .then((r) => {
        if (!r.ok) {
          throw new Error(`Catalog request failed (HTTP ${r.status}).`);
        }
        return r.json();
      })
      .then((j) => {
        if (cancelled) return;
        const raw = j?.data ?? j;
        if (!Array.isArray(raw)) {
          throw new Error('Catalog response format was invalid.');
        }
        setProducts(raw as ShopProduct[]);
        setLoadError(null);
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load catalog.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadNonce]);

  return (
    <div className="min-h-screen bg-[#FAF9F7] text-[#242424]">
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#EAEAE7] bg-white/95 px-6 py-4 backdrop-blur-xs">
        <Link href="/shop" className="text-[15px] font-bold tracking-[0.26em] text-[#101010]">FORME</Link>
        <div className="flex items-center gap-4 text-[13px]">
          <Link href="/track-order" className="text-[#717171] hover:text-[#101010]">Track Order</Link>
          <Link href="/cart" className="text-[#717171] hover:text-[#101010]">Bag</Link>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#101010] px-4 py-2 text-[12.5px] font-medium text-white"
          >
            <ShoppingBag className="h-3.5 w-3.5" /> Bag ({cart.itemCount})
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10">
        <div className="mb-8">
          <h1 className="text-[32px] font-medium tracking-[-0.025em]">The Collection</h1>
          <p className="mt-1 text-[13.5px] text-[#717171]">Live catalog connected to real warehouse inventory &amp; pricing.</p>
        </div>

        {loading ? (
          <div className="py-16 text-center text-[13px] text-[#717171]">Loading collection…</div>
        ) : loadError ? (
          <div className="rounded-2xl border border-[#fecaca] bg-[#fef2f2] p-8 text-center">
            <p className="text-[14px] font-medium text-[#b91c1c]">{loadError}</p>
            <button
              type="button"
              onClick={retryLoad}
              className="mt-4 inline-flex h-9 cursor-pointer items-center rounded-full bg-[#101010] px-5 text-[12.5px] font-medium text-white"
            >
              Retry
            </button>
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-[#EAEAE7] bg-white p-12 text-center text-[13.5px] text-[#717171]">
            No products are currently published.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((p) => {
              const chosenId = selectedVariant[p.id] || p.variants[0]?.id;
              const chosen = p.variants.find((v) => v.id === chosenId) ?? p.variants[0];
              return (
                <div key={p.id} className="group flex flex-col overflow-hidden rounded-2xl border border-[#EAEAE7] bg-white">
                  <div className="aspect-[3/4] overflow-hidden bg-[#F5F4F1]">
                    {p.images[0] && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.images[0]} alt={p.name} className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                    <div>
                      <div className="text-[11px] uppercase tracking-[0.08em] text-[#929292]">{p.category ?? 'FORME'}</div>
                      <h2 className="mt-0.5 text-[14px] font-medium text-[#101010]">{p.name}</h2>
                      <div className="mt-1 flex items-baseline gap-2 text-[13.5px]">
                        <span className="font-semibold">Rs. {(chosen?.sellingPrice ?? p.sellingPrice).toLocaleString()}</span>
                        {p.compareAtPrice && p.compareAtPrice > p.sellingPrice && (
                          <span className="text-[12px] text-[#929292] line-through">Rs. {p.compareAtPrice.toLocaleString()}</span>
                        )}
                      </div>
                    </div>

                    {p.variants.length > 0 && (
                      <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={`Variants for ${p.name}`}>
                        {p.variants.map((v) => (
                          <button
                            key={v.id}
                            type="button"
                            role="radio"
                            aria-checked={chosen?.id === v.id}
                            onClick={() => setSelectedVariant((prev) => ({ ...prev, [p.id]: v.id }))}
                            className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] transition ${
                              chosen?.id === v.id
                                ? 'border-[#101010] bg-[#101010] text-white'
                                : 'border-[#DADAD7] text-[#555] hover:border-[#101010]'
                            }`}
                          >
                            {v.title}
                          </button>
                        ))}
                      </div>
                    )}

                    <button
                      type="button"
                      disabled={!chosen || chosen.available <= 0}
                      onClick={() => chosen && void addToCart(chosen.id, 1)}
                      className="h-9 w-full cursor-pointer rounded-full bg-[#101010] text-[12px] font-medium text-white transition hover:bg-[#242424] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      {chosen && chosen.available > 0 ? `Add to Bag (${chosen.available} left)` : 'Out of Stock'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default function ShopPage() {
  return (
    <CartProvider>
      <ShopInner />
    </CartProvider>
  );
}
