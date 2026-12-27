'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function EmptyState({
  title,
  description,
  icon,
  action,
  className,
}: {
  title: string;
  description: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-[var(--admin-radius-card)] border border-dashed border-[var(--admin-border)] bg-[var(--admin-surface-secondary)]/60 px-6 py-12 text-center',
        className,
      )}
    >
      {icon && (
        <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-white text-[var(--admin-text-secondary)] shadow-[var(--admin-shadow-card)]">
          {icon}
        </div>
      )}
      <h3 className="text-[15px] font-medium text-[var(--admin-text-primary)]">{title}</h3>
      <p className="mt-1 max-w-md text-[13px] text-[var(--admin-text-secondary)]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function StatusBadge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'green' | 'blue' | 'pink' | 'orange' | 'yellow' | 'red' | 'purple';
}) {
  const styles: Record<string, string> = {
    neutral: 'bg-[#f0f2f4] text-[#45484f]',
    green: 'bg-[#e8f8ed] text-[#0a7d2a]',
    blue: 'bg-[#eaf2ff] text-[#1553bd]',
    pink: 'bg-[#ffebf3] text-[#c0145e]',
    orange: 'bg-[#fff3ea] text-[#b8530d]',
    yellow: 'bg-[#fef7e7] text-[#946509]',
    red: 'bg-[#feeced] text-[#b02127]',
    purple: 'bg-[#f2eefe] text-[#5433c7]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11.5px] font-medium',
        styles[tone],
      )}
    >
      {label}
    </span>
  );
}
