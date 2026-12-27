import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const alertVariants = cva(
  'rounded-[var(--radius-md)] border px-4 py-3 text-[13px] leading-snug',
  {
    variants: {
      variant: {
        error: 'border-destructive/20 bg-[var(--destructive-bg)] text-destructive',
        success: 'border-success/20 bg-[var(--success-bg)] text-success',
        warning: 'border-warning/20 bg-[var(--warning-bg)] text-warning',
        info: 'border-info/20 bg-[var(--info-bg)] text-info',
      },
    },
    defaultVariants: { variant: 'info' },
  },
);

export interface AlertProps
  extends HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {}

export function Alert({ className, variant, ...props }: AlertProps) {
  return <div role="alert" className={cn(alertVariants({ variant, className }))} {...props} />;
}
