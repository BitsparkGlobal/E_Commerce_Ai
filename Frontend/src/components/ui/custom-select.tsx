'use client';

import { Check, ChevronDown } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';

export interface CustomSelectOption {
  value: string;
  label: string;
  swatchHex?: string;
}

export function CustomSelect({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  ariaLabel,
  leadingIcon,
  variant = 'rounded',
  size = 'md',
  className,
  menuAlign = 'left',
  disabled,
}: {
  value: string;
  onChange: (value: string) => void;
  options: CustomSelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  leadingIcon?: React.ReactNode;
  variant?: 'pill' | 'rounded';
  size?: 'sm' | 'md';
  className?: string;
  menuAlign?: 'left' | 'right';
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{
    top?: number;
    bottom?: number;
    left?: number;
    right?: number;
    minWidth: number;
  } | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const selected = useMemo(
    () => options.find((o) => o.value === value) ?? null,
    [options, value],
  );

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const estimatedMenuHeight = Math.min(256, options.length * 36 + 16);
    const spaceBelow = window.innerHeight - rect.bottom;
    const openUpward = spaceBelow < estimatedMenuHeight && rect.top > spaceBelow;
    const minWidth = Math.max(168, rect.width);

    setCoords({
      ...(openUpward
        ? { bottom: window.innerHeight - rect.top + 6 }
        : { top: rect.bottom + 6 }),
      ...(menuAlign === 'right'
        ? { right: Math.max(8, window.innerWidth - rect.right) }
        : { left: Math.max(8, rect.left) }),
      minWidth,
    });
  }, [menuAlign, options.length]);

  useEffect(() => {
    if (!open) return;
    updatePosition();
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        rootRef.current?.contains(target) ||
        menuRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onViewportChange = () => updatePosition();
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
    };
  }, [open, updatePosition]);

  return (
    <div ref={rootRef} className={cn('relative inline-block', className)}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => {
          if (!open) updatePosition();
          setOpen((o) => !o);
        }}
        className={cn(
          'inline-flex w-full cursor-pointer items-center justify-between gap-2 border bg-white text-left font-medium text-[var(--admin-text-primary,#171719)] transition outline-none',
          variant === 'pill' ? 'rounded-full shadow-[var(--admin-shadow-card)]' : 'rounded-[10px]',
          size === 'sm' ? 'h-9 px-3 text-[12px]' : 'h-[42px] px-3.5 text-[12.5px]',
          open
            ? 'border-[#202024] ring-2 ring-[#202024]/10'
            : 'border-[var(--admin-border,#e8eaed)] hover:border-[#202024]/35',
          disabled && 'cursor-not-allowed opacity-60',
        )}
      >
        <span className="flex min-w-0 items-center gap-1.5 truncate">
          {leadingIcon}
          {selected?.swatchHex && (
            <span
              className="h-3 w-3 shrink-0 rounded-full border border-black/15"
              style={{ backgroundColor: selected.swatchHex }}
            />
          )}
          <span className={cn('truncate', !selected && 'text-[var(--admin-text-muted,#737780)]')}>
            {selected ? selected.label : placeholder}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'h-3.5 w-3.5 shrink-0 text-[var(--admin-text-muted,#737780)] transition-transform duration-150',
            open && 'rotate-180',
          )}
        />
      </button>

      {open &&
        coords &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            style={{
              position: 'fixed',
              top: coords.top,
              bottom: coords.bottom,
              left: coords.left,
              right: coords.right,
              minWidth: coords.minWidth,
            }}
            className="z-[9999] max-h-64 overflow-y-auto rounded-[14px] border border-[var(--admin-border,#e8eaed)] bg-white p-1.5 shadow-[var(--admin-shadow-modal,0_16px_40px_-12px_rgba(0,0,0,0.16))]"
          >
            {options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="option"
                  aria-selected={active}
                  onClick={() => {
                    onChange(opt.value);
                    setOpen(false);
                  }}
                  className={cn(
                    'flex w-full cursor-pointer items-center justify-between gap-2.5 rounded-[9px] px-2.5 py-2 text-left text-[12.5px] transition',
                    active
                      ? 'bg-[#202024] font-medium text-white'
                      : 'text-[var(--admin-text-primary,#171719)] hover:bg-[var(--admin-surface-secondary,#f7f8f9)]',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2 truncate">
                    {opt.swatchHex && (
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-black/15"
                        style={{ backgroundColor: opt.swatchHex }}
                      />
                    )}
                    <span className="truncate">{opt.label}</span>
                  </span>
                  {active && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}
