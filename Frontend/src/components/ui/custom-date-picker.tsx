'use client';

import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isBefore,
  isSameDay,
  isSameMonth,
  isToday,
  parseISO,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

export function CustomDatePicker({
  value,
  onChange,
  placeholder = 'Select date…',
  ariaLabel,
  minDate,
  className,
  menuAlign = 'left',
}: {
  /** ISO date string YYYY-MM-DD or empty string */
  value: string;
  onChange: (isoDate: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  /** Optional minimum ISO date string YYYY-MM-DD */
  minDate?: string;
  className?: string;
  menuAlign?: 'left' | 'right';
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const selectedDate = useMemo(() => {
    if (!value) return null;
    const d = parseISO(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }, [value]);

  const minParsed = useMemo(() => {
    if (!minDate) return null;
    const d = parseISO(minDate);
    return Number.isNaN(d.getTime()) ? null : startOfDay(d);
  }, [minDate]);

  const [viewMonth, setViewMonth] = useState<Date>(() => selectedDate ?? new Date());

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const calendarDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(viewMonth));
    const end = endOfWeek(endOfMonth(viewMonth));
    return eachDayOfInterval({ start, end });
  }, [viewMonth]);

  const handleOpenToggle = () => {
    if (!open && selectedDate) {
      setViewMonth(selectedDate);
    }
    setOpen((o) => !o);
  };

  return (
    <div ref={rootRef} className={cn('relative inline-block w-full', className)}>
      <button
        type="button"
        aria-label={ariaLabel}
        aria-expanded={open}
        onClick={handleOpenToggle}
        className={cn(
          'flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border bg-white px-3 text-left text-[12.5px] font-medium transition outline-none',
          open
            ? 'border-[#202024] ring-2 ring-[#202024]/10'
            : 'border-[var(--admin-border,#e8eaed)] hover:border-[#202024]/35',
        )}
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <Calendar className="h-3.5 w-3.5 shrink-0 text-[var(--admin-text-muted,#737780)]" />
          <span
            className={cn(
              'truncate',
              selectedDate ? 'text-[var(--admin-text-primary,#171719)]' : 'text-[var(--admin-text-muted,#737780)]',
            )}
          >
            {selectedDate ? format(selectedDate, 'MMM d, yyyy') : placeholder}
          </span>
        </span>
        {selectedDate && (
          <span
            role="button"
            tabIndex={0}
            aria-label="Clear date"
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
            className="rounded-full p-0.5 text-[var(--admin-text-muted,#737780)] hover:bg-[var(--admin-surface-secondary,#f7f8f9)] hover:text-[var(--admin-text-primary,#171719)]"
          >
            <X className="h-3 w-3" />
          </span>
        )}
      </button>

      {open && (
        <div
          className={cn(
            'absolute z-50 mt-1.5 w-[276px] rounded-[16px] border border-[var(--admin-border,#e8eaed)] bg-white p-3.5 shadow-[var(--admin-shadow-modal,0_16px_40px_-12px_rgba(0,0,0,0.16))]',
            menuAlign === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {/* Month Header */}
          <div className="mb-3 flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() => setViewMonth((m) => subMonths(m, 1))}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--admin-surface-secondary,#f7f8f9)]"
            >
              <ChevronLeft className="h-4 w-4 text-[var(--admin-text-primary,#171719)]" />
            </button>
            <span className="text-[13px] font-medium text-[var(--admin-text-primary,#171719)]">
              {format(viewMonth, 'MMMM yyyy')}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => setViewMonth((m) => addMonths(m, 1))}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full hover:bg-[var(--admin-surface-secondary,#f7f8f9)]"
            >
              <ChevronRight className="h-4 w-4 text-[var(--admin-text-primary,#171719)]" />
            </button>
          </div>

          {/* Weekday Labels */}
          <div className="mb-1 grid grid-cols-7 text-center text-[10.5px] font-medium text-[var(--admin-text-muted,#737780)]">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-1">
                {d}
              </div>
            ))}
          </div>

          {/* Days Grid */}
          <div className="grid grid-cols-7 gap-0.5 text-center">
            {calendarDays.map((day) => {
              const inMonth = isSameMonth(day, viewMonth);
              const active = selectedDate ? isSameDay(day, selectedDate) : false;
              const today = isToday(day);
              const disabled = minParsed ? isBefore(startOfDay(day), minParsed) : false;
              return (
                <button
                  key={day.toISOString()}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onChange(format(day, 'yyyy-MM-dd'));
                    setOpen(false);
                  }}
                  className={cn(
                    'admin-tabular flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-[12px] transition',
                    active && 'bg-[#202024] font-medium text-white',
                    !active && today && 'ring-1 ring-[#202024]/40',
                    !active && inMonth && 'text-[var(--admin-text-primary,#171719)] hover:bg-[var(--admin-surface-secondary,#f7f8f9)]',
                    !active && !inMonth && 'text-[var(--admin-text-muted,#9ca3af)]/60',
                    disabled && 'cursor-not-allowed opacity-35 hover:bg-transparent',
                  )}
                >
                  {format(day, 'd')}
                </button>
              );
            })}
          </div>

          {/* Footer Quick Actions */}
          <div className="mt-3 flex items-center justify-between border-t border-[var(--admin-divider,#f0f1f3)] pt-2.5 text-[11.5px] font-medium">
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setViewMonth(now);
                onChange(format(now, 'yyyy-MM-dd'));
                setOpen(false);
              }}
              className="cursor-pointer rounded-full px-2.5 py-1 text-[var(--admin-blue-dark,#1d4ed8)] hover:bg-[var(--admin-surface-secondary,#f7f8f9)]"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className="cursor-pointer rounded-full px-2.5 py-1 text-[var(--admin-text-muted,#737780)] hover:bg-[var(--admin-surface-secondary,#f7f8f9)]"
            >
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
