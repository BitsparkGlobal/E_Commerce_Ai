'use client';

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { CustomersSubNav } from '@/features/admin/customers/components/CustomersSubNav';

interface CohortData {
  status: 'READY' | 'INSUFFICIENT_DATA';
  cohorts: Array<{
    cohort: string;
    size: number;
    retention: Array<{ monthOffset: number; active: number; pct: number }>;
  }>;
}

export default function CustomerCohortsPage() {
  const { data, isLoading, isError, refetch } = useQuery<CohortData>({
    queryKey: ['admin-customers-cohorts'],
    queryFn: async () => {
      const res = await apiClient.get('/admin/customers/cohorts');
      return res.data?.data ?? res.data;
    },
  });

  // Dynamic sorted union of all observed month offsets (never hardcoded to 0..5).
  const offsets = useMemo(() => {
    const set = new Set<number>();
    for (const row of data?.cohorts ?? []) {
      for (const cell of row.retention ?? []) {
        set.add(cell.monthOffset);
      }
    }
    return Array.from(set).sort((a, b) => a - b);
  }, [data]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#171717]">Cohort Retention Heatmap</h1>
        <p className="text-[13px] text-[#737373]">Monthly acquisition cohorts computed strictly from real non-cancelled orders</p>
      </div>
      <CustomersSubNav />

      <div className="overflow-x-auto rounded-2xl border border-[#ececea] bg-white p-5">
        {isLoading ? (
          <p className="py-8 text-center text-[13px] text-[#737373]">Computing cohorts…</p>
        ) : isError ? (
          <div className="space-y-2 py-8 text-center text-[13px] text-[#b91c1c]">
            <p>Could not load cohort retention data.</p>
            <button type="button" onClick={() => void refetch()} className="rounded-full bg-[#171717] px-4 py-1.5 text-[12px] font-medium text-white">
              Retry
            </button>
          </div>
        ) : !data?.cohorts?.length ? (
          <div className="space-y-1 py-10 text-center">
            <div className="text-[14px] font-semibold text-[#171717]">INSUFFICIENT_DATA</div>
            <p className="text-[13px] text-[#737373]">No completed orders exist yet. Cohort retention heatmaps populate automatically once orders arrive.</p>
          </div>
        ) : (
          <table className="w-full text-center text-[12px]">
            <thead className="border-b border-[#ececea] text-[#737373]">
              <tr>
                <th className="px-3 py-2 text-left">Cohort</th>
                <th className="px-3 py-2">Size</th>
                {offsets.map((m) => (
                  <th key={m} className="px-3 py-2">M+{m}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.cohorts.map((row) => {
                const cellMap = new Map(row.retention.map((c) => [c.monthOffset, c]));
                return (
                  <tr key={row.cohort} className="border-b border-[#f2f2ef]">
                    <td className="px-3 py-2 text-left font-medium">{row.cohort}</td>
                    <td className="px-3 py-2 font-semibold">{row.size}</td>
                    {offsets.map((m) => {
                      const cell = cellMap.get(m);
                      if (!cell) {
                        return (
                          <td key={m} className="bg-[#f8f8f6] px-3 py-2 text-[#a3a3a3]" title="Not yet observed / missing">
                            —
                          </td>
                        );
                      }
                      const bg =
                        cell.pct >= 60
                          ? 'bg-[#15803d] text-white'
                          : cell.pct >= 30
                            ? 'bg-[#bbf7d0] text-[#14532d]'
                            : cell.pct > 0
                              ? 'bg-[#f0fdf4] text-[#166534]'
                              : 'bg-[#fafaf8] text-[#737373]';
                      return (
                        <td key={m} className={`px-3 py-2 font-medium ${bg}`}>
                          {cell.pct}%
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
