import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Upload } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { usePrefs } from '../lib/prefs';
import { useApi } from '../lib/useApi';
import { onRowLinkClick } from '../lib/rowLink';
import { currencyOf, fmtInt, fmtMoney, fmtPct } from '../lib/format';
import { levelOf, mainReasonText, OUTREACH, scoreOf } from '../lib/risk';
import {
  Card, EmptyState, ErrorState, KpiRow, KpiTile, PageHeader, RiskBadge, RiskScore, Skeleton,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '../ui';
import RecalcMarketButton from './RecalcMarketButton';
import { Legend, LevelDonut, ScoreHistogram, StackBar } from './overview/charts';

const LEVELS = [
  { key: 'high', db: 'Cao' },
  { key: 'watch', db: 'Trung bình' },
  { key: 'healthy', db: 'Thấp' },
];

/** Ô số liệu nhỏ trong thẻ "Hiệu quả giữ chân" */
function Stat({ label, value }) {
  return (
    <div className="rounded-lg border border-border bg-surface-2 px-4 py-3">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className="tabular mt-0.5 text-xl font-bold tracking-tight">{value}</div>
    </div>
  );
}

export default function Overview() {
  const { t, lang, market } = usePrefs();
  const navigate = useNavigate();
  const summary = useApi('/customers/summary');
  const care = useApi('/customers/care', { region: market, levels: 'Cao', limit: 200 }, market);
  // Danh sách đầy đủ của thị trường để vẽ phân bố điểm (chỉ Quản lý vào được trang này)
  const list = useApi('/customers', { region: market }, market);
  const m = t(`market.${market}`);
  const s = summary.data?.[market];
  const reload = () => { summary.reload(); care.reload(); list.reload(); };

  const header = (
    <PageHeader title={t('overview.title')} description={t('overview.lead', { m })}
      actions={<RecalcMarketButton onDone={reload} />} />
  );

  if (summary.error && !summary.data) return <>{header}<ErrorState message={summary.error} onRetry={summary.reload} /></>;

  if (s && s.total === 0) {
    return (
      <>
        {header}
        <Card>
          <EmptyState icon={Upload} title={t('overview.emptyTitle')} text={t('overview.emptyText')}
            action={<Link to="/app/import" className={buttonVariants({ variant: 'primary' })}>{t('nav.import')}</Link>} />
        </Card>
      </>
    );
  }

  const tracked = s ? s.total : 0;
  const levelParts = s ? [
    ...LEVELS.map((l) => ({ key: l.key, label: t(`level.${l.key}`), value: s[l.db] })),
    ...(s.pending ? [{ key: 'pending', label: t('level.pending'), value: s.pending }] : []),
  ] : [];
  const outreachParts = s ? OUTREACH.map((k) => ({ key: k, label: t(`outreach.${k}`), value: s.highOutreach[k] })) : [];
  const highTotal = s ? s['Cao'] : 0;
  const contacted = s ? highTotal - s.highOutreach.none : 0;
  const topItems = (care.data?.items || []).filter((x) => (x.outreach?.status || 'none') === 'none').slice(0, 6);
  const scores = (list.data || []).map((c) => scoreOf(c.prediction?.probability_percent)).filter((x) => x !== null);
  const currency = currencyOf(market);
  const sk = <Skeleton width={60} height={28} />;

  return (
    <div className="flex flex-col gap-5">
      {header}

      <KpiRow cols={4}>
        <KpiTile label={t('overview.kpiTracked')} value={s ? fmtInt(tracked, lang) : sk}
          sub={s?.pending ? t('overview.pendingNote', { n: s.pending }) : ' '} />
        {LEVELS.map((l) => (
          <KpiTile key={l.key} tone={l.key} label={t(`level.${l.key}`)} value={s ? fmtInt(s[l.db], lang) : sk}
            sub={s ? t('overview.ofTotal', { p: fmtPct(s[l.db], tracked, lang) }) : ' '} />
        ))}
      </KpiRow>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title={t('overview.distTitle')}>
          {s ? (
            <div className="grid items-center gap-6 sm:grid-cols-[190px_1fr]">
              <LevelDonut parts={levelParts} total={tracked} label={t('overview.members')} />
              <div className="flex flex-col gap-4">
                <Legend parts={levelParts} total={tracked} />
                <p className="text-xs text-muted">{t('level.scoreHint')}</p>
              </div>
            </div>
          ) : <Skeleton height={160} />}
        </Card>
        <Card title={t('overview.progressTitle')}
          actions={s && highTotal > 0 && (
            <span className="tabular rounded-full bg-primary-soft px-2.5 py-1 text-xs font-semibold text-primary-text">
              {t('overview.coverage', { p: fmtPct(contacted, highTotal, lang) })}
            </span>
          )}>
          {s ? (
            <div className="flex flex-col gap-4">
              <StackBar parts={outreachParts} />
              <Legend parts={outreachParts} total={highTotal} />
              <p className="text-xs text-muted">{t('overview.coverageHint', { a: fmtInt(contacted, lang), b: fmtInt(highTotal, lang) })}</p>
            </div>
          ) : <Skeleton height={160} />}
        </Card>
      </div>

      <Card title={t('overview.histTitle')} description={t('overview.histDesc')}>
        {list.data ? <ScoreHistogram scores={scores} /> : <Skeleton height={224} />}
      </Card>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card title={t('overview.topTitle')} padded={false}
          actions={(
            <Link to="/app/outreach" className={buttonVariants({ variant: 'ghost', size: 'sm' })}>
              {t('overview.openOutreach')} <ArrowRight size={14} aria-hidden />
            </Link>
          )}>
          {care.error && <div className="p-5"><ErrorState message={care.error} onRetry={care.reload} /></div>}
          {!care.error && !care.data && <div className="p-5"><Skeleton height={14} /></div>}
          {care.data && topItems.length === 0 && <EmptyState title={t('overview.topEmpty')} />}
          {topItems.length > 0 && (
            <ul className="divide-y divide-border">
              {topItems.map((it) => {
                const level = levelOf(it.risk_level);
                return (
                  // Cả dòng bấm được; tên là link thật để Tab tới được và Ctrl+click mở tab mới
                  <li key={it._id} className="flex cursor-pointer items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-2"
                    onClick={() => navigate(`/app/members/${it._id}`, { state: { from: '/app/overview', fromKey: 'nav.overview' } })}>
                    <div className="min-w-0 flex-1">
                      <a href={`/app/members/${it._id}`} className="font-semibold hover:underline" onClick={onRowLinkClick}>{it.fullName}</a>
                      <div className="truncate text-xs text-subtle">{mainReasonText({ factor: it.topFactor, legacy: it.mainReason }, market, t, lang)}</div>
                    </div>
                    <RiskBadge level={level} size="sm" />
                    <RiskScore score={scoreOf(it.probability_percent)} level={level} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="flex flex-col gap-5">
          <Card title={t('overview.resultTitle')}>
            {s ? (
              <div className="grid gap-3">
                <Stat label={t('overview.renewed')} value={fmtInt(s.renewed30d, lang)} />
                <div className="grid grid-cols-2 gap-3">
                  <Stat label={t('overview.offersIssued')} value={fmtInt(s.offers30d.count, lang)} />
                  <Stat label={t('overview.offersCost')} value={fmtMoney(s.offers30d.cost, currency, lang)} />
                </div>
              </div>
            ) : <Skeleton height={14} />}
          </Card>

          {summary.data && (
            <Card title={t('overview.compareTitle')} padded={false}>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('market.label')}</TableHead>
                    <TableHead className="text-right">{t('overview.members')}</TableHead>
                    <TableHead className="text-right">{t('overview.share')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {['vn', 'global'].map((k) => {
                    const x = summary.data[k];
                    return (
                      <TableRow key={k} data-state={k === market ? 'selected' : undefined}>
                        <TableCell className="font-medium">{t(`market.${k}`)}</TableCell>
                        <TableCell className="tabular text-right">{fmtInt(x.total, lang)}</TableCell>
                        <TableCell className="tabular text-right">{fmtPct(x['Cao'], x.total, lang)}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
