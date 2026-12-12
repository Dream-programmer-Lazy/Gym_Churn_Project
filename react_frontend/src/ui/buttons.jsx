import { useEffect, useState } from 'react';
import { Check, Copy, Loader2, Moon, MoreHorizontal, RefreshCw, Sun } from 'lucide-react';
import { UiButton } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { usePrefs, useT } from '@/lib/prefs';
import { cn } from '@/lib/utils';

/** Nút có biểu tượng bên trái / phải và trạng thái đang chạy. variant: primary | secondary | ghost | danger | danger-ghost | soft */
export function Button({ variant = 'secondary', size = 'md', icon: Icon, iconRight: IconRight, loading, children, className, disabled, ...rest }) {
  const iconSize = size === 'lg' ? 16 : 15;
  return (
    <UiButton variant={variant} size={size} className={className} disabled={loading || disabled} aria-busy={loading || undefined} {...rest}>
      {loading ? <Loader2 size={iconSize} className="animate-spin" aria-hidden /> : Icon && <Icon size={iconSize} aria-hidden />}
      {children && <span>{children}</span>}
      {IconRight && <IconRight size={iconSize} aria-hidden />}
    </UiButton>
  );
}

/**
 * "Cập nhật danh sách hội viên": tải lại danh sách từ máy chủ (không chấm lại, không ghi gì).
 * Dùng sau khi thêm / xóa / sửa hội viên ở nơi khác (máy khác, nhập file) để thấy ngay thay đổi.
 * sources: các kết quả useApi của màn hình; nút quay trong lúc đang tải lại.
 */
export function RefreshButton({ sources }) {
  const t = useT();
  const busy = sources.some((s) => s.loading && s.data);
  return (
    <Button icon={RefreshCw} loading={busy} onClick={() => sources.forEach((s) => s.reload())}>{t('common.refreshList')}</Button>
  );
}

export function IconButton({ icon: Icon, label, size = 16, className, ...rest }) {
  return (
    <UiButton variant="ghost" size="icon-sm" className={cn('text-muted', className)} aria-label={label} title={label} {...rest}>
      <Icon size={size} aria-hidden />
    </UiButton>
  );
}

/** Nút đổi giao diện sáng / tối */
export function ThemeToggle({ className }) {
  const { t, theme, setTheme } = usePrefs();
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <IconButton icon={theme === 'dark' ? Sun : Moon} className={cn('size-9 border border-border bg-surface', className)}
      onClick={() => setTheme(next)} label={t(next === 'dark' ? 'common.toDark' : 'common.toLight')} />
  );
}

/** Nút "…" mở menu phụ cho thao tác ít dùng hoặc nguy hiểm (vd. Xóa). items: [{ label, icon, onClick, danger }] */
export function MoreMenu({ label, items }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <UiButton variant="secondary" size="icon" aria-label={label} title={label}><MoreHorizontal size={16} aria-hidden /></UiButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent aria-label={label}>
        {items.map(({ label: text, icon: Icon, onClick, danger }) => (
          <DropdownMenuItem key={text} danger={danger} onSelect={onClick}>
            {Icon && <Icon aria-hidden />}{text}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function CopyButton({ value, label, variant = 'ghost', size = 'sm' }) {
  const t = useT();
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!done) return undefined;
    const id = setTimeout(() => setDone(false), 1600);
    return () => clearTimeout(id);
  }, [done]);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = value;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    setDone(true);
  };
  return (
    <Button variant={variant} size={size} icon={done ? Check : Copy} onClick={copy} aria-live="polite"
      className={cn(done && 'text-healthy-text')}>
      {done ? t('common.copied') : (label ?? t('common.copy'))}
    </Button>
  );
}
