import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { usePrefs } from '@/lib/prefs';
import { fmtDate, fmtDateTime } from '@/lib/format';
import { levelOf, scoreOf } from '@/lib/risk';

const DOT = { high: 'var(--high)', watch: 'var(--watch)', healthy: 'var(--healthy)', pending: 'var(--text-3)' };

function Tip({ active, payload }) {
  const { t, lang } = usePrefs();
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-border-strong bg-surface px-3 py-2 text-xs shadow-[var(--shadow-pop)]">
      <div className="text-muted">{fmtDateTime(d.at, lang)}</div>
      <div className="tabular font-semibold">{d.score}% · {t(`level.${d.level}`)}</div>
    </div>
  );
}

/** Đường điểm nguy cơ qua các lần đánh giá; vạch đứt ở ngưỡng 50% và 70% */
export default function ScoreTrend({ history }) {
  const { t, lang } = usePrefs();
  const data = (history || []).slice(-20).map((h) => ({
    at: h.last_predicted_at, score: scoreOf(h.probability_percent), level: levelOf(h.risk_level),
  })).filter((d) => d.score !== null);
  if (data.length < 2) return null;
  return (
    <div className="h-44 w-full" role="img" aria-label={t('member.trendAria', { list: data.map((d) => `${d.score}%`).join(', ') })}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--border)" vertical={false} />
          <XAxis dataKey="at" tickFormatter={(v) => fmtDate(v, lang)} tickLine={false} axisLine={false} tick={{ fill: 'var(--text-3)', fontSize: 11 }} minTickGap={24} />
          <YAxis domain={[0, 100]} ticks={[0, 50, 70, 100]} tickLine={false} axisLine={false} tick={{ fill: 'var(--text-3)', fontSize: 11 }} tickFormatter={(v) => `${v}%`} width={44} />
          <ReferenceLine y={70} stroke="var(--high)" strokeDasharray="4 4" strokeOpacity={0.7} />
          <ReferenceLine y={50} stroke="var(--watch)" strokeDasharray="4 4" strokeOpacity={0.7} />
          <Tooltip content={<Tip />} cursor={{ stroke: 'var(--border-strong)' }} />
          <Line type="monotone" dataKey="score" stroke="var(--accent)" strokeWidth={2} animationDuration={700}
            dot={({ cx, cy, payload, index }) => <circle key={index} cx={cx} cy={cy} r={4} fill={DOT[payload.level]} stroke="var(--surface)" strokeWidth={2} />} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
