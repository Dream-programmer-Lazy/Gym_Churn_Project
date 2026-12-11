import * as Menu from '@radix-ui/react-dropdown-menu';
import { cn } from '@/lib/utils';

/** Menu thả xuống (shadcn/ui, dựa trên Radix): điều hướng bằng phím mũi tên, Esc đóng, trả con trỏ về nút mở */
export const DropdownMenu = Menu.Root;
export const DropdownMenuTrigger = Menu.Trigger;

export function DropdownMenuContent({ className, sideOffset = 6, align = 'end', ...props }) {
  return (
    <Menu.Portal>
      <Menu.Content sideOffset={sideOffset} align={align}
        className={cn('z-50 min-w-44 rounded-lg border border-border-strong bg-surface p-1 text-foreground shadow-[var(--shadow-pop)] '
          + 'data-[state=open]:animate-[pop-in_140ms_var(--ease-out)]', className)}
        {...props} />
    </Menu.Portal>
  );
}
export function DropdownMenuItem({ className, danger, ...props }) {
  return (
    <Menu.Item
      className={cn('flex cursor-pointer select-none items-center gap-2 rounded-md px-2.5 py-2 text-[13px] outline-none transition-colors '
        + 'data-[highlighted]:bg-surface-3 [&_svg]:size-[15px] [&_svg]:text-muted',
        danger && 'text-high-text data-[highlighted]:bg-high-soft [&_svg]:text-high-text', className)}
      {...props} />
  );
}
export function DropdownMenuLabel({ className, ...props }) {
  return <Menu.Label className={cn('px-2.5 pb-1 pt-2 text-xs font-medium text-subtle', className)} {...props} />;
}
export function DropdownMenuSeparator({ className, ...props }) {
  return <Menu.Separator className={cn('-mx-1 my-1 h-px bg-border', className)} {...props} />;
}
