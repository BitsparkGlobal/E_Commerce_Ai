import { BRAND_CONFIG } from '@/config/brand.config';
import { cn } from '@/lib/utils';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function Logo({ className, size = 'md' }: LogoProps) {
  const sizes = {
    sm: 'text-[15px]',
    md: 'text-[19px]',
    lg: 'text-[23px]',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center font-semibold tracking-[var(--tracking-brand)] text-foreground select-none',
        sizes[size],
        className,
      )}
    >
      {BRAND_CONFIG.name}
    </span>
  );
}
