import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex cursor-pointer items-center justify-center gap-2 whitespace-nowrap font-medium transition-all duration-[var(--duration-normal)] outline-none focus-visible:shadow-[var(--shadow-focus-ring)] disabled:pointer-events-none disabled:opacity-55',
  {
    variants: {
      variant: {
        primary:
          'bg-[#171717] text-[#ffffff] hover:bg-[#000000] active:scale-[0.985] shadow-[0_1px_2px_rgba(0,0,0,0.08)]',
        secondary:
          'bg-[#f4f1eb] text-[#141414] hover:bg-[#ece9e2] border border-[#e7e5e0]',
        outline:
          'border border-[#d4d3ce] bg-white text-[#141414] hover:border-[#171717] hover:bg-[#faf9f7] active:scale-[0.985]',
        ghost: 'text-[#525252] hover:text-[#141414] hover:bg-[#f4f1eb]',
        destructive:
          'bg-[#c81e1e] text-[#ffffff] hover:bg-[#a81818]',
        link: 'text-[#141414] underline-offset-4 hover:underline p-0 h-auto',
      },
      size: {
        sm: 'h-8 px-3 text-[12.5px] rounded-[var(--radius-sm)]',
        md: 'h-9 px-3.5 text-[13px] rounded-[var(--radius-md)]',
        lg: 'h-[var(--button-height)] px-4 text-[13.5px] rounded-[var(--radius-md)]',
        icon: 'h-9 w-9 rounded-full',
      },
      fullWidth: {
        true: 'w-full',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'lg',
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, fullWidth, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size, fullWidth, className }))}
        {...props}
      />
    );
  },
);
Button.displayName = 'Button';
export { buttonVariants };
