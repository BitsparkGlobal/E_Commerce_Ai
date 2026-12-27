'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiClient } from '@/services/api-client';
import { CustomersSubNav } from '@/features/admin/customers/components/CustomersSubNav';
import { toast } from 'sonner';

export default function NewCustomerPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    customerType: 'MANUAL',
    primaryPhone: '',
    primaryEmail: '',
    city: 'Karachi',
    province: 'Sindh',
    preferredSize: '',
    preferredCategory: '',
    preferredFabric: '',
    preferredPayment: 'COD',
    marketingEmailConsent: false,
    marketingSmsConsent: false,
  });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiClient.post('/admin/customers', form);
      const created = res.data?.data ?? res.data;
      toast.success(`Customer created: ${created.customerCode}`);
      router.push(`/admin/customers/${created.id}`);
    } catch {
      toast.error('Failed to create customer profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-[22px] font-semibold text-[#171717]">Add Customer</h1>
        <p className="text-[13px] text-[#737373]">Assigns a permanent organization-scoped FRM-CUS ID</p>
      </div>
      <CustomersSubNav />

      <form onSubmit={submit} className="max-w-3xl rounded-2xl border border-[#ececea] bg-white p-6 space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="text-[12px] font-medium text-[#555]">First Name *</label>
            <input required value={form.firstName} onChange={(e) => setForm({ ...form, firstName: e.target.value })} className="mt-1 w-full rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
          </div>
          <div>
            <label className="text-[12px] font-medium text-[#555]">Last Name</label>
            <input value={form.lastName} onChange={(e) => setForm({ ...form, lastName: e.target.value })} className="mt-1 w-full rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
          </div>
          <div>
            <label className="text-[12px] font-medium text-[#555]">Phone (Pakistan default)</label>
            <input value={form.primaryPhone} onChange={(e) => setForm({ ...form, primaryPhone: e.target.value })} placeholder="03001234567" className="mt-1 w-full rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
          </div>
          <div>
            <label className="text-[12px] font-medium text-[#555]">Email</label>
            <input type="email" value={form.primaryEmail} onChange={(e) => setForm({ ...form, primaryEmail: e.target.value })} placeholder="customer@example.com" className="mt-1 w-full rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
          </div>
          <div>
            <label className="text-[12px] font-medium text-[#555]">City</label>
            <input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className="mt-1 w-full rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
          </div>
          <div>
            <label className="text-[12px] font-medium text-[#555]">Province</label>
            <input value={form.province} onChange={(e) => setForm({ ...form, province: e.target.value })} className="mt-1 w-full rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
          </div>
          <div>
            <label className="text-[12px] font-medium text-[#555]">Preferred Size</label>
            <input value={form.preferredSize} onChange={(e) => setForm({ ...form, preferredSize: e.target.value })} placeholder="e.g. L" className="mt-1 w-full rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
          </div>
          <div>
            <label className="text-[12px] font-medium text-[#555]">Preferred Fabric</label>
            <input value={form.preferredFabric} onChange={(e) => setForm({ ...form, preferredFabric: e.target.value })} placeholder="e.g. Cotton" className="mt-1 w-full rounded-xl border border-[#e5e5e3] px-3 py-2 text-[13px]" />
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {['MANUAL', 'REGISTERED', 'GUEST', 'RETAIL', 'WHOLESALE', 'CORPORATE'].map((t) => (
            <button
              type="button"
              key={t}
              onClick={() => setForm({ ...form, customerType: t })}
              className={`rounded-lg px-3 py-1 text-[12px] font-medium ${form.customerType === t ? 'bg-[#171717] text-white' : 'border border-[#e5e5e3]'}`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-6 text-[13px]">
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.marketingEmailConsent} onChange={(e) => setForm({ ...form, marketingEmailConsent: e.target.checked })} /> Marketing Email Consent</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={form.marketingSmsConsent} onChange={(e) => setForm({ ...form, marketingSmsConsent: e.target.checked })} /> Marketing SMS Consent</label>
        </div>

        <button type="submit" disabled={saving} className="rounded-xl bg-[#171717] px-6 py-2.5 text-[13px] font-medium text-white hover:bg-black disabled:opacity-50">
          {saving ? 'Saving…' : 'Create Customer Profile'}
        </button>
      </form>
    </div>
  );
}
