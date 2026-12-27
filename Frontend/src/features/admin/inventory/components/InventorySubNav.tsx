'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const LINKS = [
  { label: 'Overview', href: '/admin/inventory' },
  { label: 'Explorer', href: '/admin/inventory/stock' },
  { label: 'Movements', href: '/admin/inventory/movements' },
  { label: 'Receiving (GRN)', href: '/admin/inventory/receiving' },
  { label: 'Adjustments', href: '/admin/inventory/adjustments' },
  { label: 'Transfers', href: '/admin/inventory/transfers' },
  { label: 'Reservations', href: '/admin/inventory/reservations' },
  { label: 'Counts', href: '/admin/inventory/counts' },
  { label: 'Reconcile', href: '/admin/inventory/reconciliation' },
  { label: 'Valuation', href: '/admin/inventory/valuation' },
  { label: 'Replenishment', href: '/admin/inventory/replenishment' },
  { label: 'AI Intelligence', href: '/admin/inventory/intelligence' },
  { label: 'Warehouses', href: '/admin/warehouses' },
  { label: 'Scanner', href: '/admin/warehouses/scanner' },
  { label: 'Labels', href: '/admin/warehouses/labels' },
];

export function InventorySubNav() {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Inventory and warehouse sections"
      className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[var(--admin-border)] bg-white p-1.5 shadow-[var(--admin-shadow-card)]"
    >
      {LINKS.map((item) => {
        const active =
          item.href === '/admin/inventory'
            ? pathname === '/admin/inventory'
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
