'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/services/api-client';
import { toast } from 'sonner';

const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const COLORS = ['Black', 'White', 'Ivory', 'Navy Blue', 'Beige', 'Charcoal'];
const FABRICS = ['Cotton', 'Linen', 'Lawn', 'Denim', 'Fleece', 'Silk'];

export default function AccountPreferencesPage() {
  const [size, setSize] = useState('M');
  const [colors, setColors] = useState<string[]>([]);
  const [fabrics, setFabrics] = useState<string[]>([]);
  const [fit, setFit] = useState('REGULAR');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient
      .get('/account/preferences')
      .then((res) => {
        if (!active) return;
        const d = res.data?.data ?? res.data;
        if (!d) return;
        if (d.preferredSize) setSize(d.preferredSize);
        if (d.preferredFit) setFit(d.preferredFit);
        if (Array.isArray(d.colors)) setColors(d.colors);
        if (Array.isArray(d.fabrics)) setFabrics(d.fabrics);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  function toggle(list: string[], set: (v: string[]) => void, item: string) {
    set(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  }

  async function save() {
    setSaving(true);
    try {
      await apiClient.put('/account/preferences', { preferredSize: size, preferredFit: fit, colors, fabrics });
      toast.success('Preferences saved to your account');
    } catch {
      toast.error('Please sign in to save your preferences.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#faf9f7] px-4 py-12">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="flex items-center justify-between">
          <Link href="/account" className="text-[13px] text-[#737373] hover:text-[#171717]">← Account</Link>
          <Link href="/shop" className="text-[16px] font-bold tracking-[0.2em] text-[#171717]">FORME</Link>
        </div>
        <div className="rounded-3xl border border-[#ececea] bg-white p-6 space-y-5 shadow-sm">
          <div>
            <h1 className="text-[22px] font-semibold text-[#171717]">Fashion Preferences</h1>
            <p className="text-[13px] text-[#737373]">Saved securely to your FORME profile across devices.</p>
          </div>

          <div>
            <div className="mb-2 text-[12px] font-medium text-[#555]">Preferred Size</div>
            <div className="flex flex-wrap gap-2">
              {SIZES.map((s) => (
                <button key={s} onClick={() => setSize(s)} className={`rounded-xl px-4 py-2 text-[13px] font-medium ${size === s ? 'bg-[#171717] text-white' : 'border border-[#e5e5e3]'}`}>{s}</button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 text-[12px] font-medium text-[#555]">Preferred Colors</div>
            <div className="flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button key={c} onClick={() => toggle(colors, setColors, c)} className={`rounded-xl px-3.5 py-1.5 text-[13px] ${colors.includes(c) ? 'bg-[#171717] text-white' : 'border border-[#e5e5e3]'}`}>{c}</button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 text-[12px] font-medium text-[#555]">Preferred Fabrics</div>
            <div className="flex flex-wrap gap-2">
              {FABRICS.map((f) => (
                <button key={f} onClick={() => toggle(fabrics, setFabrics, f)} className={`rounded-xl px-3.5 py-1.5 text-[13px] ${fabrics.includes(f) ? 'bg-[#171717] text-white' : 'border border-[#e5e5e3]'}`}>{f}</button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 text-[12px] font-medium text-[#555]">Preferred Fit</div>
            <div className="flex gap-2">
              {['SLIM', 'REGULAR', 'OVERSIZED'].map((f) => (
                <button key={f} onClick={() => setFit(f)} className={`rounded-xl px-3.5 py-1.5 text-[12px] font-medium ${fit === f ? 'bg-[#171717] text-white' : 'border border-[#e5e5e3]'}`}>{f}</button>
              ))}
            </div>
          </div>

          <button onClick={() => void save()} disabled={saving} className="w-full rounded-xl bg-[#171717] py-3 text-[13px] font-medium text-white disabled:opacity-50">
            {saving ? 'Saving…' : 'Save Preferences'}
          </button>
        </div>
      </div>
    </div>
  );
}
