import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { usePrefs } from '@/lib/prefs';
import { fmtInt, fmtPct } from '@/lib/format';
import { cn } from '@/lib/utils';

/* Biểu đồ của trang Tổng quan (recharts). Màu lấy từ token qua var(--...), tự đổi theo sáng / tối. */
const COLOR = {
  high: 'var(--high)', watch: 'var(--watch)', healthy: 'var(--healthy)', pending: 'var(--text-3)',
  none: 'var(--surface-3)', contacted: 'var(--accent)', scheduled: 'color-mix(in srgb, var(--accent) 55%, var(--surface))',
  no_response: 'var(--watch)', renewed: 'var(--healthy)',
};
const colorOf = (k) => COLOR[k] || 'var(--text-3)';

/** Biểu đồ tròn khuyết giữa: tỷ lệ các mức nguy cơ, số tổng ở giữa */
export function LevelDonut({ parts, total, label }) {
  const { lang } = usePrefs();
  const data = parts.filter((p) => p.value > 0);
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[190px]" role="img"
      aria-label={parts.map((p) => `${p.label}: ${p.value}`).join(', ')}>
      <ResponsiveContainer>
        <PieChart>
          <Pie data={data} dataKey="value" nameKey="label" innerRadius="68%" outerRadius="100%" paddingAngle={data.length > 1 ? 2 : 0}
            stroke="none" startAngle={90} endAngle={-270} animationDuration={700}>
            {data.map((p) => <Cell key={p.key} fill={colorOf(p.key)} />)}
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="tabular text-2xl font-bold leading-7">{fmtInt(total, lang)}</div>
          <div className="text-xs text-subtle">{label}</div>
        </div>
      </div>
    </div>
  );
}

/** Thanh ngang chia đoạn theo tỷ lệ */
export function StackBar({ parts, className }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div className={cn('flex h-2.5 w-full gap-0.5 overflow-hidden rounded-full bg-surface-3', className)} role="img"
      aria-label={parts.map((p) => `${p.label}: ${p.value}`).join(', ')}>
      {total > 0 && parts.filter((p) => p.value > 0).map((p) => (
        <span key={p.key} className="h-full transition-[width] duration-700 ease-out first:rounded-l-full last:rounded-r-full"
          style={{ width: `${(p.value / total) * 100}%`, background: colorOf(p.key) }} />
      ))}
    </div>
  );
}

/** Chú thích: chấm màu, tên, số, % */
export function Legend({ parts, total }) {
  const { lang } = usePrefs();
  return (
    <ul className="flex flex-col gap-2">
      {parts.map((p) => (
        <li key={p.key} className="flex items-center gap-2.5 text-[13px]">
          <span className="size-2.5 shrink-0 rounded-[3px]" style={{ background: colorOf(p.key) }} aria-hidden />
          <span className="flex-1 text-muted">{p.label}</span>
          <span className="tabular font-semibold">{fmtInt(p.value, lang)}</span>
          {total !== undefined && <span className="tabular w-10 text-right text-xs text-subtle">{fmtPct(p.value, total, lang)}</span>}
        </li>
      ))}
    </ul>
  );
}

const BINS = Array.from({ length: 10 }, (_, i) => i * 10);
const binLevel = (start) => (start >= 70 ? 'high' : start >= 50 ? 'watch' : 'healthy');

function HistTip({ active, payload }) {
  const { t, lang } = usePrefs();
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs shadow-[var(--shadow-pop)]">
      <div className="font-semibold">{t('overview.histRange', { a: d.start, b: d.start + 10 })}</div>
      <div className="tabular text-muted">{t('overview.histCount', { n: fmtInt(d.count, lang) })}</div>
    </div>
  );
}

/** Cột: số hội viên theo khoảng điểm 0–10, 10–20…; màu cột theo mức (từ 50% Cần lưu ý, từ 70% Nguy cơ cao) */
export function ScoreHistogram({ scores }) {
  const data = BINS.map((start) => ({
    start, label: `${start}`, count: scores.filter((s) => s >= start && (start === 90 ? s <= 100 : s < start + 10)).length,
  }));
  return (
    <div className="h-56 w-full">
      <ResponsiveContainer>
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -18 }} barCategoryGap="12%">
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: 'var(--border)' }} tick={{ fill: 'var(--text-3)', fontSize: 11 }}
            tickFormatter={(v) => `${v}–${Number(v) + 10}%`} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--text-3)', fontSize: 11 }} width={44} />
          <Tooltip content={<HistTip />} cursor={{ fill: 'var(--surface-3)', opacity: 0.6 }} />
          <Bar dataKey="count" radius={[4, 4, 0, 0]} animationDuration={700}>
            {data.map((d) => <Cell key={d.start} fill={colorOf(binLevel(d.start))} />)}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
