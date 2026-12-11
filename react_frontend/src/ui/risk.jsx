import { useT } from '@/lib/prefs';
import { cn } from '@/lib/utils';

import { levelSoft, levelSolid, levelText } from '@/lib/levelStyle';

export function RiskBadge({ level, size = 'md' }) {
  const t = useT();
  return (
    <span className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-md font-medium',
      size === 'sm' ? 'h-5 px-1.5 text-[11.5px]' : 'h-6 px-2 text-xs', levelSoft(level))}>
      <span className="size-1.5 shrink-0 rounded-full bg-current" aria-hidden />
      {t(`level.${level}`)}
    </span>
  );
}

/** Điểm nguy cơ 0–100 kèm thanh ngang */
export function RiskScore({ score, level, showBar = true }) {
  if (score === null || score === undefined) return <span className="text-subtle">–</span>;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="tabular min-w-9 text-right font-semibold">{score}%</span>
      {showBar && (
        <span className="h-1.5 w-12 overflow-hidden rounded-full bg-surface-3" aria-hidden>
          <span className={cn('block h-full rounded-full transition-[width] duration-500 ease-out', levelSolid(level))}
            style={{ width: `${Math.max(3, score)}%` }} />
        </span>
      )}
    </span>
  );
}

/** Mốc thang điểm đặt đúng vị trí: 50 = Cần lưu ý, 70 = Nguy cơ cao */
export function ScoreTicks() {
  return (
    <div className="tabular relative mt-1 h-4 text-[11px] text-subtle" aria-hidden>
      {[0, 50, 70, 100].map((v) => (
        <span key={v} className="absolute -translate-x-1/2 first:translate-x-0 last:-translate-x-full" style={{ left: `${v}%` }}>{v}%</span>
      ))}
    </div>
  );
}

const PILL = {
  none: 'border-border-strong text-muted',
  contacted: 'border-transparent bg-primary-soft text-primary-text',
  scheduled: 'border-transparent bg-primary-soft text-primary-text',
  renewed: 'border-transparent bg-healthy-soft text-healthy-text',
  no_response: 'border-transparent bg-watch-soft text-watch-text',
};
export function OutreachPill({ status = 'none' }) {
  const t = useT();
  return (
    <span className={cn('inline-flex h-[22px] items-center whitespace-nowrap rounded-full border px-2 text-xs', PILL[status] || PILL.none)}>
      {t(`outreach.${status}`)}
    </span>
  );
}

const TAG = { neutral: 'bg-surface-3 text-muted', accent: 'bg-primary-soft text-primary-text', high: 'bg-high-soft text-high-text' };
export function Tag({ children, tone = 'neutral' }) {
  return <span className={cn('inline-flex h-5 items-center gap-1 rounded-md px-1.5 text-xs font-medium', TAG[tone] || TAG.neutral)}>{children}</span>;
}

/** Kết quả cuộc gọi bấm một chạm. Bấm lại nút đang chọn để bỏ chọn (về "Chưa liên hệ"). */
const CALL_RESULTS = ['contacted', 'scheduled', 'no_response', 'renewed'];
export function ResultChips({ value, onChange, disabled, label }) {
  const t = useT();
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label={label || t('outreach.label')}>
      {CALL_RESULTS.map((s) => (
        <button key={s} type="button" aria-pressed={value === s} disabled={disabled}
          onClick={() => onChange(value === s ? 'none' : s)}
          className={cn('inline-flex h-7 cursor-pointer items-center whitespace-nowrap rounded-full border px-2.5 text-xs font-medium transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.97] disabled:cursor-default disabled:opacity-55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
            value === s ? 'border-primary bg-primary-soft text-primary-text' : 'border-border-strong bg-surface-2 text-muted hover:border-subtle hover:text-foreground')}>
          {t(`outreach.${s}`)}
        </button>
      ))}
    </div>
  );
}

/**
 * Thẻ gọi: điểm và mức nguy cơ bên trái; tên, số điện thoại, lý do ở giữa; nút hoặc ô trạng thái bên phải.
 * name có thể là một liên kết. flat: không viền, không nền (dùng bên trong một thẻ khác).
 */
export function CallCard({ score, level, name, phone, why, meta, children, action, flat = false }) {
  const t = useT();
  return (
    <article className={cn('flex gap-4 text-sm leading-5',
      !flat && 'rounded-xl border border-border bg-surface p-4 shadow-card transition-colors hover:border-border-strong')}>
      <div className="flex w-[84px] shrink-0 flex-col gap-1">
        <span className={cn('tabular text-[22px] font-bold leading-6 tracking-tight', levelText(level))}>
          {score === null || score === undefined ? '–' : `${score}%`}
        </span>
        <span className={cn('text-xs font-medium', levelText(level))}>{t(`level.${level}`)}</span>
        <span className="mt-1 h-1 w-full overflow-hidden rounded-full bg-surface-3" aria-hidden>
          <span className={cn('block h-full rounded-full', levelSolid(level))} style={{ width: `${Math.max(3, score || 0)}%` }} />
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline gap-x-2">{name}{phone && <span className="tabular font-medium text-muted">{phone}</span>}</div>
        {why && <p className="text-muted [&_b]:font-semibold [&_b]:text-foreground">{why}</p>}
        {meta && <p className="text-[13px] text-subtle">{meta}</p>}
        {children}
      </div>
      {action && <div className="flex shrink-0 flex-col items-end gap-2">{action}</div>}
    </article>
  );
}
