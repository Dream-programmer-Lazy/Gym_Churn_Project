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
import { cn } from '../lib/utils';
import {
  Button, Card, CopyButton, Dialog, EmptyState, ErrorState, Field, Input, OfferCode, PageHeader, RiskBadge, RiskScore,
  Segmented, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSkeleton, TableToolbar, Tabs,
} from '../ui';

const CHECKBOX = 'size-4 cursor-pointer rounded accent-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-40';
const memberLink = 'whitespace-nowrap font-semibold text-foreground hover:underline';

/** Ô số liệu nhỏ trong thanh tạo ưu đãi */
function Stat({ label, children, danger }) {
  return (
    <div className="min-w-24">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className={cn('tabular text-lg font-bold tracking-tight', danger && 'text-high-text')}>{children}</div>
    </div>
  );
}

function Allowance() {
  const { t, lang, market } = usePrefs();
  const a = useApi('/offers/allowance', { region: market }, market);
  if (!a.data) return null;
  const money = (v) => fmtMoney(v, a.data.currency, lang);
  return (
    <div className="flex gap-3 rounded-xl border border-primary/25 bg-primary-soft px-4 py-3.5 text-[13px] text-muted">
      <Info size={16} className="mt-0.5 shrink-0 text-primary-text" aria-hidden />
      <div>
        <div className="font-semibold text-foreground">{t('offers.allowanceTitle')}</div>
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
      <div className="flex flex-wrap items-end gap-x-6 gap-y-4 border-b border-border bg-surface-2 px-5 py-4">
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
            placeholder={market === 'vn' ? '2.000.000' : '500'} suffix={d?.currency} className="w-52" />
        </Field>
        <div className="ml-auto flex flex-wrap items-end gap-6">
          <Stat label={t('offers.selected')}>{fmtInt(chosen.length, lang)}</Stat>
          <Stat label={t('offers.totalCost')}>{money(total)}</Stat>
          <Stat label={t('offers.remaining')} danger={over > 0}>
            {Number.isFinite(budgetNum) ? (over > 0 ? t('offers.overBudget', { x: money(over) }) : money(budgetNum - total)) : '–'}
          </Stat>
          <Button variant="primary" icon={Gift} onClick={send} loading={sending}
            disabled={!chosen.length || !Number.isFinite(budgetNum) || budgetNum <= 0 || over > 0}>
            {sending ? t('offers.creating') : t('offers.create', { n: chosen.length })}
          </Button>
        </div>
      </div>

      {d && (
        <TableToolbar>
          <span className="text-[13px] text-muted">
            {t('offers.proposalsLead', { n: d.cooldownDays })}
            {d.recentlyOffered > 0 && ` ${t('offers.skippedRecent', { n: d.recentlyOffered })}`}
          </span>
        </TableToolbar>
      )}
      {!d && <TableSkeleton cols={5} />}
      {d && items.length === 0 && <EmptyState icon={Gift} title={t('offers.proposalsEmpty')} />}
      {items.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10"><input type="checkbox" className={CHECKBOX} checked={allOn} onChange={toggleAll} aria-label={t('common.all')} /></TableHead>
                <TableHead>{t('offers.colMember')}</TableHead>
                <TableHead>{t('offers.colRisk')}</TableHead>
                <TableHead>{t('offers.colReason')}</TableHead>
                <TableHead className="text-right">{t('offers.colPlan')}</TableHead>
                <TableHead className="text-right">{t('offers.colPrice')}</TableHead>
                <TableHead className="text-right">{t('offers.colCost')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((x) => {
                const lv = levelOf('Cao');
                const disabled = !x.plan_price;
                return (
                  <TableRow key={x._id} data-state={picked.has(x._id) ? 'selected' : undefined}>
                    <TableCell><input type="checkbox" className={CHECKBOX} checked={picked.has(x._id)} disabled={disabled} onChange={() => toggle(x._id)} aria-label={x.fullName} /></TableCell>
                    <TableCell>
                      <Link to={`/app/members/${x._id}`} state={{ from: '/app/offers', fromKey: 'nav.offers' }} className={memberLink}>{x.fullName}</Link>
                      <div className="tabular mt-0.5 text-xs text-subtle">{x.actualPhoneNumber || t('common.noPhone')}</div>
                    </TableCell>
                    <TableCell><div className="flex items-center gap-2.5 whitespace-nowrap"><RiskBadge level={lv} size="sm" /><RiskScore score={scoreOf(x.probability_percent)} level={lv} /></div></TableCell>
                    <TableCell className="min-w-56 text-muted">{mainReasonText({ factor: x.topFactor, legacy: x.mainReason }, market, t, lang)}</TableCell>
                    <TableCell className="tabular whitespace-nowrap text-right">{t('common.months', { n: x.Contract_period })}</TableCell>
                    <TableCell className="tabular whitespace-nowrap text-right">{x.plan_price ? money(x.plan_price) : <span className="text-subtle">{t('offers.noPrice')}</span>}</TableCell>
                    <TableCell className="tabular whitespace-nowrap text-right font-semibold">{x.plan_price ? money(costOf(x)) : '–'}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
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
          <Table>
            <TableBody>
              {result.sent.map((s) => (
                <TableRow key={s.code}>
                  <TableCell className="font-semibold">{s.fullName}</TableCell>
                  <TableCell><OfferCode code={s.code} /></TableCell>
                  <TableCell className="text-right"><CopyButton value={s.message} label={t('member.copyMessage')} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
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
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('offers.colDate')}</TableHead>
              <TableHead>{t('offers.colMember')}</TableHead>
              <TableHead>{t('offers.colCode')}</TableHead>
              <TableHead className="text-right">{t('offers.colDiscount')}</TableHead>
              <TableHead className="text-right">{t('offers.colCost')}</TableHead>
              <TableHead>{t('offers.colExpires')}</TableHead>
              <TableHead>{t('offers.colBy')}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((o) => (
              <TableRow key={o._id}>
                <TableCell className="tabular whitespace-nowrap text-muted">{fmtDate(o.createdAt, lang)}</TableCell>
                <TableCell>
                  <Link to={`/app/members/${o.customer}`} state={{ from: '/app/offers', fromKey: 'nav.offers' }} className={memberLink}>{o.fullName}</Link>
                  <div className="mt-0.5 text-xs text-subtle">{o.kind === 'batch' || !o.kind ? t('offers.kindBatch') : t('offers.kindSingle')}</div>
                </TableCell>
                <TableCell><OfferCode code={o.code} /></TableCell>
                <TableCell className="tabular text-right">{o.discount_percent}%</TableCell>
                <TableCell className="tabular whitespace-nowrap text-right font-semibold">{fmtMoney(o.discount_amount, o.currency, lang)}</TableCell>
                <TableCell className={cn('tabular whitespace-nowrap', new Date(o.expires_at) < new Date() && 'text-subtle')}>{fmtDate(o.expires_at, lang)}</TableCell>
                <TableCell className="whitespace-nowrap text-muted">{o.sent_by || '–'}</TableCell>
                <TableCell className="text-right">{o.message && <CopyButton value={o.message} label={t('member.copyMessage')} />}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}

export default function Offers() {
  const { t, market } = usePrefs();
  const { isAdmin } = useAuth();
  const [tab, setTab] = useState(isAdmin ? 'batch' : 'log');

  return (
    <div className="flex flex-col gap-5">
      <PageHeader className="mb-1" title={t('nav.offers')} description={t('offers.lead')} />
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
