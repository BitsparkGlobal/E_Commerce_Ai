'use client';

import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { Check, ChevronDown, Store } from 'lucide-react';
import { useState } from 'react';
import type { AdminStoreItem } from '@/features/admin/api/admin.api';

export function StoreSwitcher({
  stores,
  activeStoreId,
  onSelectStore,
}: {
  stores: AdminStoreItem[];
  activeStoreId: string | null;
  onSelectStore: (storeId: string | null) => void;
}) {
  const [search, setSearch] = useState('');
  // Single-business UX: hide store switcher when 0 or 1 store is configured
  if (stores.length <= 1) return null;
  const activeStore = stores.find((s) => s.id === activeStoreId);
  const filtered = stores.filter((s) =>
    s.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className="hidden h-9 cursor-pointer items-center gap-2 rounded-full bg-[var(--admin-surface-secondary)] px-3 text-[12.5px] font-medium text-[var(--admin-text-primary)] transition hover:bg-[var(--admin-surface-hover)] md:inline-flex"
        >
          <Store className="h-3.5 w-3.5 text-[var(--admin-text-secondary)]" />
          <span className="max-w-[120px] truncate">
            {activeStore ? activeStore.name : 'All Stores'}
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" />
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="start"
          sideOffset={8}
          className="z-50 w-64 rounded-[16px] bg-white p-2 shadow-[var(--admin-shadow-dropdown)]"
        >
          {stores.length > 3 && (
            <div className="mb-1.5 px-1">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search stores..."
                className="h-8 w-full rounded-lg border border-[var(--admin-border)] bg-[var(--admin-surface-secondary)] px-2.5 text-[12px] outline-none"
              />
            </div>
          )}
          <DropdownMenu.Item
            onSelect={() => onSelectStore(null)}
            className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-[13px] text-[var(--admin-text-primary)] outline-none hover:bg-[var(--admin-surface-secondary)]"
          >
            <span>All authorized stores</span>
            {activeStoreId === null && <Check className="h-4 w-4 text-[var(--admin-green)]" />}
          </DropdownMenu.Item>
          {filtered.map((s) => (
            <DropdownMenu.Item
              key={s.id}
              onSelect={() => onSelectStore(s.id)}
              className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-[13px] text-[var(--admin-text-primary)] outline-none hover:bg-[var(--admin-surface-secondary)]"
            >
              <div>
                <div className="font-medium">{s.name}</div>
                <div className="text-[11px] text-[var(--admin-text-muted)]">
                  {s.code} · {s.currency}
                </div>
              </div>
              {activeStoreId === s.id && <Check className="h-4 w-4 text-[var(--admin-green)]" />}
            </DropdownMenu.Item>
          ))}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
