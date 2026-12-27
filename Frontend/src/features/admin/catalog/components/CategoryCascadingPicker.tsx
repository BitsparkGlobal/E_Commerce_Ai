'use client';

import { ChevronDown, ChevronRight, FolderTree, Plus, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import type { CatalogCategory } from '../api/catalog.api';

export function CategoryCascadingPicker({
  categories,
  value,
  onChange,
  onCreateCategory,
}: {
  categories: CatalogCategory[];
  value: string;
  onChange: (categoryId: string) => void;
  onCreateCategory?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedRoot, setSelectedRoot] = useState<string | null>(null);
  const [selectedMid, setSelectedMid] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement | null>(null);

  const byId = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const getPath = useCallback(
    (id: string): string[] => {
      const path: string[] = [];
      let cur = byId.get(id);
      let guard = 0;
      while (cur && guard < 8) {
        path.unshift(cur.name);
        cur = cur.parentId ? byId.get(cur.parentId) : undefined;
        guard++;
      }
      return path;
    },
    [byId],
  );

  const roots = useMemo(() => categories.filter((c) => !c.parentId), [categories]);
  const mids = useMemo(
    () => (selectedRoot ? categories.filter((c) => c.parentId === selectedRoot) : []),
    [categories, selectedRoot],
  );
  const leaves = useMemo(
    () => (selectedMid ? categories.filter((c) => c.parentId === selectedMid) : []),
    [categories, selectedMid],
  );

  const searchResults = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return categories
      .filter((c) => getPath(c.id).join(' > ').toLowerCase().includes(q))
      .slice(0, 24);
  }, [categories, search, getPath]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const selectedPath = value ? getPath(value) : [];

  return (
    <div ref={ref} className="relative w-full">
      <label className="mb-1.5 block text-[12px] font-medium text-[var(--admin-text-secondary)]">
        Category <span className="text-[var(--admin-red-dark)]">*</span>
      </label>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn(
          'flex h-[46px] w-full cursor-pointer items-center justify-between gap-2 rounded-[11px] border bg-white px-3.5 text-left text-[13.5px] transition outline-none',
          open
            ? 'border-[#202024] ring-2 ring-[#202024]/10'
            : 'border-[var(--admin-border)] hover:border-[#202024]/40',
        )}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <FolderTree className="h-4 w-4 shrink-0 text-[var(--admin-blue)]" />
          {selectedPath.length > 0 ? (
            <span className="truncate font-medium text-[var(--admin-text-primary)]">
              {selectedPath.join(' › ')}
            </span>
          ) : (
            <span className="text-[var(--admin-text-muted)]">
              Choose category (e.g. Men › T-Shirts › Oversized)…
            </span>
          )}
        </span>
        <ChevronDown
          className={cn('h-4 w-4 shrink-0 text-[var(--admin-text-muted)] transition', open && 'rotate-180')}
        />
      </button>

      {open && (
        <div className="absolute right-0 left-0 z-50 mt-1.5 overflow-hidden rounded-[16px] border border-[var(--admin-border)] bg-white shadow-[var(--admin-shadow-modal)]">
          <div className="border-b border-[var(--admin-divider)] p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--admin-text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search 59+ categories (e.g. Lawn, Jeans, Hoodie, Handbag)…"
                className="h-9 w-full rounded-xl bg-[var(--admin-surface-secondary)] pr-3 pl-9 text-[13px] outline-none focus:ring-1 focus:ring-[#202024]/30"
              />
            </div>
          </div>

          {search.trim() ? (
            <div className="max-h-72 overflow-y-auto p-2">
              {searchResults.length === 0 ? (
                <div className="py-6 text-center text-[12.5px] text-[var(--admin-text-muted)]">
                  No categories match &ldquo;{search}&rdquo;
                </div>
              ) : (
                searchResults.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      onChange(c.id);
                      setOpen(false);
                      setSearch('');
                    }}
                    className="flex w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-left text-[13px] hover:bg-[var(--admin-surface-secondary)]"
                  >
                    <span>{getPath(c.id).join(' › ')}</span>
                    <ChevronRight className="h-3.5 w-3.5 text-[var(--admin-text-muted)]" />
                  </button>
                ))
              )}
            </div>
          ) : (
            <div className="grid max-h-72 grid-cols-1 divide-y divide-[var(--admin-divider)] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {/* Column 1: Roots */}
              <div className="overflow-y-auto p-2">
                {roots.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => {
                      setSelectedRoot(r.id);
                      setSelectedMid(null);
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] transition',
                      selectedRoot === r.id ? 'bg-[#202024] text-white' : 'hover:bg-[var(--admin-surface-secondary)]',
                    )}
                  >
                    <span>{r.name}</span>
                    <ChevronRight className="h-3.5 w-3.5 opacity-70" />
                  </button>
                ))}
              </div>

              {/* Column 2: Subcategories */}
              <div className="overflow-y-auto p-2">
                {mids.length === 0 ? (
                  <div className="px-2.5 py-4 text-[12px] text-[var(--admin-text-muted)]">
                    Select a department
                  </div>
                ) : (
                  mids.map((m) => {
                    const hasKids = categories.some((c) => c.parentId === m.id);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setSelectedMid(m.id);
                          if (!hasKids) {
                            onChange(m.id);
                            setOpen(false);
                          }
                        }}
                        className={cn(
                          'flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] transition',
                          selectedMid === m.id || value === m.id
                            ? 'bg-[#202024] text-white'
                            : 'hover:bg-[var(--admin-surface-secondary)]',
                        )}
                      >
                        <span className="truncate">{m.name}</span>
                        {hasKids && <ChevronRight className="h-3.5 w-3.5 opacity-70" />}
                      </button>
                    );
                  })
                )}
              </div>

              {/* Column 3: Leaf Categories */}
              <div className="overflow-y-auto p-2">
                {selectedMid && (
                  <button
                    type="button"
                    onClick={() => {
                      onChange(selectedMid);
                      setOpen(false);
                    }}
                    className="mb-1 flex w-full cursor-pointer items-center justify-between rounded-lg bg-[var(--admin-surface-secondary)] px-2.5 py-1.5 text-left text-[12px] font-medium"
                  >
                    Select {byId.get(selectedMid)?.name}
                  </button>
                )}
                {leaves.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => {
                      onChange(l.id);
                      setOpen(false);
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-left text-[13px] transition',
                      value === l.id ? 'bg-[#202024] text-white' : 'hover:bg-[var(--admin-surface-secondary)]',
                    )}
                  >
                    <span className="truncate">{l.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {onCreateCategory && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onCreateCategory();
              }}
              className="flex w-full cursor-pointer items-center gap-2 border-t border-[var(--admin-divider)] bg-[var(--admin-surface-secondary)]/60 px-3.5 py-2.5 text-[12.5px] font-medium text-[var(--admin-blue-dark)] hover:bg-[var(--admin-surface-secondary)]"
            >
              <Plus className="h-3.5 w-3.5" />
              Add new category
            </button>
          )}
        </div>
      )}
    </div>
  );
}
