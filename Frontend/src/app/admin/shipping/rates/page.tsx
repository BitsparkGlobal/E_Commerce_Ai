'use client';

import { Calculator } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { CustomSelect } from '@/components/ui/custom-select';
import { shippingApi } from '@/features/admin/shipping/api/shipping.api';
import { ShippingSubNav } from '@/features/admin/shipping/components/ShippingSubNav';

export default function ShippingRatesSimulatorPage() {
  const [originCity, setOriginCity] = useState('Karachi');
  const [destinationCity, setDestinationCity] = useState('Lahore');
  const [weight, setWeight] = useState('1.2');
  const [length, setLength] = useState('40');
  const [width, setWidth] = useState('30');
  const [height, setHeight] = useState('20');
  const [strategy, setStrategy] = useState('BALANCED');
  const [result, setResult] = useState<Awaited<ReturnType<typeof shippingApi.quote>> | null>(null);

  const calculate = async () => {
    try {
      const res = await shippingApi.quote({
        originCity,
        destinationCity,
        actualWeightKg: Number(weight),
        lengthCm: Number(length),
        widthCm: Number(width),
        heightCm: Number(height),
        requiresCod: true,
        strategy,
      });
      setResult(res);
    } catch {
      toast.error('Failed to calculate shipping rate.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">Rate Engine & Courier Simulator</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">Volumetric weight (L×W×H / 5000), 0.5kg slabs, and weighted multi-criteria courier ranking</p>
      </div>
      <ShippingSubNav />

      <section className="admin-card space-y-4 p-5">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <input value={originCity} onChange={(e) => setOriginCity(e.target.value)} placeholder="Origin city" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          <input value={destinationCity} onChange={(e) => setDestinationCity(e.target.value)} placeholder="Destination city" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          <CustomSelect className="w-full" size="sm" value={strategy} onChange={setStrategy} options={[{ value: 'BALANCED', label: 'Balanced' }, { value: 'CHEAPEST', label: 'Cheapest' }, { value: 'FASTEST', label: 'Fastest' }, { value: 'HIGHEST_SUCCESS', label: 'Highest Success' }, { value: 'LOWEST_RTO', label: 'Lowest RTO' }]} ariaLabel="Strategy" />
          <button type="button" onClick={() => void calculate()} className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12.5px] font-medium text-white">
            <Calculator className="h-3.5 w-3.5" /> Calculate Quote
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div><label className="mb-1 block text-[11px] text-[var(--admin-text-muted)]">Actual Weight (kg)</label><input type="number" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} className="admin-tabular h-9 w-full rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" /></div>
          <div><label className="mb-1 block text-[11px] text-[var(--admin-text-muted)]">Length (cm)</label><input type="number" value={length} onChange={(e) => setLength(e.target.value)} className="admin-tabular h-9 w-full rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" /></div>
          <div><label className="mb-1 block text-[11px] text-[var(--admin-text-muted)]">Width (cm)</label><input type="number" value={width} onChange={(e) => setWidth(e.target.value)} className="admin-tabular h-9 w-full rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" /></div>
          <div><label className="mb-1 block text-[11px] text-[var(--admin-text-muted)]">Height (cm)</label><input type="number" value={height} onChange={(e) => setHeight(e.target.value)} className="admin-tabular h-9 w-full rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" /></div>
        </div>

        {result?.formulaPreview && (
          <div className="grid grid-cols-2 gap-3 rounded-2xl bg-[var(--admin-surface-secondary)] p-4 text-[13px] md:grid-cols-4">
            <div>Volumetric Weight: <b>{result.formulaPreview.volumetricWeightKg} kg</b></div>
            <div>Chargeable Weight: <b>{result.formulaPreview.chargeableWeightKg} kg</b></div>
            <div>Extra Increments: <b>{result.formulaPreview.additionalIncrements}</b></div>
            <div className="text-[#0c8f30]">Simulated Rate: <b>PKR {result.formulaPreview.totalCharge.toLocaleString()}</b></div>
          </div>
        )}
      </section>
    </div>
  );
}
