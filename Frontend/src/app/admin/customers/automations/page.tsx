'use client';

import { useState } from 'react';
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { CustomersSubNav } from '@/features/admin/customers/components/CustomersSubNav';
import { toast } from 'sonner';

interface AutomationRule {
  id: string;
  name: string;
  triggerEvent: string;
  actionType: string;
  isActive: boolean;
  executions: Array<{ id: string; status: string; resultSummary: string | null; createdAt: string }>;
}

const TRIGGERS = [
  'customer.registered',
  'order.delivered',
  'customer.became_vip',
  'customer.inactive_90d',
  'return.completed',
  'store_credit.issued',
];

const ACTIONS = ['ADD_TAG', 'CREATE_TASK', 'SEND_EMAIL', 'NOTIFY_ADMIN'];

export default function CustomerAutomationsPage() {
  const qc = useQueryClient();
  const [name, setName] = useState('VIP Follow-Up Flow');
  const [triggerEvent, setTriggerEvent] = useState('customer.became_vip');
  const [actionType, setActionType] = useState('SEND_EMAIL');

  const nodes: Node[] = [
    { id: '1', position: { x: 40, y: 80 }, data: { label: `Trigger: ${triggerEvent}` }, style: { background: '#171717', color: '#fff', borderRadius: 12, padding: 8, fontSize: 12 } },
    { id: '2', position: { x: 280, y: 80 }, data: { label: actionType === 'SEND_EMAIL' ? 'Check: Marketing Consent' : 'Check: Org & Active' }, style: { background: '#f5f4f1', border: '1px solid #d4d4d4', borderRadius: 12, padding: 8, fontSize: 12 } },
    { id: '3', position: { x: 520, y: 80 }, data: { label: `Action: ${actionType}` }, style: { background: '#ffffff', border: '1px solid #171717', borderRadius: 12, padding: 8, fontSize: 12 } },
    { id: '4', position: { x: 740, y: 80 }, data: { label: 'End (Audited)' }, style: { background: '#ecfdf5', border: '1px solid #15803d', color: '#15803d', borderRadius: 12, padding: 8, fontSize: 12 } },
  ];

  const edges: Edge[] = [
    { id: 'e1-2', source: '1', target: '2', animated: true },
    { id: 'e2-3', source: '2', target: '3', animated: true },
    { id: 'e3-4', source: '3', target: '4' },
  ];

  const { data, isLoading } = useQuery<AutomationRule[]>({
    queryKey: ['admin-crm-automations'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/customers/automations');
      return res.data?.data ?? res.data;
    },
  });

  const save = useMutation({
    mutationFn: () =>
      apiClient.post('/admin/customers/automations', {
        name,
        triggerEvent,
        actionType,
        graphJson: { nodes, edges },
        isActive: false,
      }),
    onSuccess: () => {
      toast.success('Automation workflow saved as draft');
      qc.invalidateQueries({ queryKey: ['admin-crm-automations'] });
    },
    onError: () => toast.error('Could not save automation rule'),
  });

  const toggle = useMutation({
    mutationFn: (id: string) => apiClient.post(`/admin/customers/automations/${id}/toggle`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-crm-automations'] }),
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#171717]">Customer Automation Builder</h1>
        <p className="text-[13px] text-[#737373]">Visual @xyflow/react workflow designer with consent checks & idempotent execution</p>
      </div>
      <CustomersSubNav />

      <div className="rounded-2xl border border-[#ececea] bg-white p-4 space-y-3">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-4">
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Workflow name" className="rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
          <div className="flex flex-wrap gap-1 items-center sm:col-span-2">
            {TRIGGERS.slice(0, 3).map((t) => (
              <button key={t} type="button" onClick={() => setTriggerEvent(t)} className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${triggerEvent === t ? 'bg-[#171717] text-white' : 'border border-[#e5e5e3]'}`}>
                {t}
              </button>
            ))}
          </div>
          <button onClick={() => save.mutate()} disabled={!name.trim() || save.isPending} className="rounded-xl bg-[#171717] px-4 py-2 text-[13px] font-medium text-white disabled:opacity-50">
            Save Workflow
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {ACTIONS.map((a) => (
            <button key={a} type="button" onClick={() => setActionType(a)} className={`rounded-lg px-2.5 py-1 text-[11px] font-medium ${actionType === a ? 'bg-[#15803d] text-white' : 'bg-[#f5f4f1] text-[#333]'}`}>
              Action: {a}
            </button>
          ))}
        </div>
        <div className="h-[260px] w-full overflow-hidden rounded-xl border border-[#ececea] bg-[#fafaf8]">
          <ReactFlow nodes={nodes} edges={edges} fitView>
            <Background />
            <Controls />
            <MiniMap />
          </ReactFlow>
        </div>
      </div>

      <div className="rounded-2xl border border-[#ececea] bg-white p-4 space-y-2">
        <h2 className="text-[14px] font-semibold">Saved Workflows</h2>
        {isLoading ? (
          <p className="text-[13px] text-[#737373]">Loading workflows…</p>
        ) : !data?.length ? (
          <p className="text-[13px] text-[#737373]">No saved workflows yet.</p>
        ) : (
          data.map((r) => (
            <div key={r.id} className="flex items-center justify-between rounded-xl border border-[#ececea] px-4 py-3 text-[13px]">
              <div>
                <div className="font-medium text-[#171717]">{r.name}</div>
                <div className="text-[12px] text-[#737373]">{r.triggerEvent} → {r.actionType} · {r.executions.length} execution(s)</div>
              </div>
              <button onClick={() => toggle.mutate(r.id)} className={`rounded-lg px-3 py-1 text-[11px] font-medium ${r.isActive ? 'bg-[#15803d] text-white' : 'bg-[#f5f4f1] text-[#171717]'}`}>
                {r.isActive ? 'Active' : 'Draft — Activate'}
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
