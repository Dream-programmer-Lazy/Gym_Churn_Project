import { cn } from '@/lib/utils';

export function UiSkeleton({ className, ...props }) {
  return <span data-slot="skeleton" aria-hidden className={cn('block animate-pulse rounded-md bg-surface-3', className)} {...props} />;
}
