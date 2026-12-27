import { cn } from '@/lib/utils';

export function Divider({ label, className }: { label?: string; className?: string }) {
  if (!label) return <hr className={cn('border-t border-border-subtle', className)} />;
  return (
    <div className={cn('relative flex items-center', className)}>
      <div className="flex-1 border-t border-border-subtle" />
      <span className="px-3 text-[12px] font-medium tracking-[0.08em] text-text-muted uppercase">
        {label}
      </span>
      <div className="flex-1 border-t border-border-subtle" />
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent',
        className,
      )}
    />
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn('animate-pulse rounded-[var(--radius-md)] bg-surface-muted', className)} />
  );
}

export function Badge({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-[var(--radius-full)] border border-border-subtle bg-surface-secondary px-2.5 py-0.5 text-[11px] font-medium tracking-[0.04em] text-foreground uppercase',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-[var(--radius-xl)] border border-border-subtle bg-surface p-6 shadow-[var(--shadow-sm)]',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Container({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('mx-auto w-full max-w-[var(--container-max)] px-[var(--space-page-x)]', className)}>
      {children}
    </div>
  );
}
