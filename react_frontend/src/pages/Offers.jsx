import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Download, Gift, Info } from 'lucide-react';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { useApi } from '../lib/useApi';
import { canAffordOffer, offerCost } from '../lib/offers';
import { levelOf, mainReasonText, scoreOf } from '../lib/risk';
import { fmtDate, fmtInt, fmtMoney } from '../lib/format';
import { downloadCsv, parseMoney } from '../lib/member';
import {
  Button, Card, CopyButton, Dialog, EmptyState, ErrorState, Field, Input, OfferCode, PageHeader, RiskBadge, RiskScore,
  Segmented, TableSkeleton, Tabs,
} from '../ui';

function Allowance() {
  const { t, lang, market } = usePrefs();
  const a = useApi('/offers/allowance', { region: market }, market);
  if (!a.data) return null;
  const money = (v) => fmtMoney(v, a.data.currency, lang);
  return (
    <div className="notice">
      <Info size={15} aria-hidden />
      <div>
        <div style={{ color: 'var(--text)', fontWeight: 500 }}>{t('offers.allowanceTitle')}</div>
        {/* Chỉ hướng dẫn cách tạo mã khi nhân viên thật sự tạo được */}
        {a.data.budget <= 0 && t('offers.allowanceNoneStaff')}
        {a.data.budget > 0 && !canAffordOffer(a.data, market) && t('offers.allowanceUsedUp')}
        {canAffordOffer(a.data, market) && (
          <>{t('offers.allowanceText', { a: money(a.data.spent), b: money(a.data.budget), c: money(a.data.remaining) })} {t('offers.staffNote')}</>
        )}
      </div>
    </div>
  );
}

