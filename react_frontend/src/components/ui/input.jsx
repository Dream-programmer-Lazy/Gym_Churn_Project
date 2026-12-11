import { cn } from '@/lib/utils';

const base = 'w-full min-w-0 rounded-md border border-border-strong bg-surface px-3 text-sm text-foreground shadow-card '
  + 'placeholder:text-subtle transition-[border-color,box-shadow] duration-150 '
  + 'focus-visible:border-primary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-primary/15 '
  + 'aria-invalid:border-high aria-invalid:ring-high/15 disabled:cursor-not-allowed disabled:opacity-60';

export function UiInput({ className, ...props }) {
  return <input data-slot="input" className={cn(base, 'h-9', className)} {...props} />;
}
export function UiTextarea({ className, ...props }) {
  return <textarea data-slot="textarea" className={cn(base, 'min-h-24 py-2 leading-relaxed', className)} {...props} />;
}
export function UiSelect({ className, ...props }) {
  return <select data-slot="select" className={cn(base, 'h-9 cursor-pointer appearance-none bg-[length:12px] bg-[right_10px_center] bg-no-repeat pr-8 select-chevron', className)} {...props} />;
}
