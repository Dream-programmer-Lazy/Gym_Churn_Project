import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Upload } from 'lucide-react';
import { usePrefs } from '../lib/prefs';
import { useApi } from '../lib/useApi';
import { onRowLinkClick } from '../lib/rowLink';
import { currencyOf, fmtInt, fmtMoney, fmtPct } from '../lib/format';
import { levelOf, mainReasonText, OUTREACH, scoreOf } from '../lib/risk';
import {
  Card, EmptyState, ErrorState, KpiTile, PageHeader, RiskBadge, RiskScore, Skeleton,
} from '../ui';
import RecalcMarketButton from './RecalcMarketButton';

const LEVELS = [
  { key: 'high', db: 'Cao' },
  { key: 'watch', db: 'Trung bình' },
  { key: 'healthy', db: 'Thấp' },
];

function DistBar({ parts }) {
  const total = parts.reduce((s, p) => s + p.value, 0);
  return (
    <div className="dist-bar" role="img" aria-label={parts.map((p) => `${p.label}: ${p.value}`).join(', ')}>
      {total > 0 && parts.filter((p) => p.value > 0).map((p) => (
        <span key={p.key} className={`dist-seg seg-${p.key}`} style={{ width: `${(p.value / total) * 100}%` }} />
      ))}
    </div>
  );
}

function Legend({ parts, lang }) {
  return (
    <div className="legend">
      {parts.map((p) => (
        <div key={p.key} className="legend-item">
          <span className={`legend-swatch seg-${p.key}`} aria-hidden />
          {p.label}
          <span className="legend-value num">{fmtInt(p.value, lang)}</span>
        </div>
      ))}
    </div>
  );
}

export default function Overview() {
  const { t, lang, market } = usePrefs();
  const navigate = useNavigate();
  const summary = useApi('/customers/summary');
  const care = useApi('/customers/care', { region: market, levels: 'Cao', limit: 200 }, market);
  const m = t(`market.${market}`);
  const s = summary.data?.[market];
  const reload = () => { summary.reload(); care.reload(); };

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
            action={<Link to="/app/import" className="btn btn-primary">{t('nav.import')}</Link>} />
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
  const currency = currencyOf(market);

  return (
    <div className="stack">
      {header}

      <div className="kpi-row">
        <KpiTile label={t('overview.kpiTracked')} value={s ? fmtInt(tracked, lang) : <Skeleton width={60} height={28} />}
          sub={s?.pending ? t('overview.pendingNote', { n: s.pending }) : ' '} />
        {LEVELS.map((l) => (
          <KpiTile key={l.key} tone={l.key} label={t(`level.${l.key}`)}
            value={s ? fmtInt(s[l.db], lang) : <Skeleton width={60} height={28} />}
            sub={s ? t('overview.ofTotal', { p: fmtPct(s[l.db], tracked, lang) }) : ' '} />
        ))}
      </div>

      <div className="grid-2">
        <Card title={t('overview.distTitle')}>
          {s ? (
            <>
              <DistBar parts={levelParts} />
              <Legend parts={levelParts} lang={lang} />
              <p className="field-hint" style={{ marginTop: 12 }}>{t('level.scoreHint')}</p>
            </>
          ) : <Skeleton height={8} />}
        </Card>
        <Card title={t('overview.progressTitle')}
          actions={s && highTotal > 0 && <span className="num" style={{ fontWeight: 600 }}>{t('overview.coverage', { p: fmtPct(contacted, highTotal, lang) })}</span>}>
          {s ? (
            <>
              <DistBar parts={outreachParts} />
              <Legend parts={outreachParts} lang={lang} />
              <p className="field-hint" style={{ marginTop: 12 }}>{t('overview.coverageHint', { a: fmtInt(contacted, lang), b: fmtInt(highTotal, lang) })}</p>
            </>
          ) : <Skeleton height={8} />}
        </Card>
      </div>

      <div className="grid-main">
        <Card title={t('overview.topTitle')} padded={false}
          actions={<Link to="/app/outreach" className="btn btn-ghost btn-sm">{t('overview.openOutreach')} <ArrowRight size={14} aria-hidden /></Link>}>
          {care.error && <div className="card-body"><ErrorState message={care.error} onRetry={care.reload} /></div>}
          {!care.error && !care.data && <div className="card-body"><Skeleton height={14} /></div>}
          {care.data && topItems.length === 0 && <EmptyState title={t('overview.topEmpty')} />}
          {topItems.length > 0 && (
            <ul className="list">
              {topItems.map((it) => {
                const level = levelOf(it.risk_level);
                return (
                  // Cả dòng bấm được; tên là link thật để Tab tới được và Ctrl+click mở tab mới
                  <li key={it._id} className="list-item is-link" style={{ cursor: 'pointer' }}
                    onClick={() => navigate(`/app/members/${it._id}`, { state: { from: '/app/overview', fromKey: 'nav.overview' } })}>
                    <div className="list-main">
                      <a href={`/app/members/${it._id}`} className="cell-name" onClick={onRowLinkClick}>{it.fullName}</a>
                      <div className="cell-sub">{mainReasonText({ factor: it.topFactor, legacy: it.mainReason }, market, t, lang)}</div>
                    </div>
                    <RiskBadge level={level} size="sm" />
                    <RiskScore score={scoreOf(it.probability_percent)} level={level} />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <div className="stack">
          <Card title={t('overview.resultTitle')}>
            {s ? (
              <div className="stack" style={{ gap: 16 }}>
                <div><div className="stat-label">{t('overview.renewed')}</div><div className="stat-value num">{fmtInt(s.renewed30d, lang)}</div></div>
                <div><div className="stat-label">{t('overview.offersIssued')}</div><div className="stat-value num">{fmtInt(s.offers30d.count, lang)}</div></div>
                <div><div className="stat-label">{t('overview.offersCost')}</div><div className="stat-value num">{fmtMoney(s.offers30d.cost, currency, lang)}</div></div>
              </div>
            ) : <Skeleton height={14} />}
          </Card>

          {summary.data && (
            <Card title={t('overview.compareTitle')} padded={false}>
              <div className="table-wrap"><table className="table">
                <thead>
                  <tr><th>{t('market.label')}</th><th className="is-num">{t('overview.members')}</th><th className="is-num">{t('overview.share')}</th></tr>
                </thead>
                <tbody>
                  {['vn', 'global'].map((k) => {
                    const x = summary.data[k];
                    return (
                      <tr key={k}>
                        <td>{t(`market.${k}`)}</td>
                        <td className="is-num num">{fmtInt(x.total, lang)}</td>
                        <td className="is-num num">{fmtPct(x['Cao'], x.total, lang)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table></div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