function Batch() {
  const { t, lang, market } = usePrefs();
  const p = useApi('/offers/proposals', { region: market }, market);
  const [discount, setDiscount] = useState(null);
  const [days, setDays] = useState(null);
  const [budget, setBudget] = useState('');
  const [picked, setPicked] = useState(() => new Set());
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);
  const d = p.data;
  const pct = discount ?? d?.defaultDiscount ?? 10;
  const valid = days ?? d?.defaultValidDays ?? 14;
  const money = (v) => fmtMoney(v, d?.currency, lang);
  const costOf = (x) => offerCost(x.plan_price, pct, market);

  const items = useMemo(() => d?.items || [], [d]);
  const eligible = items.filter((x) => x.plan_price);
  const chosen = items.filter((x) => picked.has(x._id));
  const total = chosen.reduce((s, x) => s + costOf(x), 0);
  const budgetNum = parseMoney(budget);
  const over = Number.isFinite(budgetNum) ? total - budgetNum : 0;

  const toggle = (id) => setPicked((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allOn = eligible.length > 0 && eligible.every((x) => picked.has(x._id));
  const toggleAll = () => setPicked(allOn ? new Set() : new Set(eligible.map((x) => x._id)));

  const send = async () => {
    setSending(true);
    try {
      const res = await api.post('/offers/send', { region: market, customerIds: [...picked], discountPercent: pct, validDays: valid, budget: budgetNum });
      setResult(res.data);
      setPicked(new Set());
      p.reload();
    } catch (err) {
      if (!err.sessionExpired) toast.error(errorText(err, t));
    } finally {
      setSending(false);
    }
  };

  if (p.error && !d) return <ErrorState message={p.error} onRetry={p.reload} />;

  return (
    <Card padded={false}>
      <div className="batch-bar">
        <Field label={t('offers.discount')}>
          <Segmented label={t('offers.discount')} value={pct} onChange={setDiscount}
            options={(d?.discountOptions || [5, 10, 15]).map((x) => ({ value: x, label: `${x}%` }))} />
        </Field>
        <Field label={t('offers.validity')}>
          <Segmented label={t('offers.validity')} value={valid} onChange={setDays}
            options={(d?.validDaysOptions || [7, 14, 30]).map((x) => ({ value: x, label: t('offers.days', { n: x }) }))} />
        </Field>
        <Field label={t('offers.budget')} htmlFor="batch-budget">
          <Input id="batch-budget" inputMode="numeric" value={budget} onChange={(e) => setBudget(e.target.value)}
            placeholder={market === 'vn' ? '2.000.000' : '500'} suffix={d?.currency} style={{ width: 200 }} />
        </Field>
        <div className="batch-summary">
          <div><div className="stat-label">{t('offers.selected')}</div><div className="stat-value num">{fmtInt(chosen.length, lang)}</div></div>
          <div><div className="stat-label">{t('offers.totalCost')}</div><div className="stat-value num">{money(total)}</div></div>
          <div>
            <div className="stat-label">{t('offers.remaining')}</div>
            <div className={`stat-value num${over > 0 ? ' is-over' : ''}`}>
              {Number.isFinite(budgetNum) ? (over > 0 ? t('offers.overBudget', { x: money(over) }) : money(budgetNum - total)) : '–'}
            </div>
          </div>
          <Button variant="primary" icon={Gift} onClick={send} loading={sending}
            disabled={!chosen.length || !Number.isFinite(budgetNum) || budgetNum <= 0 || over > 0}>
            {sending ? t('offers.creating') : t('offers.create', { n: chosen.length })}
          </Button>
        </div>
      </div>

      {d && (
        <div className="table-toolbar">
          <span className="muted" style={{ fontSize: 13 }}>
            {t('offers.proposalsLead', { n: d.cooldownDays })}
            {d.recentlyOffered > 0 && ` ${t('offers.skippedRecent', { n: d.recentlyOffered })}`}
          </span>
        </div>
      )}
      {!d && <TableSkeleton cols={5} />}
      {d && items.length === 0 && <EmptyState icon={Gift} title={t('offers.proposalsEmpty')} />}
      {items.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th style={{ width: 36 }}><input type="checkbox" className="checkbox" checked={allOn} onChange={toggleAll} aria-label={t('common.all')} /></th>
                <th>{t('offers.colMember')}</th>
                <th>{t('offers.colRisk')}</th>
                <th>{t('offers.colReason')}</th>
                <th className="is-num">{t('offers.colPlan')}</th>
                <th className="is-num">{t('offers.colPrice')}</th>
                <th className="is-num">{t('offers.colCost')}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((x) => {
                const lv = levelOf('Cao');
                const disabled = !x.plan_price;
                return (
                  <tr key={x._id} className={picked.has(x._id) ? 'is-selected' : undefined}>
                    <td><input type="checkbox" className="checkbox" checked={picked.has(x._id)} disabled={disabled} onChange={() => toggle(x._id)} aria-label={x.fullName} /></td>
                    <td><Link to={`/app/members/${x._id}`} state={{ from: '/app/offers', fromKey: 'nav.offers' }} className="cell-name">{x.fullName}</Link><div className="cell-sub num">{x.actualPhoneNumber || t('common.noPhone')}</div></td>
                    <td><div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><RiskBadge level={lv} size="sm" /><RiskScore score={scoreOf(x.probability_percent)} level={lv} /></div></td>
                    <td className="cell-reason">{mainReasonText({ factor: x.topFactor, legacy: x.mainReason }, market, t, lang)}</td>
                    <td className="is-num num">{t('common.months', { n: x.Contract_period })}</td>
                    <td className="is-num num">{x.plan_price ? money(x.plan_price) : <span className="subtle">{t('offers.noPrice')}</span>}</td>
                    <td className="is-num num">{x.plan_price ? money(costOf(x)) : '–'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {result && (
        <Dialog open onClose={() => setResult(null)} width={640}
          title={t('offers.resultTitle', { n: result.sent.length })}
          description={`${t('offers.resultLead')}${result.skipped?.length ? ` ${t('offers.resultSkipped', { n: result.skipped.length })}` : ''}`}
          footer={(
            <>
              <Button icon={Download} onClick={() => downloadCsv(`power-gym-offers-${result.batchId}.csv`,
                [t('offers.colMember'), t('offers.colCode'), t('offers.messageLabel')], result.sent.map((s) => [s.fullName, s.code, s.message]))}>
                {t('common.export')}
              </Button>
              <Button variant="primary" onClick={() => setResult(null)}>{t('common.close')}</Button>
            </>
          )}>
          <table className="table">
            <tbody>
              {result.sent.map((s) => (
                <tr key={s.code}>
                  <td className="cell-name">{s.fullName}</td>
                  <td><OfferCode code={s.code} /></td>
                  <td className="cell-actions"><CopyButton value={s.message} label={t('member.copyMessage')} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </Dialog>
      )}
    </Card>
  );
}

function Log() {
  const { t, lang, market } = usePrefs();
  const log = useApi('/offers/log', { region: market, limit: 300 }, market);
  const items = log.data?.items || [];

  const exportLog = () => downloadCsv(`power-gym-offer-log-${market}.csv`,
    [t('offers.colDate'), t('offers.colMember'), t('offers.colCode'), t('offers.colDiscount'), t('offers.colCost'), t('offers.colExpires'), t('offers.colBy'), t('offers.colKind')],
    items.map((o) => [fmtDate(o.createdAt, lang), o.fullName, o.code, `${o.discount_percent}%`, o.discount_amount, fmtDate(o.expires_at, lang), o.sent_by || '',
      o.kind === 'batch' || !o.kind ? t('offers.kindBatch') : t('offers.kindSingle')]));

  if (log.error && !log.data) return <ErrorState message={log.error} onRetry={log.reload} />;
  return (
    <Card padded={false} title={t('offers.tabLog')}
      actions={<Button size="sm" icon={Download} onClick={exportLog} disabled={!items.length}>{t('common.export')}</Button>}>
      {!log.data && <TableSkeleton cols={6} />}
      {log.data && items.length === 0 && <EmptyState icon={Gift} title={t('offers.logEmpty')} />}
      {items.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>{t('offers.colDate')}</th>
                <th>{t('offers.colMember')}</th>
                <th>{t('offers.colCode')}</th>
                <th className="is-num">{t('offers.colDiscount')}</th>
                <th className="is-num">{t('offers.colCost')}</th>
                <th>{t('offers.colExpires')}</th>
                <th>{t('offers.colBy')}</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {items.map((o) => (
                <tr key={o._id}>
                  <td className="muted num">{fmtDate(o.createdAt, lang)}</td>
                  <td>
                    <Link to={`/app/members/${o.customer}`} state={{ from: '/app/offers', fromKey: 'nav.offers' }} className="cell-name">{o.fullName}</Link>
                    <div className="cell-sub">{o.kind === 'batch' || !o.kind ? t('offers.kindBatch') : t('offers.kindSingle')}</div>
                  </td>
                  <td><OfferCode code={o.code} /></td>
                  <td className="is-num num">{o.discount_percent}%</td>
                  <td className="is-num num">{fmtMoney(o.discount_amount, o.currency, lang)}</td>
                  <td className={`num${new Date(o.expires_at) < new Date() ? ' subtle' : ''}`}>{fmtDate(o.expires_at, lang)}</td>
                  <td className="muted">{o.sent_by || '–'}</td>
                  <td className="cell-actions">{o.message && <CopyButton value={o.message} label={t('member.copyMessage')} />}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export default function Offers() {
  const { t, market } = usePrefs();
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState(isAdmin ? 'batch' : 'log');

  return (
    <div className="stack">
      <PageHeader title={t('nav.offers')} description={t('offers.lead')} />
      {isAdmin ? (
        <>
          <Tabs value={tab} onChange={setTab} tabs={[{ value: 'batch', label: t('offers.tabBatch') }, { value: 'log', label: t('offers.tabLog') }]} />
          {tab === 'batch' ? <Batch key={market} /> : <Log />}
        </>
      ) : (
        <>
          <Allowance />
          <Log />
        </>
      )}
    </div>
  );
}
