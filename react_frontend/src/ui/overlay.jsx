import { useId, useRef } from 'react';
import { DialogContent, DialogDescription, DialogRoot, DialogTitle } from '@/components/ui/dialog';
import { useT } from '@/lib/prefs';
import { Button } from './buttons';

/** Mở ra thì đưa con trỏ vào: phần tử có data-initial-focus, rồi data-autofocus, rồi ô nhập / nút đầu tiên */
function useInitialFocus() {
  const ref = useRef(null);
  const onOpenAutoFocus = (e) => {
    const el = ref.current?.querySelector('[data-initial-focus]')
      || ref.current?.querySelector('[data-autofocus], input, select, textarea, [data-slot="button"]');
    if (el) { e.preventDefault(); el.focus(); }
  };
  return [ref, onOpenAutoFocus];
}

export function Dialog({ open, onClose, title, description, children, footer, width = 480 }) {
  const t = useT();
  const [ref, onOpenAutoFocus] = useInitialFocus();
  const descId = useId();
  return (
    <DialogRoot open={!!open} onOpenChange={(o) => { if (!o) onClose?.(); }}>
      <DialogContent ref={ref} style={{ maxWidth: width }} closeLabel={t('common.close')} onOpenAutoFocus={onOpenAutoFocus}
        aria-describedby={description ? descId : undefined}>
        <div className="px-6 pb-2 pr-12 pt-5">
          <DialogTitle className="text-base font-semibold leading-6">{title}</DialogTitle>
          {description && <DialogDescription id={descId} className="mt-1 text-[13px] text-muted">{description}</DialogDescription>}
        </div>
        {children && <div className="overflow-y-auto px-6 py-3">{children}</div>}
        {footer && <div className="flex justify-end gap-2 border-t border-border px-6 py-4">{footer}</div>}
      </DialogContent>
    </DialogRoot>
  );
}

export function ConfirmDialog({ open, onClose, onConfirm, title, description, confirmLabel, danger, loading }) {
  const t = useT();
  return (
    <Dialog open={open} onClose={onClose} title={title} description={description} width={420}
      footer={(
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading} data-autofocus>
            {confirmLabel || t('common.confirm')}
          </Button>
        </>
      )}
    />
  );
}

/** Ngăn kéo bên phải (form thêm / sửa) */
export function Drawer({ open, onClose, title, description, children, footer }) {
  const t = useT();
  const [ref, onOpenAutoFocus] = useInitialFocus();
  const descId = useId();
  return (
    <DialogRoot open={!!open} onOpenChange={(o) => { if (!o) onClose?.(); }}>
      <DialogContent side="right" ref={ref} closeLabel={t('common.close')} onOpenAutoFocus={onOpenAutoFocus}
        aria-describedby={description ? descId : undefined}>
        <div className="border-b border-border px-6 pb-4 pr-12 pt-5">
          <DialogTitle className="text-base font-semibold leading-6">{title}</DialogTitle>
          {description && <DialogDescription id={descId} className="mt-1 text-[13px] text-muted">{description}</DialogDescription>}
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
        {footer && <div className="flex justify-end gap-2 border-t border-border bg-surface-2 px-6 py-4">{footer}</div>}
      </DialogContent>
    </DialogRoot>
  );
}
