'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const LINKS = [
  { label: 'Overview', href: '/admin/orders' },
  { label: 'All Orders', href: '/admin/orders/all' },
  { label: 'Create Order', href: '/admin/orders/new' },
  { label: 'Coupons', href: '/admin/orders/coupons' },
  { label: 'Storefront (/shop)', href: '/shop' },
  { label: 'Track Order', href: '/track-order' },
];

export function OrderSubNav() {
  const pathname = usePathname();
  return (
    <nav className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--admin-border)] bg-white p-1.5 shadow-[var(--admin-shadow-card)]">
      {LINKS.map((item) => {
        const active =
          item.href === '/admin/orders'
            ? pathname === '/admin/orders'
            : pathname?.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              'whitespace-nowrap rounded-full px-3.5 py-1.5 text-[12px] font-medium transition',
              active
                ? 'bg-[#202024] text-white'
                : 'text-[var(--admin-text-secondary)] hover:bg-[var(--admin-surface-secondary)] hover:text-[var(--admin-text-primary)]',
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
