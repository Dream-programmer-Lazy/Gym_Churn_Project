/**
 * BỘ COMPONENT DÙNG CHUNG
 * Mọi màn hình chỉ dùng các component này + class trong styles/ui.css, không tự đặt màu / bóng đổ riêng.
 */
import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertCircle, Check, ChevronLeft, ChevronRight, Copy, Inbox, Loader2, MoreHorizontal, Search, X } from 'lucide-react';
import { useT } from '../lib/prefs';

const cx = (...parts) => parts.filter(Boolean).join(' ');

/* ------------------------------ Button ------------------------------ */
export function Button({ variant = 'secondary', size = 'md', icon: Icon, iconRight: IconRight, loading, children, className, ...rest }) {
  return (
    <button className={cx('btn', `btn-${variant}`, `btn-${size}`, className)} disabled={loading || rest.disabled} {...rest}>
      {loading ? <Loader2 size={15} className="spin" aria-hidden /> : Icon && <Icon size={15} aria-hidden />}
      {children && <span>{children}</span>}
      {IconRight && <IconRight size={15} aria-hidden />}
    </button>
  );
}

export function IconButton({ icon: Icon, label, size = 16, className, ...rest }) {
  return (
    <button className={cx('icon-btn', className)} aria-label={label} title={label} {...rest}>
      <Icon size={size} aria-hidden />
    </button>
  );
}

