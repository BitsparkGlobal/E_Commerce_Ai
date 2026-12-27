'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const LINKS = [
  { label: 'Overview', href: '/admin/shipping' },
  { label: 'Shipments', href: '/admin/shipping/shipments' },
  { label: 'Couriers', href: '/admin/shipping/couriers' },
  { label: 'Rates & Simulator', href: '/admin/shipping/rates' },
  { label: 'COD Settlements', href: '/admin/shipping/cod' },
  { label: 'Riders Fleet', href: '/admin/shipping/riders' },
];

export function ShippingSubNav() {
  const pathname = usePathname();
  return (
    <nav className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--admin-border)] bg-white p-1.5 shadow-[var(--admin-shadow-card)]">
      {LINKS.map((item) => {
        const active =
          item.href === '/admin/shipping'
            ? pathname === '/admin/shipping'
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
