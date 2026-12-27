'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '@/services/api-client';
import { CustomersSubNav } from '@/features/admin/customers/components/CustomersSubNav';
import { ChevronLeft, ChevronRight, Download } from 'lucide-react';

interface CustomerRow {
  id: string;
  customerCode: string;
  displayName: string;
  customerType: string;
  primaryPhone: string | null;
  primaryEmail: string | null;
  city: string | null;
  status: string;
  orderCount: number;
  netPurchaseValue: number;
  storeCredit: number;
}

export default function AllCustomersPage() {
  const [search, setSearch] = useState('');
  const [customerType, setCustomerType] = useState('');
  const [page, setPage] = useState(1);
  const pageSize = 25;

  const { data, isLoading } = useQuery<{ items: CustomerRow[]; meta: { total: number } }>({
    queryKey: ['admin-customers-list', search, customerType, page],
    queryFn: async () => {
      const res = await apiClient.get('/admin/customers', {
        params: {
          search: search || undefined,
          customerType: customerType || undefined,
          page,
          limit: pageSize,
        },
      });
      return res.data?.data ?? res.data;
    },
  });

  const total = data?.meta?.total ?? data?.items?.length ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const exportParams = new URLSearchParams();
  if (search.trim()) exportParams.set('search', search.trim());
  if (customerType) exportParams.set('customerType', customerType);
  const exportHref = `/api/v1/admin/customers/export.csv${exportParams.toString() ? `?${exportParams.toString()}` : ''}`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#171717]">All Customers</h1>
          <p className="text-[13px] text-[#737373]">Permanent FRM-CUS identities, purchase totals &amp; Customer 360° access</p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search code, name, phone, email…"
            className="w-60 rounded-xl border border-[#e5e5e3] bg-white px-3 py-2 text-[13px] outline-none focus:border-[#171717]"
          />
          <a
            href={exportHref}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e5e5e3] bg-white px-3 py-2 text-[13px] font-medium text-[#171717] hover:bg-[#f5f4f1]"
          >
            <Download className="h-3.5 w-3.5" /> Export Filtered CSV
          </a>
        </div>
      </div>

      <CustomersSubNav />

      <div className="flex flex-wrap gap-1.5">
        {['', 'REGISTERED', 'GUEST', 'MANUAL', 'WHOLESALE'].map((t) => (
          <button
            key={t || 'ALL'}
            type="button"
            onClick={() => { setCustomerType(t); setPage(1); }}
            className={`cursor-pointer rounded-lg px-3 py-1 text-[12px] font-medium ${
              customerType === t ? 'bg-[#171717] text-white' : 'border border-[#ececea] bg-white text-[#666]'
            }`}
          >
            {t || 'All Types'}
          </button>
        ))}
      </div>

      <div className="overflow-x-auto rounded-2xl border border-[#ececea] bg-white p-4">
        <table className="w-full text-left text-[13px]">
          <thead className="border-b border-[#ececea] text-[12px] text-[#737373]">
            <tr>
              <th className="px-3 py-2.5">Customer ID</th>
              <th className="px-3 py-2.5">Name</th>
              <th className="px-3 py-2.5">Type</th>
              <th className="px-3 py-2.5">Phone / Email</th>
              <th className="px-3 py-2.5">City</th>
              <th className="px-3 py-2.5 text-right">Orders</th>
              <th className="px-3 py-2.5 text-right">Net Value</th>
              <th className="px-3 py-2.5 text-right">Credit</th>
              <th className="px-3 py-2.5 text-right">360°</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f2f2ef]">
            {isLoading ? (
              <tr><td colSpan={9} className="py-8 text-center text-[#737373]">Loading customers…</td></tr>
            ) : !data?.items?.length ? (
              <tr><td colSpan={9} className="py-8 text-center text-[#737373]">No customers found. Click &ldquo;+ Add Customer&rdquo; to create one.</td></tr>
            ) : (
              data.items.map((c) => (
                <tr key={c.id} className="hover:bg-[#fafaf8]">
                  <td className="px-3 py-2.5 font-mono text-[12px] text-[#555]">{c.customerCode}</td>
                  <td className="px-3 py-2.5 font-medium text-[#171717]">{c.displayName}</td>
                  <td className="px-3 py-2.5"><span className="rounded-full bg-[#f5f4f1] px-2.5 py-0.5 text-[11px] font-medium">{c.customerType}</span></td>
                  <td className="px-3 py-2.5 text-[12px] text-[#555]">{c.primaryPhone ?? '—'}<br />{c.primaryEmail ?? ''}</td>
                  <td className="px-3 py-2.5">{c.city ?? '—'}</td>
                  <td className="px-3 py-2.5 text-right">{c.orderCount}</td>
                  <td className="px-3 py-2.5 text-right font-medium">PKR {c.netPurchaseValue.toLocaleString()}</td>
                  <td className="px-3 py-2.5 text-right">PKR {c.storeCredit.toLocaleString()}</td>
                  <td className="px-3 py-2.5 text-right">
                    <Link href={`/admin/customers/${c.id}`} className="rounded-lg bg-[#171717] px-2.5 py-1 text-[11px] font-medium text-white">
                      Open 360°
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {total > 0 && (
          <div className="mt-4 flex items-center justify-between border-t border-[#ececea] pt-3 text-[12px] text-[#666]">
            <span>{total} total customers · Page {page} / {totalPages}</span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#e5e5e3] disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[#e5e5e3] disabled:opacity-40"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
