import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { onRowLinkClick } from '@/lib/rowLink';
import { cn } from '@/lib/utils';

export { Table, TableBody, TableCell, TableHead, TableHeader, TableRow };

/** Thanh trên bảng: bộ lọc bên trái, ô tìm kiếm bên phải */
export function TableToolbar({ children, className }) {
  return <div className={cn('flex flex-wrap items-center gap-3 border-b border-border px-5 py-3', className)}>{children}</div>;
}

/** Chân bảng: số dòng + phân trang */
export function TableFoot({ children, className }) {
  return <div className={cn('tabular flex flex-wrap items-center justify-between gap-3 border-t border-border px-5 py-3 text-[13px] text-subtle', className)}>{children}</div>;
}

/** Tiêu đề cột bấm để sắp xếp. sort = { key, dir } */
export function SortHead({ k, sort, onSort, children, num, className }) {
  const on = sort.key === k;
  const Icon = !on ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <TableHead className={cn(num && 'text-right', className)} aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button type="button" onClick={() => onSort(k)}
        className={cn('group inline-flex cursor-pointer items-center gap-1 rounded-sm transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          on && 'text-foreground', num && 'flex-row-reverse')}>
        {children}
        <Icon size={12} className={cn(!on && 'opacity-0 transition-opacity group-hover:opacity-60')} aria-hidden />
      </button>
    </TableHead>
  );
}

/** Ô tên hội viên: liên kết (mở được tab mới) + dòng phụ (số điện thoại…) */
export function NameCell({ href, name, sub }) {
  return (
    <TableCell>
      <a href={href} onClick={onRowLinkClick} className="whitespace-nowrap font-semibold text-foreground hover:underline">{name}</a>
      {sub && <div className="tabular mt-0.5 text-xs text-subtle">{sub}</div>}
    </TableCell>
  );
}
