import { useEffect, useId, useRef, useState } from 'react';
import { m } from 'motion/react';
import { Search } from 'lucide-react';
import { UiInput, UiSelect, UiTextarea } from '@/components/ui/input';
import { useT } from '@/lib/prefs';
import { cn } from '@/lib/utils';

export function Field({ label, hint, error, children, htmlFor, optional, className }) {
  const t = useT();
  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      {label && (
        <label className="flex items-baseline gap-2 text-[13px] font-medium text-foreground" htmlFor={htmlFor}>
          {label}
          {optional && <span className="text-xs font-normal text-subtle">{t('common.optional')}</span>}
        </label>
      )}
      {children}
      {error
        ? <p className="text-xs text-high-text" role="alert">{error}</p>
        : hint && <p className="text-xs text-muted [&_a]:font-medium [&_a]:text-primary-text hover:[&_a]:underline">{hint}</p>}
    </div>
  );
}

/** Ô nhập; suffix = đơn vị hiển thị bên phải (tháng, buổi/tuần…) */
export function Input({ suffix, className, ...rest }) {
  if (!suffix) return <UiInput className={className} {...rest} />;
  return (
    <div className="relative flex items-center">
      <UiInput className={cn('pr-20', className)} {...rest} />
      <span className="pointer-events-none absolute right-3 text-xs text-subtle">{suffix}</span>
    </div>
  );
}

export function Select({ className, children, ...rest }) {
  return <UiSelect className={className} {...rest}>{children}</UiSelect>;
}

export function Textarea({ className, ...rest }) {
  return <UiTextarea className={className} {...rest} />;
}

/**
 * Nhóm nút chọn một (thay cho radio). Nền của mục đang chọn trượt sang mục mới (Motion, layoutId).
 * full: giãn hết chiều ngang, các mục chia đều.
 */
export function Segmented({ options, value, onChange, label, size = 'md', full = false, className }) {
  const id = useId();
  return (
    <div role="radiogroup" aria-label={label}
      className={cn('inline-flex items-center gap-0.5 rounded-lg border border-border bg-surface-3 p-0.5', full ? 'flex w-full' : 'w-fit self-start', className)}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <button key={String(o.value)} type="button" role="radio" aria-checked={on} onClick={() => onChange(o.value)}
            className={cn('relative inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-md font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[13px]', full && 'flex-1',
              on ? 'text-foreground' : 'text-muted hover:text-foreground')}>
            {on && (
              <m.span layoutId={`seg-${id}`} className="absolute inset-0 rounded-md border border-border bg-surface shadow-card"
                transition={{ type: 'spring', bounce: 0.15, duration: 0.35 }} aria-hidden />
            )}
            <span className={cn('relative', on && 'font-semibold')}>{o.label}</span>
            {o.count !== undefined && <span className="tabular relative text-xs text-subtle">{o.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/** Thanh tab: gạch chân trượt theo tab đang chọn */
export function Tabs({ tabs, value, onChange }) {
  const id = useId();
  return (
    <div className="mb-6 flex gap-6 border-b border-border" role="tablist">
      {tabs.map((tab) => {
        const on = value === tab.value;
        return (
          <button key={tab.value} role="tab" aria-selected={on} onClick={() => onChange(tab.value)}
            className={cn('relative -mb-px cursor-pointer pb-3 pt-1 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              on ? 'text-foreground' : 'text-muted hover:text-foreground')}>
            {tab.label}
            {on && <m.span layoutId={`tab-${id}`} className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-primary" aria-hidden />}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Ô tìm kiếm có kính lúp. Chữ đang gõ giữ trong state riêng để gõ tiếng Việt (Telex/VNI) không mất ký tự;
 * chỉ báo ra ngoài (vd. ghi lên URL) sau khi ngừng gõ `delay` ms, hoặc ngay khi nhấn Enter / rời ô.
 */
export function SearchBox({ value, onChange, placeholder, delay = 300 }) {
  const [text, setText] = useState(value);
  const [seen, setSeen] = useState(value);
  const [sent, setSent] = useState(value);

  // Giá trị bên ngoài đổi mà không phải do ô này gửi (vd. bấm Quay lại, Xóa bộ lọc) -> hiển thị theo
  if (value !== seen) {
    setSeen(value);
    if (value !== sent) { setText(value); setSent(value); }
  }

  // Giữ onChange mới nhất trong ref để trang cha vẽ lại không làm bộ đếm chạy lại từ đầu
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; });

  const commit = (v) => {
    if (v === sent) return;
    setSent(v);
    onChangeRef.current(v);
  };

  useEffect(() => {
    if (text === sent) return undefined;
    const tid = setTimeout(() => { setSent(text); onChangeRef.current(text); }, delay);
    return () => clearTimeout(tid);
  }, [text, sent, delay]);

  return (
    <label className="relative flex min-w-60 items-center">
      <Search size={15} className="pointer-events-none absolute left-3 text-subtle" aria-hidden />
      <span className="sr-only">{placeholder}</span>
      <UiInput type="search" placeholder={placeholder} value={text} className="h-9 pl-9 text-[13px]"
        onChange={(e) => setText(e.target.value)} onBlur={() => commit(text)} onKeyDown={(e) => { if (e.key === 'Enter') commit(text); }} />
    </label>
  );
}
