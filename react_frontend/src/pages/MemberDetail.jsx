import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, ArrowLeft, Gift, Pencil, RefreshCw, Trash2 } from 'lucide-react';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { useApi } from '../lib/useApi';
import { canAffordOffer } from '../lib/offers';
import { actionsFor, factorText, flagText, levelOf, scoreOf } from '../lib/risk';
import { addOnMoney, fmtDate, fmtDateTime, fmtMoney, fmtNum, fmtRelative } from '../lib/format';
import {
  Button, Card, ConfirmDialog, CopyButton, EmptyState, ErrorState, Field, MoreMenu, OfferCode, OutreachPill, OutreachSelect, RiskBadge,
  Skeleton, Textarea,
  ScoreTicks,
} from '../ui';
import MemberForm from './MemberForm';
import OfferDialog from './OfferDialog';

function Assessment({ c }) {
  const { t, lang } = usePrefs();
  const p = c.prediction || {};
  const level = levelOf(p.risk_level);
  const score = scoreOf(p.probability_percent);
  const market = c.region || 'vn';

  if (level === 'pending') return <EmptyState title={t('member.notAssessed')} />;

  const factors = p.factors || [];
  const reasons = factors.length
    ? factors.map((f) => ({ key: f.field, text: factorText(f, market, t, lang) }))
    : (p.reasons || []).map((r) => ({ key: r, text: r.split('. ')[0], sub: r.split('. ').slice(1).join('. ') }));
  const strengths = (p.protective || []).map((f) => ({ key: f.field, text: factorText(f, market, t, lang) }));
  const flags = (p.flags || []).filter((f) => f.code);
  const actions = actionsFor(level, factors, t);

  return (
    <div className="assessment">
      <div className="score-block">
        <div className="section-label">{t('level.score')}</div>
        <div className="score-big num">{score}<small>%</small></div>
        <div><RiskBadge level={level} /></div>
        <div className="score-scale" title={t('level.scoreHint')}><div className={`score-scale-fill fill-${level}`} style={{ width: `${score}%` }} /></div>
        <ScoreTicks />
        <div className="field-hint">{t('member.lastAssessed', { t: fmtRelative(p.last_predicted_at, lang) })}</div>
      </div>
      <div className="stack" style={{ gap: 20 }}>
        <div>
          <div className="section-label">{t('member.reasons')}</div>
          {reasons.length ? (
            <ul className="reason-list">
              {reasons.map((r) => (
                <li key={r.key} className="reason">
                  <span className={`reason-marker marker-${level}`} />
                  <span>{r.text}{r.sub && <span className="reason-sub">{r.sub}</span>}</span>
                </li>
              ))}
            </ul>
          ) : <p className="muted">{t('member.noReasons')}</p>}
        </div>
        {strengths.length > 0 && (
          <div>
            <div className="section-label">{t('member.strengths')}</div>
            <ul className="reason-list">
              {strengths.map((r) => <li key={r.key} className="reason"><span className="reason-marker marker-healthy" />{r.text}</li>)}
            </ul>
          </div>
        )}
        {flags.length > 0 && (
          <div className="notice"><AlertTriangle size={15} aria-hidden />
            <div><div style={{ color: 'var(--text)', fontWeight: 500 }}>{t('member.checkData')}</div>{flags.map((f) => <div key={f.field + f.code}>{flagText(f, t)}</div>)}</div>
          </div>
        )}
        <div>
          <div className="section-label">{t('member.actions')}</div>
          <ol className="action-list">{actions.map((a) => <li key={a}>{a}</li>)}</ol>
        </div>
      </div>
    </div>
  );
}

function Metrics({ c }) {
  const { t, lang } = usePrefs();
  const market = c.region || 'vn';
  const items = [
    [t('field.plan'), t('common.months', { n: c.Contract_period })],
    [t('field.monthsLeft'), t('common.months', { n: fmtNum(c.Month_to_end_contract, lang, 0) })],
    [t('field.memberFor'), t('common.months', { n: fmtNum(c.Lifetime, lang, 0) })],
    [t('field.age'), t('common.years', { n: c.Age })],
    [t('field.freqTotal'), t('common.perWeek', { n: fmtNum(c.Avg_class_frequency_total, lang) })],
    [t('field.freqNow'), t('common.perWeek', { n: fmtNum(c.Avg_class_frequency_current_month, lang) })],
    [t('field.addOn'), addOnMoney(c.Avg_additional_charges_total, market, lang)],
  ];
  return (
    <div className="metric-grid-wrap">
      <div className="metric-grid">
        {items.map(([label, value]) => (
          <div key={label} className="metric"><div className="metric-label">{label}</div><div className="metric-value num">{value}</div></div>
        ))}
      </div>
    </div>
  );
}

