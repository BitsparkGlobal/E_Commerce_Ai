'use client';

import { Suspense, use, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { CustomersSubNav } from '@/features/admin/customers/components/CustomersSubNav';
import { toast } from 'sonner';

interface Profile360 {
  customer: {
    id: string;
    customerCode: string;
    displayName: string;
    customerType: string;
    status: string;
    primaryPhone: string | null;
    primaryEmail: string | null;
    city: string | null;
    province: string | null;
    preferredSize: string | null;
    preferredFabric: string | null;
    marketingEmailConsent: boolean;
    marketingSmsConsent: boolean;
    notes: Array<{ id: string; body: string; createdAt: string }>;
    tasks: Array<{ id: string; title: string; priority: string; status: string }>;
    activities: Array<{ id: string; eventType: string; summary: string; createdAt: string }>;
    measurements: Array<{ id: string; category: string; chestCm: number | null; waistCm: number | null; shoulderCm: number | null }>;
  };
  financials: {
    orderCount: number;
    deliveredOrders: number;
    cancelledOrders: number;
    grossMerchandise: number;
    refunds: number;
    netMerchandise: number;
    merchandiseGrossProfit: number;
    storeCreditBalance: number;
    returnCount: number;
  };
  rfm: { rfmCode: string; segment: string; rScore: number; fScore: number; mScore: number };
  orders: Array<{ id: string; orderNumber: string; orderStatus: string; grandTotal: number; createdAt: string }>;
  returns: Array<{ id: string; rmaNumber: string; status: string; netRefundAmount: number }>;
}

function Customer360Inner({ customerId }: { customerId: string }) {
  const qc = useQueryClient();
  const [noteBody, setNoteBody] = useState('');
  const [taskTitle, setTaskTitle] = useState('');
  const [chest, setChest] = useState('');
  const [waist, setWaist] = useState('');
  const [shoulder, setShoulder] = useState('');
  const [sizeRec, setSizeRec] = useState<string | null>(null);

  const { data, isLoading } = useQuery<Profile360>({
    queryKey: ['admin-customer-360', customerId],
    queryFn: async () => {
      const res = await apiClient.get(`/admin/customers/${customerId}`);
      return res.data?.data ?? res.data;
    },
  });

  const addNote = useMutation({
    mutationFn: () => apiClient.post(`/admin/customers/${customerId}/notes`, { body: noteBody }),
    onSuccess: () => { setNoteBody(''); toast.success('Note added'); qc.invalidateQueries({ queryKey: ['admin-customer-360', customerId] }); },
  });

  const addTask = useMutation({
    mutationFn: () => apiClient.post(`/admin/customers/${customerId}/tasks`, { title: taskTitle }),
    onSuccess: () => { setTaskTitle(''); toast.success('Task created'); qc.invalidateQueries({ queryKey: ['admin-customer-360', customerId] }); },
  });

  const saveMeas = useMutation({
    mutationFn: async () => {
      const res = await apiClient.post(`/admin/customers/${customerId}/measurements`, {
        category: 'T-SHIRTS',
        unit: 'CM',
        chest: chest ? Number(chest) : undefined,
        waist: waist ? Number(waist) : undefined,
        shoulder: shoulder ? Number(shoulder) : undefined,
      });
      return res.data?.data ?? res.data;
    },
    onSuccess: (res) => {
      const rec = res?.sizeRecommendation;
      setSizeRec(rec?.recommendedSize ? `Suggested size: ${rec.recommendedSize} (${rec.confidence} confidence)` : 'Insufficient measurements');
      toast.success('Measurements saved');
      qc.invalidateQueries({ queryKey: ['admin-customer-360', customerId] });
    },
  });

  if (isLoading) return <div className="p-8 text-[13px] text-[#737373]">Loading Customer 360°…</div>;
  if (!data) return <div className="p-8 text-[13px] text-[#dc2626]">Customer profile not found.</div>;

  const { customer: c, financials: f, rfm } = data;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[12px] font-mono text-[#737373]">{c.customerCode} · {c.customerType}</div>
          <h1 className="text-[24px] font-semibold text-[#171717]">{c.displayName}</h1>
          <p className="text-[13px] text-[#737373]">{c.primaryPhone ?? 'No phone'} · {c.primaryEmail ?? 'No email'} · {c.city ?? '—'}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="rounded-full bg-[#171717] px-3 py-1 text-[12px] font-medium text-white">RFM {rfm.rfmCode} · {rfm.segment}</span>
          <Link href="/admin/orders/new" className="rounded-xl border border-[#e5e5e3] bg-white px-3.5 py-1.5 text-[13px] font-medium">Create Order</Link>
        </div>
      </div>

      <CustomersSubNav />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        {[
          { label: 'Orders', value: f.orderCount },
          { label: 'Delivered', value: f.deliveredOrders },
          { label: 'Net Merch', value: `PKR ${f.netMerchandise.toLocaleString()}` },
          { label: 'Refunds', value: `PKR ${f.refunds.toLocaleString()}` },
          { label: 'Gross Profit', value: `PKR ${f.merchandiseGrossProfit.toLocaleString()}` },
          { label: 'Store Credit', value: `PKR ${f.storeCreditBalance.toLocaleString()}` },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-[#ececea] bg-white p-3.5">
            <div className="text-[11px] text-[#737373]">{k.label}</div>
            <div className="text-[16px] font-semibold text-[#171717] mt-0.5">{k.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-[#ececea] bg-white p-5 space-y-3">
          <h2 className="text-[14px] font-semibold">Notes & Follow-up Tasks</h2>
          <div className="flex gap-2">
            <input value={noteBody} onChange={(e) => setNoteBody(e.target.value)} placeholder="Add internal CRM note…" className="flex-1 rounded-xl border border-[#e5e5e3] px-3 py-1.5 text-[13px]" />
            <button onClick={() => addNote.mutate()} disabled={!noteBody.trim()} className="rounded-xl bg-[#171717] px-3.5 py-1.5 text-[12px] text-white disabled:opacity-50">Save</button>
          </div>
          <div className="flex gap-2">
            <input value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Add follow-up task…" className="flex-1 rounded-xl border border-[#e5e5e3] px-3 py-1.5 text-[13px]" />
            <button onClick={() => addTask.mutate()} disabled={!taskTitle.trim()} className="rounded-xl border border-[#171717] px-3.5 py-1.5 text-[12px] font-medium disabled:opacity-50">Add Task</button>
          </div>
          <div className="space-y-1.5 pt-1 text-[12px]">
            {c.notes.map((n) => <div key={n.id} className="rounded-lg bg-[#f9f9f7] px-3 py-2">{n.body}</div>)}
            {c.tasks.map((t) => <div key={t.id} className="rounded-lg border border-[#ececea] px-3 py-2 flex justify-between"><span>{t.title}</span><span className="text-[#737373]">{t.status}</span></div>)}
          </div>
        </div>

        <div className="rounded-2xl border border-[#ececea] bg-white p-5 space-y-3">
          <h2 className="text-[14px] font-semibold">Voluntary Measurements & Size Suggestion (cm)</h2>
          <div className="grid grid-cols-3 gap-2">
            <input value={chest} onChange={(e) => setChest(e.target.value)} type="number" placeholder="Chest cm" className="rounded-xl border border-[#e5e5e3] px-3 py-1.5 text-[13px]" />
            <input value={waist} onChange={(e) => setWaist(e.target.value)} type="number" placeholder="Waist cm" className="rounded-xl border border-[#e5e5e3] px-3 py-1.5 text-[13px]" />
            <input value={shoulder} onChange={(e) => setShoulder(e.target.value)} type="number" placeholder="Shoulder cm" className="rounded-xl border border-[#e5e5e3] px-3 py-1.5 text-[13px]" />
          </div>
          <button onClick={() => saveMeas.mutate()} className="rounded-xl bg-[#171717] px-4 py-1.5 text-[12px] font-medium text-white">Save & Recommend Size</button>
          {sizeRec && <div className="rounded-xl bg-[#f5f4f1] px-3 py-2 text-[12px] font-medium">{sizeRec}</div>}
          <p className="text-[11px] text-[#737373]">Estimates do not guarantee fit. Preferences: Size {c.preferredSize ?? '—'} · Fabric {c.preferredFabric ?? '—'}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-[#ececea] bg-white p-5">
        <h2 className="mb-3 text-[14px] font-semibold">Activity Timeline</h2>
        <div className="space-y-2 text-[12px]">
          {c.activities.length ? c.activities.map((a) => (
            <div key={a.id} className="flex justify-between border-b border-[#f2f2ef] pb-1.5">
              <span><strong>{a.eventType}</strong> — {a.summary}</span>
              <span className="text-[#737373]">{new Date(a.createdAt).toLocaleString()}</span>
            </div>
          )) : <p className="text-[#737373]">No activity recorded yet.</p>}
        </div>
      </div>
    </div>
  );
}

export default function Customer360Page({ params }: { params: Promise<{ customerId: string }> }) {
  return (
    <Suspense fallback={<div className="p-8 text-[13px] text-[#737373]">Loading…</div>}>
      <Customer360Loader params={params} />
    </Suspense>
  );
}

function Customer360Loader({ params }: { params: Promise<{ customerId: string }> }) {
  const { customerId } = use(params);
  return <Customer360Inner customerId={customerId} />;
}
