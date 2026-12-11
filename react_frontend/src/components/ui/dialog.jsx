import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Hộp thoại và ngăn kéo bên phải (shadcn/ui, dựa trên Radix Dialog): khóa cuộn trang, giữ con trỏ bàn phím bên trong,
 * Esc / bấm ra ngoài để đóng. Hiệu ứng mở/đóng bằng keyframes trong main.css.
 */
export const DialogRoot = DialogPrimitive.Root;
export const DialogTitle = DialogPrimitive.Title;
export const DialogDescription = DialogPrimitive.Description;

function Overlay({ className, ...props }) {
  return (
    <DialogPrimitive.Overlay
      className={cn('fixed inset-0 z-50 bg-[var(--overlay)] data-[state=open]:animate-[fade-in_150ms_ease-out] data-[state=closed]:animate-[fade-out_120ms_ease-in]', className)}
      {...props} />
  );
}

/** side: 'center' (hộp thoại) | 'right' (ngăn kéo) */
export function DialogContent({ className, children, side = 'center', closeLabel, ...props }) {
  return (
    <DialogPrimitive.Portal>
      <Overlay />
      <DialogPrimitive.Content
        className={cn(
          'fixed z-50 flex flex-col border border-border bg-surface text-foreground shadow-[var(--shadow-pop)] focus:outline-none',
          side === 'center'
            && 'left-1/2 top-1/2 max-h-[calc(100vh-48px)] w-[calc(100%-32px)] -translate-x-1/2 -translate-y-1/2 rounded-xl '
              + 'data-[state=open]:animate-[dialog-in_180ms_var(--ease-out)] data-[state=closed]:animate-[dialog-out_120ms_ease-in]',
          side === 'right'
            && 'inset-y-0 right-0 h-full w-full max-w-[480px] border-y-0 border-r-0 '
              + 'data-[state=open]:animate-[sheet-in_240ms_var(--ease-out)] data-[state=closed]:animate-[sheet-out_160ms_ease-in]',
          className,
        )}
        {...props}>
        {children}
        <DialogPrimitive.Close
          className="absolute right-3 top-3 grid size-8 cursor-pointer place-items-center rounded-md text-muted transition-colors hover:bg-surface-3 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={closeLabel}>
          <X size={16} aria-hidden />
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}
