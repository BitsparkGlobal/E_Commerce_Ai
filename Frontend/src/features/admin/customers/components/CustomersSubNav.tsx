'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/admin/customers', label: 'Dashboard' },
  { href: '/admin/customers/all', label: 'All Customers' },
  { href: '/admin/customers/new', label: '+ Add Customer' },
  { href: '/admin/customers/segments', label: 'Segments' },
  { href: '/admin/customers/rfm', label: 'RFM Analysis' },
  { href: '/admin/customers/cohorts', label: 'Cohorts' },
  { href: '/admin/customers/duplicates', label: 'Duplicates & Merge' },
  { href: '/admin/customers/automations', label: 'Automations' },
  { href: '/admin/customers/import', label: 'Import CSV' },
  { href: '/admin/customers/reconciliation', label: 'Reconciliation' },
  { href: '/admin/customers/intelligence', label: 'AI Insights' },
];

export function CustomersSubNav() {
  const pathname = usePathname();
  return (
    <div className="mb-5 flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#ececea] bg-white p-1.5 shadow-[0_1px_2px_rgba(16,16,16,0.03)]">
      {TABS.map((t) => {
        const active =
          t.href === '/admin/customers'
            ? pathname === '/admin/customers'
            : pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            className={`rounded-xl px-3.5 py-1.5 text-[13px] font-medium transition-colors ${
              active
                ? 'bg-[#171717] text-white'
                : 'text-[#666666] hover:bg-[#f5f4f1] hover:text-[#171717]'
            }`}
          >
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
