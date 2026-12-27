'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import { shipKeys, shippingApi } from '@/features/admin/shipping/api/shipping.api';
import { ShippingSubNav } from '@/features/admin/shipping/components/ShippingSubNav';

export default function CouriersPage() {
  const qc = useQueryClient();
  const [providerCode, setProviderCode] = useState('TCS');
  const [accountName, setAccountName] = useState('');
  const [mode, setMode] = useState('MANUAL');
  const [originCity, setOriginCity] = useState('Karachi');

  const { data: providers = [] } = useQuery({ queryKey: shipKeys.providers(), queryFn: shippingApi.listProviders });
  const { data: accounts = [] } = useQuery({ queryKey: shipKeys.couriers(), queryFn: shippingApi.listCouriers });

  const save = async () => {
    if (!accountName.trim()) {
      toast.error('Enter an account name.');
      return;
    }
    await shippingApi.upsertCourier({ providerCode, accountName, connectionMode: mode, originCity });
    setAccountName('');
    toast.success('Courier account saved.');
    await qc.invalidateQueries({ queryKey: shipKeys.all });
  };

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">Pakistani Multi-Courier Accounts</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">
          TCS, Leopards, PostEx, M&P, Trax, BlueEX, Call Courier, Pakistan Post, Internal Riders & Custom adapters
        </p>
      </div>
      <ShippingSubNav />

      <section className="admin-card space-y-3 p-5">
        <h2 className="text-[15px] font-medium">Add Courier Account (No Live Charges)</h2>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-5">
          <CustomSelect className="w-full" size="sm" value={providerCode} onChange={setProviderCode} options={providers.map((p) => ({ value: p.providerCode, label: p.name }))} ariaLabel="Provider" />
          <input value={accountName} onChange={(e) => setAccountName(e.target.value)} placeholder="Account name (e.g. TCS Karachi)" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          <CustomSelect className="w-full" size="sm" value={mode} onChange={setMode} options={[{ value: 'MANUAL', label: 'Manual Workflow' }, { value: 'SANDBOX', label: 'Sandbox' }, { value: 'TEST_ADAPTER', label: 'Test Adapter' }]} ariaLabel="Mode" />
          <input value={originCity} onChange={(e) => setOriginCity(e.target.value)} placeholder="Origin city" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          <button type="button" onClick={() => void save()} className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white">
            <Plus className="h-3.5 w-3.5" /> Add Account
          </button>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {providers.map((p) => {
          const linked = accounts.filter((a) => a.providerCode === p.providerCode);
          return (
            <div key={p.providerCode} className="admin-card space-y-2 p-5">
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-[15px] font-medium">{p.name}</h3>
                  <div className="font-mono text-[11px] text-[var(--admin-text-muted)]">{p.providerCode} · Priority: {p.priority}</div>
                </div>
                <StatusBadge label={linked.length > 0 ? `${linked.length} Account(s)` : 'Ready'} tone={linked.length > 0 ? 'green' : 'neutral'} />
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {p.codSupported && <StatusBadge label="COD" tone="blue" />}
                {p.trackingSupported && <StatusBadge label="Tracking" tone="purple" />}
                <span className="inline-flex items-center gap-1 text-[var(--admin-text-muted)]"><ShieldCheck className="h-3 w-3" /> Credentials server-side only</span>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
