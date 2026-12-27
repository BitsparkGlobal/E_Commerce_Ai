'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { PackageCheck, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { CustomSelect } from '@/components/ui/custom-select';
import { inventoryEnterpriseApi, invKeys } from '@/features/admin/inventory/api/inventory.api';
import { InventorySubNav } from '@/features/admin/inventory/components/InventorySubNav';
import { catalogApi } from '@/features/admin/catalog/api/catalog.api';

export default function InventoryReceivingPage() {
  const qc = useQueryClient();
  const [whId, setWhId] = useState('');
  const [supplier, setSupplier] = useState('');
  const [poRef, setPoRef] = useState('');
  const [variantId, setVariantId] = useState('');
  const [recvQty, setRecvQty] = useState('25');
  const [acceptQty, setAcceptQty] = useState('25');
  const [dmgQty, setDmgQty] = useState('0');
  const [unitCost, setUnitCost] = useState('2000');

  const { data: warehouses = [] } = useQuery({ queryKey: invKeys.warehouses(), queryFn: inventoryEnterpriseApi.listWarehouses });
  const { data: variants = [] } = useQuery({ queryKey: ['admin', 'catalog', 'variants', 'all'], queryFn: catalogApi.listVariants });
  const { data: receipts = [] } = useQuery({ queryKey: invKeys.receiving(), queryFn: inventoryEnterpriseApi.listReceipts });

  const createGrn = async () => {
    const w = whId || warehouses[0]?.id;
    if (!w || !variantId) {
      toast.error('Select warehouse and SKU.');
      return;
    }
    await inventoryEnterpriseApi.createReceipt({
      warehouseId: w,
      supplierName: supplier || 'Direct Supplier',
      poReference: poRef || undefined,
      lines: [{
        variantId,
        receivedQty: Number(recvQty),
        acceptedQty: Number(acceptQty),
        damagedQty: Number(dmgQty),
        unitCost: Number(unitCost),
      }],
    });
    toast.success('GRN created in INSPECTION stage.');
    await qc.invalidateQueries({ queryKey: invKeys.all });
  };

  return (
    <div className="space-y-5">
      <div className="pt-1">
        <h1 className="text-[28px] font-medium tracking-[-0.025em]">Goods Receiving (GRN)</h1>
        <p className="text-[12.5px] text-[var(--admin-text-muted)]">
          Phase 4.6 · Receive stock, inspect quality (accepted / quarantined / damaged), and post FIFO cost layers
        </p>
      </div>

      <InventorySubNav />

      <section className="admin-card space-y-3 p-5">
        <h2 className="text-[15px] font-medium">New Goods Received Note</h2>
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-4">
          <CustomSelect className="w-full" size="sm" value={whId || warehouses[0]?.id || ''} onChange={setWhId} options={warehouses.map((w) => ({ value: w.id, label: `${w.name} (${w.code})` }))} ariaLabel="Warehouse" />
          <input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Supplier name" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          <input value={poRef} onChange={(e) => setPoRef(e.target.value)} placeholder="PO Reference (optional)" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          <CustomSelect className="w-full" size="sm" value={variantId} onChange={setVariantId} placeholder="Select SKU" options={variants.slice(0, 100).map((v) => ({ value: v.id, label: `${v.sku} · ${v.title}` }))} ariaLabel="SKU" />
        </div>
        <div className="grid grid-cols-2 gap-2.5 md:grid-cols-5">
          <input type="number" value={recvQty} onChange={(e) => setRecvQty(e.target.value)} placeholder="Received" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          <input type="number" value={acceptQty} onChange={(e) => setAcceptQty(e.target.value)} placeholder="Accepted" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          <input type="number" value={dmgQty} onChange={(e) => setDmgQty(e.target.value)} placeholder="Damaged" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          <input type="number" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} placeholder="Unit Cost" className="h-9 rounded-[10px] border border-[var(--admin-border)] px-3 text-[12.5px]" />
          <button type="button" onClick={() => void createGrn()} className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12px] font-medium text-white">
            <Plus className="h-3.5 w-3.5" /> Create GRN
          </button>
        </div>
      </section>

      <section className="admin-card p-5">
        {receipts.length === 0 ? (
          <EmptyState icon={<PackageCheck className="h-5 w-5" />} title="No GRNs yet" description="Create a Goods Received Note above to receive supplier or factory stock." />
        ) : (
          <div className="space-y-3">
            {receipts.map((g) => (
              <div key={g.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] p-4">
                <div>
                  <div className="font-mono text-[13px] font-semibold">{g.grnNumber} · {g.warehouse.code}</div>
                  <div className="text-[12px] text-[var(--admin-text-muted)]">
                    {g.supplierName ?? 'Direct'} {g.poReference ? `· PO: ${g.poReference}` : ''} · {g.lines.length} line(s)
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge label={g.status} tone={g.status === 'COMPLETED' ? 'green' : 'yellow'} />
                  {g.status !== 'COMPLETED' && (
                    <button type="button" onClick={async () => { await inventoryEnterpriseApi.postReceipt(g.id); toast.success('GRN posted to stock & cost layers'); void qc.invalidateQueries({ queryKey: invKeys.all }); }} className="cursor-pointer rounded-full bg-[#10b83f] px-3.5 py-1 text-[11.5px] font-medium text-white">
                      Post to Stock
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