/** Nút "…" mở menu phụ cho các thao tác ít dùng hoặc nguy hiểm (vd. Xóa). items: [{ label, icon, onClick, danger }] */
export function MoreMenu({ label, items }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const triggerRef = useRef(null);

  const close = (refocus) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return undefined;
    // Mở menu thì đưa con trỏ bàn phím vào mục đầu tiên
    ref.current?.querySelector('[role="menuitem"]')?.focus();
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    // Esc đóng menu dù con trỏ bàn phím đang ở đâu, rồi trả con trỏ về nút "…"
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); triggerRef.current?.focus(); } };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const onMenuKey = (e) => {
    const list = [...ref.current.querySelectorAll('[role="menuitem"]')];
    const i = list.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length]?.focus(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); list[(i - 1 + list.length) % list.length]?.focus(); }
    else if (e.key === 'Home') { e.preventDefault(); list[0]?.focus(); }
    else if (e.key === 'End') { e.preventDefault(); list[list.length - 1]?.focus(); }
    else if (e.key === 'Tab') close(false);
  };

  return (
    <div className="menu-anchor" ref={ref}>
      <button ref={triggerRef} className="btn btn-secondary btn-md btn-icon-only" aria-label={label} title={label}
        aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        onKeyDown={(e) => { if (e.key === 'ArrowDown' && !open) { e.preventDefault(); setOpen(true); } }}>
        <MoreHorizontal size={16} aria-hidden />
      </button>
      {open && (
        <div className="popover menu-popover" role="menu" aria-label={label} onKeyDown={onMenuKey}>
          {items.map(({ label: text, icon: Icon, onClick, danger }) => (
            <button key={text} className={cx('menu-item', danger && 'is-danger')} role="menuitem" tabIndex={-1}
              onClick={() => { close(true); onClick(); }}>
              {Icon && <Icon size={15} aria-hidden />}{text}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Ô tìm kiếm có kính lúp. Chữ đang gõ giữ trong state riêng để gõ tiếng Việt (Telex/VNI) không mất ký tự;
 * chỉ báo ra ngoài (vd. ghi lên URL) sau khi ngừng gõ `delay` ms, hoặc ngay khi nhấn Enter / rời ô.
 * Rời ô luôn xảy ra trước khi bấm sang trang khác, nên chữ vừa gõ không bị mất khi chuyển trang.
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
    const id = setTimeout(() => { setSent(text); onChangeRef.current(text); }, delay);
    return () => clearTimeout(id);
  }, [text, sent, delay]);

  return (
    <label className="search-input">
      <Search size={14} aria-hidden />
      <span className="sr-only">{placeholder}</span>
      <Input type="search" placeholder={placeholder} value={text} onChange={(e) => setText(e.target.value)}
        onBlur={() => commit(text)} onKeyDown={(e) => { if (e.key === 'Enter') commit(text); }} />
    </label>
  );
}

/* ------------------------------ Badges ------------------------------ */
export function RiskBadge({ level, size = 'md' }) {
  const t = useT();
  return (
    <span className={cx('risk-badge', `risk-${level}`, size === 'sm' && 'risk-badge-sm')}>
      <span className="risk-dot" aria-hidden />
      {t(`level.${level}`)}
    </span>
  );
}

/** Điểm nguy cơ 0–100 kèm thanh ngang */
export function RiskScore({ score, level, showBar = true }) {
  if (score === null || score === undefined) return <span className="subtle">–</span>;
  return (
    <span className="risk-score">
      <span className="num risk-score-value">{score}%</span>
      {showBar && (
        <span className="risk-bar" aria-hidden>
          <span className={cx('risk-bar-fill', `fill-${level}`)} style={{ width: `${Math.max(3, score)}%` }} />
        </span>
      )}
    </span>
  );
}

/** Mốc thang điểm đặt đúng vị trí: 50 = Cần lưu ý, 70 = Nguy cơ cao */
export function ScoreTicks() {
  return (
    <div className="score-ticks num" aria-hidden>
      {[0, 50, 70, 100].map((v) => <span key={v} style={{ left: `${v}%` }}>{v}%</span>)}
    </div>
  );
}

export function OutreachPill({ status = 'none' }) {
  const t = useT();
  return <span className={cx('pill', `pill-${status}`)}>{t(`outreach.${status}`)}</span>;
}

export function Tag({ children, tone = 'neutral' }) {
  return <span className={cx('tag', `tag-${tone}`)}>{children}</span>;
}

/* ------------------------------ Form ------------------------------ */
export function Field({ label, hint, error, children, htmlFor, optional }) {
  const t = useT();
  return (
    <div className={cx('field', error && 'has-error')}>
      {label && (
        <label className="field-label" htmlFor={htmlFor}>
          {label}
          {optional && <span className="field-optional">{t('common.optional')}</span>}
        </label>
      )}
      {children}
      {error ? <p className="field-error" role="alert">{error}</p> : hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

export function Input({ suffix, className, ...rest }) {
  if (!suffix) return <input className={cx('input', className)} {...rest} />;
  return (
    <div className="input-group">
      <input className={cx('input', className)} {...rest} />
      <span className="input-suffix">{suffix}</span>
    </div>
  );
}

export function Select({ className, children, ...rest }) {
  return <select className={cx('select', className)} {...rest}>{children}</select>;
}

export function Textarea({ className, ...rest }) {
  return <textarea className={cx('textarea', className)} {...rest} />;
}

/** Nhóm nút chọn một (thay cho radio) */
export function Segmented({ options, value, onChange, label, size = 'md' }) {
  return (
    <div className={cx('segmented', size === 'sm' && 'segmented-sm')} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          className="segmented-item"
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {o.count !== undefined && <span className="segmented-count num">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Tabs({ tabs, value, onChange }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((tab) => (
        <button key={tab.value} role="tab" aria-selected={value === tab.value} className="tab" onClick={() => onChange(tab.value)}>
          {tab.label}
        </button>
      ))}
    </div>
  );
}

/** Kết quả cuộc gọi bấm một chạm. Bấm lại nút đang chọn để bỏ chọn (về "Chưa liên hệ"). */
const CALL_RESULTS = ['contacted', 'scheduled', 'no_response', 'renewed'];
export function ResultChips({ value, onChange, disabled, label }) {
  const t = useT();
  return (
    <div className="chips" role="group" aria-label={label || t('outreach.label')}>
      {CALL_RESULTS.map((s) => (
        <button key={s} type="button" className={cx('chip', value === s && 'is-on')} aria-pressed={value === s}
          disabled={disabled} onClick={() => onChange(value === s ? 'none' : s)}>
          {t(`outreach.${s}`)}
        </button>
      ))}
    </div>
  );
}

/**
 * Thẻ gọi: điểm và mức nguy cơ bên trái; tên, số điện thoại, lý do ở giữa; nút hoặc ô trạng thái bên phải
 * (trên điện thoại xuống hàng dưới, cao 44px). name có thể là một liên kết.
 */
export function CallCard({ score, level, name, phone, why, meta, children, action, flat = false }) {
  const t = useT();
  return (
    <article className={cx('call-card', flat && 'is-flat')}>
      <div className="call-card-score">
        <span className={cx('call-card-pct num', `lv-${level}`)}>{score === null || score === undefined ? '–' : `${score}%`}</span>
        <span className={cx('call-card-level', `lv-${level}`)}>{t(`level.${level}`)}</span>
      </div>
      <div className="call-card-main">
        <div className="call-card-head">{name}{phone && <span className="call-card-phone num">{phone}</span>}</div>
        {why && <p className="call-card-why">{why}</p>}
        {meta && <p className="call-card-meta">{meta}</p>}
        {children}
      </div>
      {action && <div className="call-card-act">{action}</div>}
    </article>
  );
}

/* ------------------------------ Layout bits ------------------------------ */
export function PageHeader({ title, description, actions, children }) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        <h1 className="page-title">{title}</h1>
        {description && <p className="page-desc">{description}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
      {children}
    </header>
  );
}

export function Card({ title, description, actions, children, className, padded = true, as: Tag = 'section' }) {
  return (
    <Tag className={cx('card', className)}>
      {(title || actions) && (
        <div className="card-head">
          <div>
            {title && <h2 className="card-title">{title}</h2>}
            {description && <p className="card-desc">{description}</p>}
          </div>
          {actions && <div className="card-actions">{actions}</div>}
        </div>
      )}
      <div className={padded ? 'card-body' : undefined}>{children}</div>
    </Tag>
  );
}

export function KpiTile({ label, value, sub, tone }) {
  return (
    <div className={cx('kpi', tone && `kpi-${tone}`)}>
      <div className="kpi-label">
        {tone && <span className={cx('risk-dot', `dot-${tone}`)} aria-hidden />}
        {label}
      </div>
      <div className="kpi-value num">{value}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, text, action }) {
  return (
    <div className="empty">
      <div className="empty-icon"><Icon size={18} aria-hidden /></div>
      <div className="empty-title">{title}</div>
      {text && <p className="empty-text">{text}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  const t = useT();
  return (
    <div className="error-state" role="alert">
      <AlertCircle size={16} aria-hidden />
      <span>{message}</span>
      {onRetry && <Button size="sm" onClick={onRetry}>{t('common.retry')}</Button>}
    </div>
  );
}

export function Skeleton({ width = '100%', height = 12, className }) {
  return <span className={cx('skeleton', className)} style={{ width, height }} aria-hidden />;
}

export function TableSkeleton({ rows = 6, cols = 5 }) {
  return (
    <div className="table-skeleton" aria-busy="true">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="table-skeleton-row">
          {Array.from({ length: cols }).map((__, c) => <Skeleton key={c} width={c === 0 ? '70%' : '50%'} />)}
        </div>
      ))}
    </div>
  );
}

export function Pagination({ page, pageCount, onChange }) {
  const t = useT();
  if (pageCount <= 1) return null;
  return (
    <div className="pagination">
      <span className="subtle num">{t('common.page', { p: page, n: pageCount })}</span>
      <IconButton icon={ChevronLeft} label={t('common.prev')} disabled={page <= 1} onClick={() => onChange(page - 1)} />
      <IconButton icon={ChevronRight} label={t('common.next')} disabled={page >= pageCount} onClick={() => onChange(page + 1)} />
    </div>
  );
}

export function Avatar({ text, size = 28 }) {
  return <span className="avatar" style={{ width: size, height: size, fontSize: Math.max(12, Math.round(size * 0.42)) }}>{text}</span>;
}

/* ------------------------------ Copy ------------------------------ */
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
    <Button variant={variant} size={size} icon={done ? Check : Copy} onClick={copy} aria-live="polite">
      {done ? t('common.copied') : (label ?? t('common.copy'))}
    </Button>
  );
}

export function OfferCode({ code }) {
  return (
    <span className="offer-code">
      <span className="mono">{code}</span>
      <CopyButton value={code} label="" />
    </span>
  );
}

/* ------------------------------ Overlays ------------------------------ */
function useOverlay(open, onClose) {
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.activeElement;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    const id = setTimeout(() => {
      const el = ref.current?.querySelector('[data-autofocus], input, select, textarea, button:not(.overlay-close)');
      el?.focus();
    }, 0);
    return () => {
      clearTimeout(id);
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
      prev?.focus?.();
    };
  }, [open, onClose]);
  return ref;
}

export function Dialog({ open, onClose, title, description, children, footer, width = 480 }) {
  const t = useT();
  const ref = useOverlay(open, onClose);
  const titleId = useId();
  if (!open) return null;
  return createPortal(
    <div className="overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref} style={{ maxWidth: width }}>
        <div className="dialog-head">
          <div>
            <h2 className="dialog-title" id={titleId}>{title}</h2>
            {description && <p className="dialog-desc">{description}</p>}
          </div>
          <IconButton icon={X} label={t('common.close')} onClick={onClose} className="overlay-close" />
        </div>
        {children && <div className="dialog-body">{children}</div>}
        {footer && <div className="dialog-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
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

export function Drawer({ open, onClose, title, description, children, footer }) {
  const t = useT();
  const ref = useOverlay(open, onClose);
  const titleId = useId();
  if (!open) return null;
  return createPortal(
    <div className="overlay overlay-drawer" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref}>
        <div className="drawer-head">
          <div>
            <h2 className="dialog-title" id={titleId}>{title}</h2>
            {description && <p className="dialog-desc">{description}</p>}
          </div>
          <IconButton icon={X} label={t('common.close')} onClick={onClose} className="overlay-close" />
        </div>
        <div className="drawer-body">{children}</div>
        {footer && <div className="drawer-foot">{footer}</div>}
      </aside>
    </div>,
    document.body,
  );
}
