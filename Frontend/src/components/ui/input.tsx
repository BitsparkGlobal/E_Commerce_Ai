import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, error, ...props }, ref) => (
    <input
      ref={ref}
      aria-invalid={error || undefined}
      className={cn(
        'h-[var(--input-height)] w-full rounded-[var(--radius-md)] border border-[#d4d3ce] bg-white px-3 text-[13.5px] text-[#141414] outline-none transition-all duration-[var(--duration-fast)] placeholder:text-[#767676] focus:border-[#171717] focus:shadow-[0_0_0_3px_rgba(23,23,23,0.1)] disabled:bg-[#f4f1eb] disabled:opacity-70',
        error && 'border-[#c81e1e] focus:border-[#c81e1e]',
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = 'Input';
