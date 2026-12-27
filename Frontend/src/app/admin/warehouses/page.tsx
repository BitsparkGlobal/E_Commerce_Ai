'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { Grid3X3, Plus, Warehouse } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import { inventoryEnterpriseApi, invKeys } from '@/features/admin/inventory/api/inventory.api';
import { InventorySubNav } from '@/features/admin/inventory/components/InventorySubNav';

export default function WarehousesPage() {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [city, setCity] = useState('Lahore');
  const [type, setType] = useState('DISTRIBUTION_CENTER');
  const [capacity, setCapacity] = useState('15000');

  const [selectedWhId, setSelectedWhId] = useState('');
  const [zone, setZone] = useState('A');
  const [aisle, setAisle] = useState('01');
  const [racks, setRacks] = useState('2');
  const [shelves, setShelves] = useState('3');
  const [bins, setBins] = useState('4');

  const { data: warehouses = [] } = useQuery({
    queryKey: invKeys.warehouses(),
    queryFn: inventoryEnterpriseApi.listWarehouses,
  });

  const activeWhId = selectedWhId || warehouses[0]?.id || '';
  const { data: locations = [] } = useQuery({
    queryKey: invKeys.locations(activeWhId),
    queryFn: () => inventoryEnterpriseApi.listLocations(activeWhId),
    enabled: Boolean(activeWhId),
  });

  const createWarehouse = async () => {
    if (!name.trim() || !code.trim()) {
      toast.error('Enter warehouse name and code.');
      return;
    }
    await inventoryEnterpriseApi.upsertWarehouse({
      name,
      code,
      city,
      warehouseType: type,
      capacityUnits: Number(capacity) || 10000,
    });
    setName('');
    setCode('');
    toast.success('Warehouse saved.');
    await qc.invalidateQueries({ queryKey: invKeys.all });
  };

  const generateBins = async () => {
    if (!activeWhId) return;
    const res = (await inventoryEnterpriseApi.bulkCreateLocations(activeWhId, {
      zone,
      aisle,
      rackCount: Number(racks),
      shelfCount: Number(shelves),
      binCount: Number(bins),
      locationType: 'STORAGE',
      capacityUnits: 250,
    })) as { count: number };
    toast.success(`Generated ${res.count} storage bin locations.`);
    await qc.invalidateQueries({ queryKey: invKeys.locations(activeWhId) });
  };

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">Warehouse Management (M06)</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">
          Phase 4.4 · Multi-warehouse setup, capacity tracking, Zone → Aisle → Rack → Shelf → Bin hierarchy
        </p>
      </div>

      <InventorySubNav />

      <section className="admin-card space-y-3 p-5">
        <h2 className="text-[15px] font-medium">Add / Update Warehouse</h2>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-6">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Warehouse name (e.g. Lahore Hub)" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px] md:col-span-2" />
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Code (LHR-DC)" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 font-mono text-[12px] uppercase" />
          <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          <CustomSelect className="w-full" size="sm" value={type} onChange={setType} options={[{ value: 'MAIN_WAREHOUSE', label: 'Main Warehouse' }, { value: 'DISTRIBUTION_CENTER', label: 'Distribution Center' }, { value: 'RETAIL_STORE', label: 'Retail Store' }, { value: 'FULFILLMENT_CENTER', label: 'Fulfillment Center' }, { value: 'RETURNS_CENTER', label: 'Returns Center' }]} ariaLabel="Warehouse type" />
          <button type="button" onClick={() => void createWarehouse()} className="inline-flex h-9 cursor-pointer items-center justify-center gap-1 rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white">
            <Plus className="h-3.5 w-3.5" /> Save
          </button>
        </div>
        <div className="max-w-[200px]">
          <input type="number" value={capacity} onChange={(e) => setCapacity(e.target.value)} placeholder="Capacity (units)" className="h-8 w-full rounded-[10px] border border-[var(--admin-border)] px-3 text-[12px]" />
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {warehouses.map((w) => (
          <div
            key={w.id}
            onClick={() => setSelectedWhId(w.id)}
            className={`admin-card cursor-pointer space-y-3 p-5 transition ${activeWhId === w.id ? 'ring-2 ring-[#202024]' : 'hover:shadow-md'}`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--admin-surface-secondary)]">
                  <Warehouse className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-[15px] font-medium">{w.name}</h3>
                  <p className="font-mono text-[11px] text-[var(--admin-text-muted)]">{w.code} · {w.city ?? '—'}</p>
                </div>
              </div>
              <StatusBadge label={w.isDefault ? 'Default' : w.warehouseType.replace(/_/g, ' ')} tone={w.isDefault ? 'green' : 'blue'} />
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-[12px]">
              <div className="rounded-xl bg-[var(--admin-surface-secondary)] p-2">
                <div className="text-[10.5px] text-[var(--admin-text-muted)]">Units</div>
                <div className="admin-tabular font-semibold">{w.totalUnits.toLocaleString()}</div>
              </div>
              <div className="rounded-xl bg-[var(--admin-surface-secondary)] p-2">
                <div className="text-[10.5px] text-[var(--admin-text-muted)]">SKUs</div>
                <div className="admin-tabular font-semibold">{w.skuCount}</div>
              </div>
              <div className="rounded-xl bg-[var(--admin-surface-secondary)] p-2">
                <div className="text-[10.5px] text-[var(--admin-text-muted)]">Bins</div>
                <div className="admin-tabular font-semibold">{w.locationCount}</div>
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex justify-between text-[11px] text-[var(--admin-text-muted)]">
                <span>Capacity Utilization</span>
                <span className="admin-tabular">{w.utilizationPct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--admin-surface-secondary)]">
                <div className="h-full rounded-full bg-[#2878ff]" style={{ width: `${Math.min(100, w.utilizationPct)}%` }} />
              </div>
            </div>
            <Link
              href={`/admin/warehouses/${w.id}/layout`}
              onClick={(e) => e.stopPropagation()}
              className="inline-flex h-8 w-full items-center justify-center rounded-full border border-[var(--admin-border)] bg-white text-[12px] font-medium hover:bg-[var(--admin-surface-secondary)]"
            >
              Open 2D Layout Designer
            </Link>
          </div>
        ))}
      </section>

      {activeWhId && (
        <section className="admin-card space-y-4 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Grid3X3 className="h-4 w-4 text-[#2878ff]" />
              <h2 className="text-[15px] font-medium">Bulk Bin Generator & 2D Location Grid ({locations.length} bins)</h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-6">
            <input value={zone} onChange={(e) => setZone(e.target.value)} placeholder="Zone (A)" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12px]" />
            <input value={aisle} onChange={(e) => setAisle(e.target.value)} placeholder="Aisle (01)" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12px]" />
            <input type="number" value={racks} onChange={(e) => setRacks(e.target.value)} placeholder="Racks" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12px]" />
            <input type="number" value={shelves} onChange={(e) => setShelves(e.target.value)} placeholder="Shelves" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12px]" />
            <input type="number" value={bins} onChange={(e) => setBins(e.target.value)} placeholder="Bins" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12px]" />
            <button type="button" onClick={() => void generateBins()} className="h-9 cursor-pointer rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white">Generate Bins</button>
          </div>

          {locations.length > 0 && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
              {locations.slice(0, 48).map((loc) => (
                <div key={loc.id} className="rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)] p-2 text-center">
                  <div className="truncate font-mono text-[10.5px] font-semibold">{loc.zone}-{loc.aisle}-{loc.rack}-{loc.shelf}-{loc.bin}</div>
                  <div className="text-[10px] text-[var(--admin-text-muted)]">{loc.locationType}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
