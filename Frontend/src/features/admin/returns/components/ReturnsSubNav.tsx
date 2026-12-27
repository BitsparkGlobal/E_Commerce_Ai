'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/admin/returns', label: 'Dashboard' },
  { href: '/admin/returns/all', label: 'All Returns' },
  { href: '/admin/returns/exchanges', label: 'Exchanges' },
  { href: '/admin/returns/refunds', label: 'Refunds' },
  { href: '/admin/returns/store-credit', label: 'Store Credit' },
  { href: '/admin/returns/policies', label: 'Policies' },
  { href: '/returns/track', label: 'Track Return ↗' },
];

export function ReturnsSubNav() {
  const pathname = usePathname();
  return (
    <div className="mb-5 flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#ececea] bg-white p-1.5 shadow-[0_1px_2px_rgba(16,16,16,0.03)]">
      {TABS.map((t) => {
        const active =
          t.href === '/admin/returns' ? pathname === '/admin/returns' : pathname.startsWith(t.href);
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
