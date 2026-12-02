import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowUp, Download, Plus, Search, Upload } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { useApi } from '../lib/useApi';
import { levelOf, scoreOf } from '../lib/risk';
import { addOnMoney, fmtDate, fmtNum, fmtRelative, MONEY_SCALE } from '../lib/format';
import { downloadCsv } from '../lib/member';
import {
  Button, Card, EmptyState, ErrorState, Input, PageHeader, Pagination, RiskBadge, RiskScore, Segmented, TableSkeleton,
} from '../ui';
import MemberForm from './MemberForm';

const PAGE_SIZE = 25;
const normalize = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();

const SORTERS = {
  name: (c) => normalize(c.fullName),
  score: (c) => c.prediction?.probability_percent ?? -1,
  freq: (c) => Number(c.Avg_class_frequency_current_month) || 0,
  left: (c) => Number(c.Month_to_end_contract) || 0,
  plan: (c) => Number(c.Contract_period) || 0,
  assessed: (c) => new Date(c.prediction?.last_predicted_at || 0).getTime(),
};

export default function Members() {
  const { t, lang, market } = usePrefs();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const list = useApi('/customers', { region: market }, market);
  const [level, setLevel] = useState('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState({ key: 'score', dir: 'desc' });
  const [page, setPage] = useState(1);
  const [adding, setAdding] = useState(false);

  const items = useMemo(() => list.data || [], [list.data]);
  const counts = useMemo(() => {
    const c = { all: items.length, high: 0, watch: 0, healthy: 0, pending: 0 };
    items.forEach((x) => { c[levelOf(x.prediction?.risk_level)] += 1; });
    return c;
  }, [items]);

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    const out = items.filter((x) => (level === 'all' || levelOf(x.prediction?.risk_level) === level)
      && (!q || normalize(x.fullName).includes(q) || String(x.actualPhoneNumber || '').includes(q)));
    const get = SORTERS[sort.key];
    out.sort((a, b) => {
      const va = get(a); const vb = get(b);
      const r = va < vb ? -1 : va > vb ? 1 : 0;
      return sort.dir === 'asc' ? r : -r;
    });
    return out;
  }, [items, level, query, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);

  const sortBy = (key) => {
    setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }));
    setPage(1);
  };
  const sortHead = (k, children, num) => (
    <th className={num ? 'is-num' : undefined} aria-sort={sort.key === k ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}>
      <button className="th-sort" onClick={() => sortBy(k)}>
        {children}
        {sort.key === k && (sort.dir === 'asc' ? <ArrowUp size={12} aria-hidden /> : <ArrowDown size={12} aria-hidden />)}
      </button>
    </th>
  );

  const exportCsv = () => {
    const header = [t('field.fullName'), t('field.phone'), t('field.age'), `${t('field.plan')} (${t('field.unitMonths')})`,
      `${t('field.monthsLeft')} (${t('field.unitMonths')})`, `${t('field.memberFor')} (${t('field.unitMonths')})`,
      `${t('field.freqTotal')} (${t('field.unitPerWeek')})`, `${t('field.freqNow')} (${t('field.unitPerWeek')})`,
      `${t('field.addOn')} (${market === 'vn' ? 'VND' : 'USD'})`, `${t('level.score')} (%)`, t('level.title'), t('outreach.label')];
    const data = filtered.map((c) => [
      c.fullName, c.actualPhoneNumber || '', c.Age, c.Contract_period, c.Month_to_end_contract, c.Lifetime,
      c.Avg_class_frequency_total, c.Avg_class_frequency_current_month,
      Math.round((Number(c.Avg_additional_charges_total) || 0) * MONEY_SCALE[market]),
      scoreOf(c.prediction?.probability_percent) ?? '', t(`level.${levelOf(c.prediction?.risk_level)}`),
      t(`outreach.${c.outreach?.status || 'none'}`),
    ]);
    downloadCsv(`power-gym-members-${market}-${new Date().toISOString().slice(0, 10)}.csv`, header, data);
  };

  return (
    <div className="stack">
      <PageHeader title={t('nav.members')} description={t('membersPage.lead', { m: t(`market.${market}`) })}
        actions={(
          <>
            <Button icon={Download} onClick={exportCsv} disabled={!filtered.length}>{t('common.export')}</Button>
            {isAdmin && <Link to="/app/import" className="btn btn-secondary btn-md"><Upload size={15} aria-hidden /> {t('membersPage.import')}</Link>}
            <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>{t('membersPage.add')}</Button>
          </>
        )} />

      <Card padded={false}>
        <div className="table-toolbar">
          <Segmented size="sm" label={t('level.title')} value={level} onChange={(v) => { setLevel(v); setPage(1); }} options={[
            { value: 'all', label: t('common.all'), count: counts.all },
            { value: 'high', label: t('level.high'), count: counts.high },
            { value: 'watch', label: t('level.watch'), count: counts.watch },
            { value: 'healthy', label: t('level.healthy'), count: counts.healthy },
            ...(counts.pending ? [{ value: 'pending', label: t('level.pending'), count: counts.pending }] : []),
          ]} />
          <span className="spacer" />
          <label className="search-input">
            <Search size={14} aria-hidden />
            <span className="sr-only">{t('common.search')}</span>
            <Input type="search" placeholder={t('common.search')} value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }} />
          </label>
        </div>

        {list.error && !list.data && <div className="card-body"><ErrorState message={list.error} onRetry={list.reload} /></div>}
        {!list.data && !list.error && <TableSkeleton cols={6} />}
        {list.data && items.length === 0 && (
          <EmptyState title={t('membersPage.emptyTitle')} text={t('membersPage.emptyText')}
            action={<Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>{t('membersPage.add')}</Button>} />
        )}
        {list.data && items.length > 0 && filtered.length === 0 && <EmptyState title={t('membersPage.noMatch')} />}

        {rows.length > 0 && (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {sortHead('name', t('membersPage.colMember'))}
                  {sortHead('score', t('membersPage.colRisk'))}
                  {sortHead('freq', t('membersPage.colFreq'), true)}
                  {sortHead('left', t('membersPage.colContract'), true)}
                  {sortHead('plan', t('membersPage.colPlan'), true)}
                  <th className="is-num">{t('field.addOn')}</th>
                  {sortHead('assessed', t('membersPage.colAssessed'))}
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => {
                  const lv = levelOf(c.prediction?.risk_level);
                  return (
                    <tr key={c._id} className="is-link" onClick={() => navigate(`/app/members/${c._id}`)}>
                      <td>
                        <a href={`/app/members/${c._id}`} className="cell-name" onClick={(e) => e.preventDefault()}>{c.fullName}</a>
                        <div className="cell-sub num">{c.actualPhoneNumber || t('common.noPhone')}</div>
                      </td>
                      <td><div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><RiskBadge level={lv} size="sm" /><RiskScore score={scoreOf(c.prediction?.probability_percent)} level={lv} /></div></td>
                      <td className="is-num num">{t('common.perWeek', { n: fmtNum(c.Avg_class_frequency_current_month, lang) })}</td>
                      <td className="is-num num">{t('common.months', { n: fmtNum(c.Month_to_end_contract, lang, 0) })}</td>
                      <td className="is-num num">{t('common.months', { n: c.Contract_period })}</td>
                      <td className="is-num num">{addOnMoney(c.Avg_additional_charges_total, market, lang)}</td>
                      <td title={fmtDate(c.prediction?.last_predicted_at, lang)} className="muted">{fmtRelative(c.prediction?.last_predicted_at, lang)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {filtered.length > 0 && (
          <div className="table-foot">
            <span className="num">{t('common.rows', { n: filtered.length })}</span>
            <Pagination page={current} pageCount={pageCount} onChange={setPage} />
          </div>
        )}
      </Card>

      {adding && (
        <MemberForm open onClose={() => setAdding(false)}
          onSaved={(c) => { list.reload(); if (c?._id) navigate(`/app/members/${c._id}`); }} />
      )}
    </div>
  );
}
