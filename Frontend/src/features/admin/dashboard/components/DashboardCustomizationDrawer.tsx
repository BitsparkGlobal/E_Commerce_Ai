'use client';

import * as Dialog from '@radix-ui/react-dialog';
import { Check, Plus, Search, Trash2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { StatusBadge } from '@/components/admin/data-display/EmptyState';
import { cn } from '@/lib/utils';
import {
  DASHBOARD_WIDGET_REGISTRY,
  WIDGET_CATEGORIES,
} from '../config/widget-registry';
import type { WidgetCategory } from '../types/dashboard.types';

export function DashboardCustomizationDrawer({
  open,
  onClose,
  visibleWidgets,
  onToggleWidget,
  mode,
}: {
  open: boolean;
  onClose: () => void;
  visibleWidgets: string[];
  onToggleWidget: (widgetId: string) => void;
  mode: 'live' | 'preview';
}) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<WidgetCategory | 'all'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return DASHBOARD_WIDGET_REGISTRY.filter((w) => {
      if (category !== 'all' && w.category !== category) return false;
      if (!q) return true;
      return (
        w.title.toLowerCase().includes(q) ||
        w.description.toLowerCase().includes(q) ||
        w.code.toLowerCase().includes(q)
      );
    });
  }, [search, category]);

  return (
    <Dialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px]" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[460px] flex-col bg-white shadow-[var(--admin-shadow-modal)]">
          <div className="flex items-center justify-between border-b border-[var(--admin-divider)] px-5 py-4">
            <div>
              <Dialog.Title className="text-[16px] font-medium text-[var(--admin-text-primary)]">
                Widget Library ({DASHBOARD_WIDGET_REGISTRY.length})
              </Dialog.Title>
              <Dialog.Description className="text-[12px] text-[var(--admin-text-muted)]">
                Add or hide widgets on your executive dashboard
              </Dialog.Description>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close widget library"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--admin-surface-secondary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="space-y-3 border-b border-[var(--admin-divider)] px-5 py-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--admin-text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search widgets…"
                aria-label="Search widgets"
                className="h-9 w-full rounded-full border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)] pr-9 pl-9.5 text-[13px] leading-normal outline-none focus:border-[var(--admin-primary)] focus:bg-white"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear widget search"
                  className="absolute top-1/2 right-2.5 flex h-5 w-5 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-[var(--admin-text-muted)] hover:bg-black/5 hover:text-[var(--admin-text-primary)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setCategory('all')}
                className={cn(
                  'cursor-pointer rounded-full px-2.5 py-1 text-[11.5px] font-medium transition',
                  category === 'all'
                    ? 'bg-[#202024] text-white'
                    : 'bg-[var(--admin-surface-secondary)] text-[var(--admin-text-secondary)]',
                )}
              >
                All
              </button>
              {WIDGET_CATEGORIES.map((c) => (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setCategory(c.key)}
                  className={cn(
                    'cursor-pointer rounded-full px-2.5 py-1 text-[11.5px] font-medium transition',
                    category === c.key
                      ? 'bg-[#202024] text-white'
                      : 'bg-[var(--admin-surface-secondary)] text-[var(--admin-text-secondary)]',
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 space-y-2.5 overflow-y-auto px-5 py-4">
            {filtered.map((w) => {
              const Icon = w.icon;
              const isAdded = visibleWidgets.includes(w.id);
              const badgeTone =
                mode === 'preview'
                  ? 'green'
                  : w.availability === 'available'
                    ? 'green'
                    : 'yellow';
              const badgeLabel =
                mode === 'preview'
                  ? 'Preview'
                  : w.availability === 'available'
                    ? 'Live'
                    : 'Pending';

              return (
                <div
                  key={w.id}
                  className={cn(
                    'flex items-start justify-between gap-3 rounded-2xl border p-3.5 transition',
                    isAdded
                      ? 'border-[#202024]/25 bg-[var(--admin-surface-secondary)]/55'
                      : 'border-[var(--admin-border)] bg-white',
                  )}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--admin-surface-secondary)] text-[var(--admin-text-primary)]">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[13px] font-medium text-[var(--admin-text-primary)]">
                          {w.title}
                        </span>
                        <StatusBadge label={badgeLabel} tone={badgeTone} />
                      </div>
                      <p className="mt-0.5 text-[11.5px] text-[var(--admin-text-secondary)]">
                        {w.description}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onToggleWidget(w.id)}
                    aria-label={isAdded ? `Remove ${w.title}` : `Add ${w.title}`}
                    className={cn(
                      'inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full px-3 text-[11.5px] font-medium transition',
                      isAdded
                        ? 'bg-white text-[var(--admin-text-primary)] ring-1 ring-[var(--admin-border)] hover:text-[var(--admin-red-dark)]'
                        : 'bg-[#202024] text-white hover:bg-[#101012]',
                    )}
                  >
                    {isAdded ? (
                      <>
                        <Check className="h-3 w-3" />
                        <Trash2 className="h-3 w-3" />
                      </>
                    ) : (
                      <>
                        <Plus className="h-3 w-3" /> Add
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