function History({ c }) {
  const { t, lang } = usePrefs();
  const list = [...(c.predictionHistory || [])].reverse().slice(0, 8);
  if (!list.length) return <p className="muted card-body">{t('member.historyEmpty')}</p>;
  return (
    <table className="table">
      <tbody>
        {list.map((h, i) => {
          const lv = levelOf(h.risk_level);
          return (
            <tr key={`${h.last_predicted_at}-${i}`}>
              <td className="muted num">{fmtDateTime(h.last_predicted_at, lang)}</td>
              <td><RiskBadge level={lv} size="sm" /></td>
              <td className="is-num num">{scoreOf(h.probability_percent)}%</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Care({ c, onChange }) {
  const { t, lang } = usePrefs();
  const [status, setStatus] = useState(c.outreach?.status || 'none');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const res = await api.patch(`/customers/${c._id}/outreach`, { status, note });
      toast.success(t('member.careSaved'));
      setNote('');
      onChange(res.data.customer);
    } catch (err) {
      if (!err.sessionExpired) toast.error(errorText(err, t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card title={t('member.care')} actions={<OutreachPill status={c.outreach?.status || 'none'} />}>
      <div className="stack" style={{ gap: 12 }}>
        <Field label={t('member.careUpdate')}>
          <OutreachSelect value={status} onChange={setStatus} />
        </Field>
        <Field label={t('member.careNote')} optional htmlFor="care-note">
          <Textarea id="care-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('member.careNotePh')} maxLength={1000} />
        </Field>
        <div><Button variant="primary" onClick={save} loading={saving}>{t('member.careSave')}</Button></div>
      </div>
      <div className="section-label" style={{ marginTop: 24 }}>{t('member.careLog')}</div>
      {(c.outreachLog || []).length === 0 ? <p className="muted">{t('member.careLogEmpty')}</p> : (
        <ol className="timeline">
          {c.outreachLog.slice(0, 20).map((e, i) => (
            <li key={`${e.at}-${i}`} className="timeline-item">
              <span className="timeline-dot" aria-hidden />
              <div className="timeline-head"><OutreachPill status={e.status} /><span className="timeline-meta">{fmtDateTime(e.at, lang)} · {e.by}</span></div>
              {e.note && <p className="timeline-note">{e.note}</p>}
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function Offers({ c, blockText }) {
  const { t, lang } = usePrefs();
  const offers = c.offers || [];
  return (
    <Card title={t('member.offers')}>
      {blockText && <p className="field-hint" style={{ marginBottom: 12 }}>{blockText}</p>}
      {offers.length === 0 ? <p className="muted">{t('member.offersEmpty')}</p> : offers.map((o) => (
        <div key={o.code} className="offer-item">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <OfferCode code={o.code} />
            <span className="muted num">-{o.discount_percent}% · {fmtMoney(o.discount_amount, o.currency, lang)}</span>
          </div>
          <div className="field-hint">{fmtDate(o.createdAt, lang)} · {t('member.expires', { d: fmtDate(o.expires_at, lang) })}{o.sent_by ? ` · ${o.sent_by}` : ''}</div>
          {o.message && <div><CopyButton value={o.message} label={t('member.copyMessage')} /></div>}
        </div>
      ))}
    </Card>
  );
}

export default function MemberDetail() {
  const { id } = useParams();
  const { t, lang } = usePrefs();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Quay lại đúng danh sách (kèm bộ lọc, trang) mà người dùng mở hồ sơ này từ đó
  const from = typeof location.state?.from === 'string' && location.state.from.startsWith('/app/') ? location.state.from : '/app/members';
  const fromKey = String(location.state?.fromKey || '');
  const fromLabel = fromKey.startsWith('nav.') ? t(fromKey) : t('member.back');
  const detail = useApi(`/customers/${id}`, undefined, id);
  // Nhân viên chỉ tạo mã trong hạn mức tháng: biết trước để khóa nút, không bắt mở hộp thoại mới thấy
  const allowance = useApi(isAdmin || !detail.data ? null : '/offers/allowance', { region: detail.data?.region || 'vn' }, detail.data?.region);
  const [editing, setEditing] = useState(false);
  const [offering, setOffering] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState('');
  const c = detail.data;

  const recalc = async () => {
    setBusy('recalc');
    try {
      const res = await api.post(`/customers/${id}/rescore`);
      detail.setData(res.data.customer);
      toast.success(t('member.recalcDone'));
    } catch (err) {
      if (!err.sessionExpired) toast.error(errorText(err, t));
    } finally {
      setBusy('');
    }
  };

  const remove = async () => {
    setBusy('delete');
    try {
      await api.delete(`/customers/${id}`);
      toast.success(t('member.deleted'));
      navigate(from, { replace: true });
    } catch (err) {
      if (!err.sessionExpired) toast.error(errorText(err, t));
      setBusy('');
    }
  };

  const back = <Link to={from} className="back-link"><ArrowLeft size={14} aria-hidden /> {fromLabel}</Link>;

  if (detail.error && !c) return <>{back}<ErrorState message={detail.error} onRetry={detail.reload} /></>;
  if (!c) return <>{back}<div className="stack"><Skeleton width={240} height={24} /><Skeleton height={160} /></div></>;

  const level = levelOf(c.prediction?.risk_level);
  const canOffer = level === 'high' || level === 'watch';
  const al = allowance.data;
  let offerBlock = '';
  if (!canOffer) offerBlock = t('offers.staffCannot');
  else if (!isAdmin && al && al.budget <= 0) offerBlock = t('offers.allowanceNoneStaff');
  // Còn hạn mức nhưng không đủ cho mã rẻ nhất của gói hội viên này
  else if (!isAdmin && al && !canAffordOffer(al, c.region || 'vn', c.Contract_period)) offerBlock = t('offers.allowanceUsedUp');
  // Nhân viên: khóa nút trong lúc chưa biết hạn mức (không có lời giải thích vì chưa có gì để nói)
  const offerLoading = !isAdmin && canOffer && !al && !allowance.error;

  return (
    <>
      {back}
      <div className="detail-head">
        <div>
          <h1 className="detail-name">{c.fullName} <RiskBadge level={level} /></h1>
          <div className="detail-meta">
            <span className="num">{c.actualPhoneNumber || t('common.noPhone')}</span>
            <span>{t(`market.${c.region || 'vn'}`)}</span>
            <span>{t('outreachPage.plan', { n: c.Contract_period })}</span>
            <span>{t('member.lastAssessed', { t: fmtDate(c.prediction?.last_predicted_at, lang) })}</span>
          </div>
        </div>
        <div className="page-actions">
          <Button icon={RefreshCw} onClick={recalc} loading={busy === 'recalc'}>{t('member.recalc')}</Button>
          <Button icon={Pencil} onClick={() => setEditing(true)}>{t('member.editInfo')}</Button>
          {/* Nút bị khóa không nhận rê chuột, nên đặt lời giải thích trên lớp bọc ngoài */}
          <span title={offerBlock || undefined}>
            <Button variant="primary" icon={Gift} onClick={() => setOffering(true)} disabled={Boolean(offerBlock) || offerLoading}>
              {t('member.createOffer')}
            </Button>
          </span>
          {isAdmin && <MoreMenu label={t('common.more')} items={[{ label: t('common.delete'), icon: Trash2, danger: true, onClick: () => setDeleting(true) }]} />}
        </div>
      </div>

      <div className="grid-main">
        <div className="stack">
          <Card title={t('level.title')}><Assessment c={c} /></Card>
          <Card title={t('member.metrics')} padded={false}><Metrics c={c} /></Card>
          <Card title={t('member.history')} padded={false}><History c={c} /></Card>
        </div>
        <div className="stack">
          <Care key={c.outreach?.updatedAt || 'none'} c={c} onChange={detail.setData} />
          <Offers c={c} blockText={!isAdmin && canOffer ? offerBlock : ''} />
        </div>
      </div>

      {editing && <MemberForm open customer={c} onClose={() => setEditing(false)} onSaved={() => detail.reload()} />}
      {offering && <OfferDialog open customer={c} onClose={() => setOffering(false)} onCreated={() => { detail.reload(); allowance.reload(); }} />}
      <ConfirmDialog open={deleting} onClose={() => setDeleting(false)} onConfirm={remove} loading={busy === 'delete'} danger
        title={t('member.deleteTitle', { name: c.fullName })} description={t('member.deleteText')} confirmLabel={t('common.delete')} />
    </>
  );
}
