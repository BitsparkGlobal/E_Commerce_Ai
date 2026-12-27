'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiClient } from '@/services/api-client';
import { toast } from 'sonner';

export default function AccountMeasurementsPage() {
  const [unit, setUnit] = useState<'CM' | 'IN'>('CM');
  const [recordId, setRecordId] = useState<string | null>(null);
  const [chest, setChest] = useState('');
  const [waist, setWaist] = useState('');
  const [shoulder, setShoulder] = useState('');
  const [length, setLength] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    apiClient
      .get('/account/measurements')
      .then((res) => {
        if (!active) return;
        const rows = (res.data?.data ?? res.data) as Array<{
          id: string;
          category: string;
          chestCm: number | null;
          waistCm: number | null;
          shoulderCm: number | null;
          lengthCm: number | null;
        }>;
        const m = Array.isArray(rows) ? rows[0] : undefined;
        if (!m) return;
        setRecordId(m.id);
        setChest(m.chestCm ? String(m.chestCm) : '');
        setWaist(m.waistCm ? String(m.waistCm) : '');
        setShoulder(m.shoulderCm ? String(m.shoulderCm) : '');
        setLength(m.lengthCm ? String(m.lengthCm) : '');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const toDisplay = (cmVal: string) => {
    if (!cmVal) return '';
    const n = Number(cmVal);
    return Number.isFinite(n) ? (unit === 'IN' ? (n / 2.54).toFixed(1) : n.toFixed(1)) : '';
  };

  function updateField(setter: (v: string) => void, raw: string) {
    if (!raw) { setter(''); return; }
    const n = Number(raw);
    if (!Number.isFinite(n)) return;
    setter(unit === 'IN' ? (n * 2.54).toFixed(2) : n.toFixed(2));
  }

  async function save() {
    setSaving(true);
    try {
      const res = await apiClient.post('/account/measurements', {
        category: 'T-SHIRTS',
        unit: 'CM',
        chest: chest ? Number(chest) : undefined,
        waist: waist ? Number(waist) : undefined,
        shoulder: shoulder ? Number(shoulder) : undefined,
        length: length ? Number(length) : undefined,
      });
      const d = res.data?.data ?? res.data;
      if (d?.id) setRecordId(d.id);
      toast.success('Measurements saved canonically in MySQL (cm)');
    } catch {
      toast.error('Please sign in to save measurements.');
    } finally {
      setSaving(false);
    }
  }

  async function clear() {
    try {
      if (recordId) await apiClient.delete(`/account/measurements/${recordId}`);
      setRecordId(null);
      setChest(''); setWaist(''); setShoulder(''); setLength('');
      toast.success('Measurements removed');
    } catch {
      toast.error('Could not remove measurement profile.');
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
          <div className="flex items-center justify-between gap-3">
            <div>
              <h1 className="text-[22px] font-semibold text-[#171717]">Voluntary Measurements</h1>
              <p className="text-[13px] text-[#737373]">Optional. Stored canonically in centimeters (1 in = 2.54 cm).</p>
            </div>
            <div className="flex rounded-xl border border-[#e5e5e3] p-0.5 text-[12px]">
              <button onClick={() => setUnit('CM')} className={`rounded-lg px-3 py-1 font-medium ${unit === 'CM' ? 'bg-[#171717] text-white' : ''}`}>CM</button>
              <button onClick={() => setUnit('IN')} className={`rounded-lg px-3 py-1 font-medium ${unit === 'IN' ? 'bg-[#171717] text-white' : ''}`}>IN</button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="text-[12px] text-[#555]">Chest ({unit})<input type="number" step="0.1" value={toDisplay(chest)} onChange={(e) => updateField(setChest, e.target.value)} className="mt-1 w-full rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" /></label>
            <label className="text-[12px] text-[#555]">Waist ({unit})<input type="number" step="0.1" value={toDisplay(waist)} onChange={(e) => updateField(setWaist, e.target.value)} className="mt-1 w-full rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" /></label>
            <label className="text-[12px] text-[#555]">Shoulder ({unit})<input type="number" step="0.1" value={toDisplay(shoulder)} onChange={(e) => updateField(setShoulder, e.target.value)} className="mt-1 w-full rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" /></label>
            <label className="text-[12px] text-[#555]">Garment Length ({unit})<input type="number" step="0.1" value={toDisplay(length)} onChange={(e) => updateField(setLength, e.target.value)} className="mt-1 w-full rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" /></label>
          </div>

          <p className="text-[11px] text-[#737373]">Size recommendations are estimates only and do not guarantee fit. Measurements are never required to purchase.</p>
          <div className="flex gap-2">
            <button onClick={() => void save()} disabled={saving} className="flex-1 rounded-xl bg-[#171717] py-2.5 text-[13px] font-medium text-white disabled:opacity-50">{saving ? 'Saving…' : 'Save Profile'}</button>
            <button onClick={() => void clear()} className="rounded-xl border border-[#e5e5e3] px-4 py-2.5 text-[13px]">Clear</button>
          </div>
        </div>
      </div>
    </div>
  );
}
