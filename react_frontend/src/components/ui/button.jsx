/* eslint-disable react-refresh/only-export-components */
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

/**
 * Nút (shadcn/ui). Dùng buttonVariants() cho <Link> trông như nút:
 *   <Link className={buttonVariants({ variant: 'primary', size: 'lg' })}>…</Link>
 */
const variants = cva(
  'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-transparent font-semibold '
  + 'transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.98] '
  + 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background '
  + 'disabled:pointer-events-none disabled:opacity-50 [&_svg]:shrink-0 cursor-pointer',
  {
    variants: {
      variant: {
        primary: 'bg-primary text-primary-foreground shadow-card hover:bg-primary-hover',
        secondary: 'border-border-strong bg-surface text-foreground shadow-card hover:border-subtle hover:bg-surface-2',
        ghost: 'text-muted hover:bg-surface-3 hover:text-foreground',
        danger: 'bg-high text-on-danger shadow-card hover:brightness-95',
        'danger-ghost': 'text-high-text hover:bg-high-soft',
        soft: 'bg-primary-soft text-primary-text hover:brightness-[0.97]',
      },
      size: {
        sm: 'h-8 px-2.5 text-xs',
        md: 'h-9 px-3.5 text-[13px]',
        lg: 'h-11 px-5 text-sm',
        icon: 'size-9 p-0',
        'icon-sm': 'size-8 p-0',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'md' },
  },
);

/** Luôn gộp class qua cn() để class sau thắng class trước (vd. màu viền của biến thể thắng border-transparent) */
export const buttonVariants = (opts) => cn(variants(opts));

export function UiButton({ className, variant, size, asChild = false, ...props }) {
  const Comp = asChild ? Slot : 'button';
  return <Comp data-slot="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
