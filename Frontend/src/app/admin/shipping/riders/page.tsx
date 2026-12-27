'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Users } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import { shipKeys, shippingApi } from '@/features/admin/shipping/api/shipping.api';
import { ShippingSubNav } from '@/features/admin/shipping/components/ShippingSubNav';

export default function RidersFleetPage() {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [vehicle, setVehicle] = useState('MOTORBIKE');
  const [zone, setZone] = useState('');

  const { data: riders = [] } = useQuery({ queryKey: shipKeys.riders(), queryFn: shippingApi.listRiders });

  const add = async () => {
    if (!name.trim() || !phone.trim()) return;
    await shippingApi.createRider({ name, phone, vehicleType: vehicle, zone });
    setName(''); setPhone(''); setZone('');
    toast.success('Rider added.');
    await qc.invalidateQueries({ queryKey: shipKeys.riders() });
  };

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">Internal Riders Fleet</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">Manage in-house delivery riders, zones, parcel limits & COD cash caps</p>
      </div>
      <ShippingSubNav />
      <section className="admin-card grid grid-cols-1 gap-2.5 p-5 md:grid-cols-5">
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Rider name" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
        <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
        <CustomSelect className="w-full" size="sm" value={vehicle} onChange={setVehicle} options={[{ value: 'MOTORBIKE', label: 'Motorbike' }, { value: 'VAN', label: 'Van' }, { value: 'CAR', label: 'Car' }]} ariaLabel="Vehicle" />
        <input value={zone} onChange={(e) => setZone(e.target.value)} placeholder="Zone (e.g. Clifton)" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
        <button type="button" onClick={() => void add()} className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white"><Plus className="h-3.5 w-3.5" /> Add Rider</button>
      </section>
      <section className="admin-card p-5">
        {riders.length === 0 ? (
          <EmptyState icon={<Users className="h-5 w-5" />} title="No internal riders added yet" description="Add local delivery riders above for same-day city fulfillment." />
        ) : (
          <div className="divide-y divide-[var(--admin-divider)] text-[13px]">
            {riders.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-2.5">
                <div><b>{r.name}</b> · {r.phone} · {r.vehicleType} {r.zone ? `(${r.zone})` : ''}</div>
                <StatusBadge label={`Max ${r.maxParcels} parcels`} tone="blue" />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
