'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { findActiveNavigation } from '@/config/admin/navigation';

export function AdminBreadcrumbs() {
  const pathname = usePathname();
  const match = findActiveNavigation(pathname);

  const items: { label: string; href: string }[] = [{ label: 'Dashboard', href: '/admin/dashboard' }];

  if (pathname === '/admin/profile') {
    items.push({ label: 'Profile', href: '/admin/profile' });
  } else if (pathname === '/admin/security') {
    items.push({ label: 'Security', href: '/admin/security' });
  } else if (pathname === '/admin/settings/storage') {
    items.push({ label: 'Storage', href: '/admin/settings/storage' });
  } else if (match.item && match.item.id !== 'dashboard') {
    items.push({ label: match.item.label, href: match.item.href });
    if (match.child && match.child.href !== match.item.href) {
      items.push({ label: match.child.label, href: match.child.href });
    }
  }

  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-[12.5px]">
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <span key={`${item.href}-${idx}`} className="inline-flex items-center gap-1">
            {idx > 0 && <ChevronRight className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" />}
            {isLast ? (
              <span className="font-medium text-[var(--admin-text-primary)]">{item.label}</span>
            ) : (
              <Link
                href={item.href}
                className="text-[var(--admin-text-secondary)] transition hover:text-[var(--admin-text-primary)]"
              >
                {item.label}
              </Link>
            )}
          </span>
        );
      })}
    </nav>
  );
}
