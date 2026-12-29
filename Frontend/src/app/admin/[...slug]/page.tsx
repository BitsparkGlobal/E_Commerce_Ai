'use client';

import { notFound, usePathname } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight, Layers } from 'lucide-react';
import { AdminBreadcrumbs } from '@/components/admin/navigation/AdminBreadcrumbs';
import { MetricIcon } from '@/components/admin/dashboard/StatCard';
import { EmptyState, StatusBadge } from '@/components/admin/data-display/EmptyState';
import { findModuleByPath } from '@/config/admin/modules';
import { cn } from '@/lib/utils';

export default function AdminModuleCatchAllPage() {
  const pathname = usePathname();
  const match = findModuleByPath(pathname);

  if (!match) {
    notFound();
  }

  const { module: mod, child } = match;
  const pageTitle = child?.label || mod.title;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <AdminBreadcrumbs />
        <div className="admin-card flex flex-wrap items-start justify-between gap-4 p-6">
          <div className="flex items-start gap-4">
            <MetricIcon icon={mod.icon} accent={mod.accentColor} />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-[11px] font-medium text-[var(--admin-text-muted)]">
                  {mod.id}
                </span>
                <StatusBadge label="Module foundation ready" tone="blue" />
              </div>
              <h1 className="mt-1 text-[26px] leading-tight font-medium tracking-[-0.02em] text-[var(--admin-text-primary)]">
                {pageTitle}
              </h1>
              <p className="mt-1 max-w-2xl text-[13.5px] text-[var(--admin-text-secondary)]">
                {mod.description}
              </p>
            </div>
          </div>
          <Link
            href="/admin/modules"
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--admin-border)] bg-white px-4 text-[12.5px] font-medium text-[var(--admin-text-primary)] hover:bg-[var(--admin-surface-hover)]"
          >
            All modules
          </Link>
        </div>
      </div>

      {/* Subsection navigation pills */}
      <div className="flex flex-wrap gap-1.5">
        {mod.children.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition',
                active
                  ? 'bg-[#202024] text-white'
                  : 'border border-[var(--admin-border)] bg-white text-[var(--admin-text-secondary)] hover:text-[var(--admin-text-primary)]',
              )}
            >
              {item.label}
            </Link>
          );
        })}
      </div>

      {/* Clean honest empty state — no fabricated records */}
      <EmptyState
        icon={<Layers className="h-5 w-5" />}
        title={`${pageTitle} is scheduled for a future feature phase`}
        description="Routing, navigation, breadcrumbs, and permissions are already wired into the FORME admin shell. Business logic, tables, and APIs for this section can now be added directly without changing the master layout."
        action={
          process.env.NODE_ENV !== 'production' ? (
            <Link
              href="/admin/dev/components"
              className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#202024] px-4 text-[12.5px] font-medium text-white hover:bg-[#101012]"
            >
              View component showcase <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : undefined
        }
      />
    </div>
  );
}
