'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { auraApi } from '@/features/aura/api/aura.api';
import { AuraSubNav } from '@/features/aura/components/AuraSubNav';

export default function AuraMemoryPage() {
  const qc = useQueryClient();
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');

  const { data } = useQuery({ queryKey: ['aura-memory'], queryFn: auraApi.listMemory });
  const save = useMutation({
    mutationFn: () => auraApi.saveMemory(key, value),
    onSuccess: () => {
      toast.success('Preference saved.');
      setKey('');
      setValue('');
      void qc.invalidateQueries({ queryKey: ['aura-memory'] });
    },
  });
  const del = useMutation({
    mutationFn: (id: string) => auraApi.deleteMemory(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['aura-memory'] }),
  });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#17171a]">Private Memory Management</h1>
        <p className="text-[13px] text-[#64748b]">Scoped strictly to your authenticated account and organization.</p>
      </div>
      <AuraSubNav />
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (key.trim() && value.trim()) save.mutate();
        }}
        className="grid gap-3 rounded-2xl border border-black/6 bg-white p-4 shadow-sm sm:grid-cols-3"
      >
        <input value={key} onChange={(e) => setKey(e.target.value)} placeholder="Preference key (e.g., report_currency)" className="rounded-xl border border-black/10 px-3 py-2 text-[13px]" />
        <input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Value (e.g., Always show PKR)" className="rounded-xl border border-black/10 px-3 py-2 text-[13px]" />
        <button type="submit" className="h-9 cursor-pointer rounded-full bg-[#202024] px-5 text-[12px] font-medium text-white">Save Memory</button>
      </form>
      <div className="space-y-2">
        {(data?.items ?? []).length === 0 ? (
          <div className="rounded-2xl border border-black/6 bg-white p-5 text-[13px] text-[#64748b]">No private memories saved yet.</div>
        ) : (
          (data?.items ?? []).map((m) => (
            <div key={m.id} className="flex items-center justify-between rounded-2xl border border-black/6 bg-white px-5 py-3.5 shadow-sm">
              <div>
                <p className="font-mono text-[12px] font-semibold text-[#17171a]">{m.key}</p>
                <p className="text-[13px] text-[#475569]">{m.value}</p>
              </div>
              <button type="button" onClick={() => del.mutate(m.id)} className="h-8 w-8 cursor-pointer rounded-full text-[#64748b] hover:bg-red-50 hover:text-red-600">
                <Trash2 className="mx-auto h-4 w-4" />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
