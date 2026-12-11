import { cn } from '@/lib/utils';

/** Thẻ (shadcn/ui): Card > CardHeader (CardTitle, CardDescription, CardAction) > CardContent > CardFooter */
export function Card({ className, as: Comp = 'section', ...props }) {
  return <Comp data-slot="card" className={cn('min-w-0 rounded-xl border border-border bg-surface shadow-card', className)} {...props} />;
}
export function CardHeader({ className, ...props }) {
  return <div data-slot="card-header" className={cn('flex flex-wrap items-start justify-between gap-3 border-b border-border px-5 py-4', className)} {...props} />;
}
export function CardTitle({ className, ...props }) {
  return <h2 data-slot="card-title" className={cn('text-[15px] font-semibold leading-6 text-foreground', className)} {...props} />;
}
export function CardDescription({ className, ...props }) {
  return <p data-slot="card-description" className={cn('mt-0.5 text-[13px] text-muted', className)} {...props} />;
}
export function CardAction({ className, ...props }) {
  return <div data-slot="card-action" className={cn('flex flex-wrap items-center gap-2', className)} {...props} />;
}
export function CardContent({ className, ...props }) {
  return <div data-slot="card-content" className={cn('p-5', className)} {...props} />;
}
export function CardFooter({ className, ...props }) {
  return <div data-slot="card-footer" className={cn('flex items-center gap-2 border-t border-border px-5 py-3', className)} {...props} />;
}
