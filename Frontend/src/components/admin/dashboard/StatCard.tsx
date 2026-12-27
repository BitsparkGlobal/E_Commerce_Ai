'use client';

import { ArrowDownRight, ArrowUpRight, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { ADMIN_MOTION_PRESETS } from '@/config/motion';
import { cn } from '@/lib/utils';

export type MetricAccent = 'green' | 'blue' | 'pink' | 'orange' | 'purple' | 'yellow';

export function MetricIcon({
  icon: Icon,
  accent = 'green',
  className,
}: {
  icon: LucideIcon;
  accent?: MetricAccent;
  className?: string;
}) {
  return (
    <span className={cn('admin-metric-icon', `admin-metric-icon-${accent}`, className)}>
      <Icon className="h-[19px] w-[19px]" strokeWidth={1.85} />
    </span>
  );
}

export function PercentageIndicator({ value }: { value: number }) {
  const positive = value >= 0;
  return (
    <span
      className={cn(
        'admin-tabular inline-flex items-center gap-0.5 text-[12px] font-medium',
        positive ? 'text-[var(--admin-green-dark)]' : 'text-[var(--admin-red-dark)]',
      )}
    >
      {positive ? (
        <ArrowUpRight className="h-3.5 w-3.5" />
      ) : (
        <ArrowDownRight className="h-3.5 w-3.5" />
      )}
      {Math.abs(value)}%
    </span>
  );
}

export interface StatCardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  accent?: MetricAccent;
  trend?: number;
  footerLabel?: string;
  periodLabel?: string;
  href?: string;
  index?: number;
  children?: React.ReactNode;
}

export function StatCard({
  title,
  value,
  icon,
  accent = 'green',
  trend,
  footerLabel = 'Dynamic of changes',
  periodLabel = 'Monthly',
  href,
  index = 0,
  children,
}: StatCardProps) {
  return (
    <motion.div
      {...ADMIN_MOTION_PRESETS.cardEntrance(index)}
      className="admin-card admin-card-interactive flex flex-col justify-between p-[22px]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <MetricIcon icon={icon} accent={accent} />
          <p className="max-w-[120px] text-[14px] leading-[1.28] font-medium text-[var(--admin-text-primary)]">
            {title}
          </p>
        </div>
        {href ? (
          <Link
            href={href}
            aria-label={`Open ${title}`}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--admin-surface-secondary)] text-[var(--admin-text-primary)] transition hover:bg-[var(--admin-surface-hover)]"
          >
            <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
          </Link>
        ) : (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--admin-surface-secondary)] text-[var(--admin-text-muted)]">
            <ArrowUpRight className="h-4 w-4" strokeWidth={1.75} />
          </span>
        )}
      </div>

      <div className="mt-5 flex items-baseline gap-2">
        <span className="admin-tabular text-[clamp(1.9rem,1.5rem+1vw,2.35rem)] leading-none font-medium tracking-[-0.03em] text-[var(--admin-text-primary)]">
          {value}
        </span>
        {trend !== undefined && <PercentageIndicator value={trend} />}
      </div>

      <div className="mt-5 flex items-center justify-between gap-3 pt-1">
        {children ?? (
          <>
            <span className="text-[12px] text-[var(--admin-text-muted)]">{footerLabel}</span>
            <span className="rounded-full bg-[var(--admin-surface-secondary)] px-3 py-1 text-[11.5px] font-medium text-[var(--admin-text-primary)]">
              {periodLabel}
            </span>
          </>
        )}
      </div>
    </motion.div>
  );
}
