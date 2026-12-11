import { cn } from '@/lib/utils';

/** Bảng (shadcn/ui). Hàng có thể bấm: thêm data-link="true" cho TableRow */
export function Table({ className, ...props }) {
  return (
    <div data-slot="table-container" className="relative w-full overflow-x-auto">
      <table data-slot="table" className={cn('w-full caption-bottom border-collapse text-[13px]', className)} {...props} />
    </div>
  );
}
export function TableHeader({ className, ...props }) {
  return <thead data-slot="table-header" className={cn('[&_tr]:border-b [&_tr]:border-border', className)} {...props} />;
}
export function TableBody({ className, ...props }) {
  return <tbody data-slot="table-body" className={cn('[&_tr:last-child]:border-0', className)} {...props} />;
}
export function TableRow({ className, ...props }) {
  return (
    <tr data-slot="table-row"
      className={cn('border-b border-border transition-colors data-[link=true]:cursor-pointer data-[link=true]:hover:bg-surface-2 data-[state=selected]:bg-primary-soft', className)}
      {...props} />
  );
}
export function TableHead({ className, ...props }) {
  return (
    <th data-slot="table-head"
      className={cn('h-10 whitespace-nowrap bg-surface-2 px-3 text-left align-middle text-xs font-semibold text-muted first:pl-5 last:pr-5', className)}
      {...props} />
  );
}
export function TableCell({ className, ...props }) {
  return <td data-slot="table-cell" className={cn('px-3 py-3 align-middle first:pl-5 last:pr-5', className)} {...props} />;
}
