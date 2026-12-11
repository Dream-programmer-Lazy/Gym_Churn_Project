import { m } from 'motion/react';
import { AlertCircle, ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import { Card as UiCard, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { UiSkeleton } from '@/components/ui/skeleton';
import { useT } from '@/lib/prefs';
import { cn } from '@/lib/utils';
import { Button, IconButton } from './buttons';

export function PageHeader({ title, description, actions, children, className }) {
  return (
    <header className={cn('mb-6 flex flex-wrap items-end justify-between gap-6', className)}>
      <div className="min-w-0">
        <h1 className="text-2xl font-bold leading-8 tracking-tight">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      {children}
    </header>
  );
}

export function Card({ title, description, actions, children, className, padded = true, as = 'section' }) {
  return (
    <UiCard as={as} className={cn(!padded && 'overflow-hidden', className)}>
      {(title || actions) && (
        <CardHeader>
          <div className="min-w-0">
            {title && <CardTitle>{title}</CardTitle>}
            {description && <CardDescription>{description}</CardDescription>}
          </div>
          {actions && <CardAction>{actions}</CardAction>}
        </CardHeader>
      )}
      <div className={padded ? 'p-5' : undefined}>{children}</div>
    </UiCard>
  );
}

const DOT = { high: 'bg-high', watch: 'bg-watch', healthy: 'bg-healthy', pending: 'bg-subtle' };

/** Ô số liệu. Dùng trong <KpiRow> (hàng ô liền nhau) hoặc đứng riêng. */
export function KpiTile({ label, value, sub, tone, className }) {
  return (
    <m.div className={cn('flex min-w-0 flex-col gap-1 px-5 py-4', className)}
      initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }}>
      <div className="flex items-center gap-2 text-xs font-medium text-muted">
        {tone && <span className={cn('size-2 rounded-full', DOT[tone])} aria-hidden />}
        {label}
      </div>
      <div className="tabular text-[26px] font-bold leading-8 tracking-tight">{value}</div>
      {sub && <div className="text-xs text-subtle">{sub}</div>}
    </m.div>
  );
}

/** Hàng ô số liệu trong một khung, ngăn cách bằng đường kẻ */
export function KpiRow({ children, cols, className }) {
  return (
    <div className={cn('grid overflow-hidden rounded-xl border border-border bg-surface shadow-card max-md:grid-cols-2! divide-x divide-border max-md:divide-x-0 max-md:gap-px max-md:bg-border', className)}
      style={{ gridTemplateColumns: `repeat(${cols || 4}, minmax(0, 1fr))` }}>
      {children}
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, text, action }) {
  return (
    <div className="flex flex-col items-center gap-1.5 px-6 py-12 text-center">
      <div className="mb-2 grid size-10 place-items-center rounded-lg border border-border bg-surface-2 text-muted"><Icon size={18} aria-hidden /></div>
      <div className="font-semibold">{title}</div>
      {text && <p className="max-w-sm text-[13px] text-muted">{text}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  const t = useT();
  return (
    <div className="flex items-center gap-2.5 rounded-lg border border-high/30 bg-high-soft px-3.5 py-2.5 text-[13px] text-high-text" role="alert">
      <AlertCircle size={16} className="shrink-0" aria-hidden />
      <span className="flex-1">{message}</span>
      {onRetry && <Button size="sm" onClick={onRetry}>{t('common.retry')}</Button>}
    </div>
  );
}

export function Skeleton({ width = '100%', height = 12, className }) {
  return <UiSkeleton className={cn('inline-block', className)} style={{ width, height }} />;
}

export function TableSkeleton({ rows = 6, cols = 5 }) {
  return (
    <div className="py-2" aria-busy="true">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="grid gap-4 border-b border-border px-5 py-3.5 last:border-0"
          style={{ gridTemplateColumns: `2fr repeat(${cols - 1}, 1fr)` }}>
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
    <div className="flex items-center gap-1">
      <span className="tabular mr-2 text-[13px] text-subtle">{t('common.page', { p: page, n: pageCount })}</span>
      <IconButton icon={ChevronLeft} label={t('common.prev')} disabled={page <= 1} onClick={() => onChange(page - 1)} />
      <IconButton icon={ChevronRight} label={t('common.next')} disabled={page >= pageCount} onClick={() => onChange(page + 1)} />
    </div>
  );
}

export function Avatar({ text, size = 28 }) {
  return (
    <span className="inline-grid shrink-0 place-items-center rounded-full bg-primary-soft font-semibold text-primary-text"
      style={{ width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.4)) }}>
      {text}
    </span>
  );
}
