'use client';

import { Check, ChevronDown, Plus, Search, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

export interface SelectOptionItem {
  value: string;
  label: string;
  sublabel?: string;
  swatchHex?: string;
}

export function SearchableSelect({
  label,
  value,
  onChange,
  options,
  placeholder = 'Select an option…',
  searchPlaceholder = 'Search…',
  required,
  clearable = true,
  createLabel,
  onCreateNew,
  disabled,
}: {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOptionItem[];
  placeholder?: string;
  searchPlaceholder?: string;
  required?: boolean;
  clearable?: boolean;
  createLabel?: string;
  onCreateNew?: () => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.sublabel?.toLowerCase().includes(q) ?? false),
    );
  }, [options, search]);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20);
    const onDocClick = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={wrapperRef} className="relative w-full">
      {label && (
        <label className="mb-1.5 block text-[12px] font-medium text-[var(--admin-text-secondary)]">
          {label} {required && <span className="text-[var(--admin-red-dark)]">*</span>}
        </label>
      )}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn(
          'flex h-[44px] w-full cursor-pointer items-center justify-between gap-2 rounded-[11px] border bg-white px-3.5 text-left text-[13.5px] transition outline-none',
          open
            ? 'border-[#202024] ring-2 ring-[#202024]/10'
            : 'border-[var(--admin-border)] hover:border-[#202024]/40',
          disabled && 'cursor-not-allowed opacity-60',
        )}
      >
        <span className="flex min-w-0 items-center gap-2.5 truncate">
          {selected?.swatchHex && (
            <span
              className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
              style={{ backgroundColor: selected.swatchHex }}
            />
          )}
          <span
            className={cn(
              'truncate',
              selected ? 'text-[var(--admin-text-primary)]' : 'text-[var(--admin-text-muted)]',
            )}
          >
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {clearable && selected && !disabled && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear selection"
              onClick={(e) => {
                e.stopPropagation();
                onChange('');
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.stopPropagation();
                  onChange('');
                }
              }}
              className="rounded-full p-0.5 text-[var(--admin-text-muted)] hover:bg-[var(--admin-surface-secondary)] hover:text-[var(--admin-text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={cn(
              'h-4 w-4 text-[var(--admin-text-muted)] transition-transform',
              open && 'rotate-180',
            )}
          />
        </span>
      </button>

      {open && (
        <div className="absolute right-0 left-0 z-50 mt-1.5 overflow-hidden rounded-[14px] border border-[var(--admin-border)] bg-white shadow-[var(--admin-shadow-modal)]">
          <div className="border-b border-[var(--admin-divider)] p-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[var(--admin-text-muted)]" />
              <input
                ref={inputRef}
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-8 w-full rounded-lg bg-[var(--admin-surface-secondary)] pr-2.5 pl-8 text-[12.5px] outline-none focus:ring-1 focus:ring-[#202024]/30"
              />
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto p-1.5">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-[12px] text-[var(--admin-text-muted)]">
                No matching options
              </div>
            ) : (
              filtered.map((opt) => {
                const active = opt.value === value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      onChange(opt.value);
                      setOpen(false);
                      setSearch('');
                    }}
                    className={cn(
                      'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-[13px] transition',
                      active
                        ? 'bg-[#202024] text-white'
                        : 'text-[var(--admin-text-primary)] hover:bg-[var(--admin-surface-secondary)]',
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      {opt.swatchHex && (
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full border border-black/15"
                          style={{ backgroundColor: opt.swatchHex }}
                        />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{opt.label}</span>
                        {opt.sublabel && (
                          <span
                            className={cn(
                              'block truncate text-[11px]',
                              active ? 'text-white/75' : 'text-[var(--admin-text-muted)]',
                            )}
                          >
                            {opt.sublabel}
                          </span>
                        )}
                      </span>
                    </span>
                    {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                  </button>
                );
              })
            )}
          </div>

          {onCreateNew && (
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                onCreateNew();
              }}
              className="flex w-full cursor-pointer items-center gap-2 border-t border-[var(--admin-divider)] bg-[var(--admin-surface-secondary)]/60 px-3 py-2.5 text-[12.5px] font-medium text-[var(--admin-blue-dark)] hover:bg-[var(--admin-surface-secondary)]"
            >
              <Plus className="h-3.5 w-3.5" />
              {createLabel ?? 'Create new option'}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
