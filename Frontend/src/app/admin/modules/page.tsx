'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, Grid2x2, List, Search, Star } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AdminBreadcrumbs } from '@/components/admin/navigation/AdminBreadcrumbs';
import { MetricIcon } from '@/components/admin/dashboard/StatCard';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { ADMIN_MODULES, MODULE_GROUPS } from '@/config/admin/modules';
import { hasPermission } from '@/config/admin/permissions';
import { adminApi } from '@/features/admin/api/admin.api';
import { adminQueryKeys } from '@/features/admin/api/query-keys';
import { cn } from '@/lib/utils';

export default function ModulesDirectoryPage() {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const { data: bootstrap } = useQuery({
    queryKey: adminQueryKeys.bootstrap(),
    queryFn: adminApi.bootstrap,
    staleTime: 60_000,
  });

  const permissions = useMemo(
    () => bootstrap?.admin.permissions ?? [],
    [bootstrap?.admin.permissions],
  );
  const favorites = useMemo(() => bootstrap?.favorites ?? [], [bootstrap?.favorites]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ADMIN_MODULES.filter((mod) => {
      if (!hasPermission(permissions, mod.requiredPermissions)) return false;
      if (selectedGroup === 'favorites' && !favorites.includes(mod.id)) return false;
      if (selectedGroup !== 'all' && selectedGroup !== 'favorites' && mod.group !== selectedGroup) {
        return false;
      }
      if (!q) return true;
      return (
        mod.title.toLowerCase().includes(q) ||
        mod.description.toLowerCase().includes(q) ||
        mod.id.toLowerCase().includes(q) ||
        mod.keywords.some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [search, selectedGroup, permissions, favorites]);

  const toggleFavorite = async (moduleId: string) => {
    const isFav = favorites.includes(moduleId);
    try {
      if (isFav) {
        await adminApi.removeFavorite(moduleId);
        toast.success('Removed from favorites.');
      } else {
        await adminApi.addFavorite(moduleId);
        toast.success('Added to favorites.');
      }
      void qc.invalidateQueries({ queryKey: adminQueryKeys.bootstrap() });
    } catch {
      toast.error('Unable to update favorite.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <AdminBreadcrumbs />
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-[28px] leading-tight font-medium tracking-[-0.025em] text-[var(--admin-text-primary)]">
              All Modules
            </h1>
            <p className="mt-1 text-[13.5px] text-[var(--admin-text-secondary)]">
              Explore all 30 FORME enterprise management modules across 11 operational groups.
            </p>
          </div>
          <div className="inline-flex rounded-full border border-[var(--admin-border)] bg-white p-0.5">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={cn(
                'flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition',
                viewMode === 'grid'
                  ? 'bg-[#202024] text-white'
                  : 'text-[var(--admin-text-secondary)]',
              )}
            >
              <Grid2x2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={cn(
                'flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition',
                viewMode === 'list'
                  ? 'bg-[#202024] text-white'
                  : 'text-[var(--admin-text-secondary)]',
              )}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Search + Category Pills */}
      <div className="admin-card flex flex-col gap-3 p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--admin-text-muted)]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search modules by name, ID (M01–M30), or keyword..."
            className="h-10 w-full rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)] pr-4 pl-10 text-[13.5px] outline-none focus:border-[var(--admin-primary)] focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedGroup('all')}
            className={cn(
              'cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-medium transition',
              selectedGroup === 'all'
                ? 'bg-[#202024] text-white'
                : 'bg-[var(--admin-surface-secondary)] text-[var(--admin-text-secondary)] hover:text-[var(--admin-text-primary)]',
            )}
          >
            All ({ADMIN_MODULES.length})
          </button>
          <button
            type="button"
            onClick={() => setSelectedGroup('favorites')}
            className={cn(
              'inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[12px] font-medium transition',
              selectedGroup === 'favorites'
                ? 'bg-[#202024] text-white'
                : 'bg-[var(--admin-surface-secondary)] text-[var(--admin-text-secondary)] hover:text-[var(--admin-text-primary)]',
            )}
          >
            <Star className="h-3 w-3" />
            Favorites ({favorites.length})
          </button>
          {MODULE_GROUPS.map((g) => (
            <button
              key={g.key}
              type="button"
              onClick={() => setSelectedGroup(g.key)}
              className={cn(
                'cursor-pointer rounded-full px-3 py-1.5 text-[12px] font-medium transition',
                selectedGroup === g.key
                  ? 'bg-[#202024] text-white'
                  : 'bg-[var(--admin-surface-secondary)] text-[var(--admin-text-secondary)] hover:text-[var(--admin-text-primary)]',
              )}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid or List view */}
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((mod) => {
            const isFav = favorites.includes(mod.id);
            return (
              <div
                key={mod.id}
                className="admin-card admin-card-interactive flex flex-col justify-between p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <MetricIcon icon={mod.icon} accent={mod.accentColor} />
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-mono text-[10.5px] font-medium text-[var(--admin-text-muted)]">
                          {mod.id}
                        </span>
                        <StatusBadge
                          label={mod.implementationStatus === 'preview' ? 'Live preview' : 'Foundation'}
                          tone={mod.implementationStatus === 'preview' ? 'green' : 'neutral'}
                        />
                      </div>
                      <h2 className="mt-0.5 text-[15px] font-medium text-[var(--admin-text-primary)]">
                        {mod.title}
                      </h2>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(mod.id)}
                    aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--admin-surface-secondary)]"
                  >
                    <Star
                      className={cn(
                        'h-4 w-4',
                        isFav
                          ? 'fill-[#f5b942] text-[#f5b942]'
                          : 'text-[var(--admin-text-muted)]',
                      )}
                    />
                  </button>
                </div>

                <p className="mt-3 text-[12.5px] leading-relaxed text-[var(--admin-text-secondary)]">
                  {mod.description}
                </p>

                <div className="mt-4 flex items-center justify-between border-t border-[var(--admin-divider)] pt-3">
                  <span className="text-[11.5px] text-[var(--admin-text-muted)]">
                    {mod.children.length} subsections
                  </span>
                  <Link
                    href={mod.href}
                    className="inline-flex items-center gap-1 text-[12.5px] font-medium text-[var(--admin-text-primary)] hover:underline"
                  >
                    Open
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="admin-card divide-y divide-[var(--admin-divider)]">
          {filtered.map((mod) => {
            const isFav = favorites.includes(mod.id);
            return (
              <div
                key={mod.id}
                className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[var(--admin-surface-secondary)]/50"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <MetricIcon icon={mod.icon} accent={mod.accentColor} className="h-9 w-9" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] text-[var(--admin-text-muted)]">
                        {mod.id}
                      </span>
                      <span className="truncate text-[14px] font-medium text-[var(--admin-text-primary)]">
                        {mod.title}
                      </span>
                    </div>
                    <p className="truncate text-[12px] text-[var(--admin-text-secondary)]">
                      {mod.description}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleFavorite(mod.id)}
                    aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--admin-surface-secondary)]"
                  >
                    <Star
                      className={cn(
                        'h-4 w-4',
                        isFav
                          ? 'fill-[#f5b942] text-[#f5b942]'
                          : 'text-[var(--admin-text-muted)]',
                      )}
                    />
                  </button>
                  <Link
                    href={mod.href}
                    className="inline-flex h-8 items-center gap-1 rounded-full bg-[var(--admin-surface-secondary)] px-3 text-[12px] font-medium text-[var(--admin-text-primary)] hover:bg-[var(--admin-surface-hover)]"
                  >
                    Open <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
