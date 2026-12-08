import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, ArrowLeft, Gift, Pencil, Phone, RefreshCw, Trash2 } from 'lucide-react';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { useApi } from '../lib/useApi';
import { canAffordOffer } from '../lib/offers';
import { actionsFor, factorText, flagText, levelOf, scoreOf } from '../lib/risk';
import { addOnMoney, fmtDate, fmtDateTime, fmtMoney, fmtNum } from '../lib/format';
import {
  Button, Card, ConfirmDialog, CopyButton, EmptyState, ErrorState, Field, MoreMenu, OfferCode, OutreachPill, ResultChips, RiskBadge,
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

  return (
    <div className="assessment">
      <div className="score-block">
        <div className="section-label">{t('level.score')}</div>
        <div className="score-big num">{score}<small>%</small></div>
        <div><RiskBadge level={level} /></div>
        <div className="score-scale" title={t('level.scoreHint')}><div className={`score-scale-fill fill-${level}`} style={{ width: `${score}%` }} /></div>
        <ScoreTicks />
        <div className="field-hint">{t('member.scoreRule')}</div>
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
      </div>
    </div>
  );
}

/** So số buổi tập: trung bình trước đây và tháng này (thang 0–7 buổi/tuần) */
function Frequency({ c }) {
  const { t, lang } = usePrefs();
  const usual = Number(c.Avg_class_frequency_total) || 0;
  const now = Number(c.Avg_class_frequency_current_month) || 0;
  const drop = now < usual * 0.7;
  // Mức chung của phòng lấy từ yếu tố tần suất trong lần đánh giá (nếu có)
  const p = c.prediction || {};
  const freqFactor = [...(p.factors || []), ...(p.protective || [])]
    .find((f) => ['frequency_trend', 'Avg_class_frequency_current_month', 'Avg_class_frequency_total'].includes(f.field) && f.mean !== undefined);
  const gym = freqFactor ? Number(freqFactor.mean) : null;
  const low = gym !== null && now < gym;
  const rows = [
    [t('member.freqUsual'), usual, 'fill-accent'],
    [t('member.freqNow'), now, drop || low ? 'fill-high' : 'fill-accent'],
    ...(gym !== null ? [[t('member.freqGym'), gym, 'fill-neutral']] : []),
  ];
  return (
    <div className="freq">
      <div className="freq-head"><span className="section-label">{t('member.freqTitle')}</span><span className="field-hint">{t('member.freqScale')}</span></div>
      {rows.map(([label, v, fill]) => (
        <div key={label} className="freq-row">
          <span className="freq-label">{label}</span>
          <span className="freq-track" aria-hidden><span className={`freq-fill ${fill}`} style={{ width: `${Math.min(100, Math.max(1, (v / 7) * 100))}%` }} /></span>
          <span className={`freq-value num${fill === 'fill-high' ? ' lv-high' : ''}`}>{t('common.perWeek', { n: fmtNum(v, lang) })}</span>
        </div>
      ))}
    </div>
  );
}

function Tips({ c }) {
  const { t } = usePrefs();
  const level = levelOf(c.prediction?.risk_level);
  const actions = actionsFor(level, c.prediction?.factors || [], t);
  if (!actions.length) return null;
  return (
    <Card title={t('member.tips')}>
      <ol className="action-list">{actions.map((a) => <li key={a}>{a}</li>)}</ol>
    </Card>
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
  // Chỉ giữ những lần điểm hoặc mức thay đổi so với lần trước (chạy lại nhiều lần cùng kết quả không lặp dòng)
  const changes = (c.predictionHistory || []).filter((h, i, all) => i === 0
    || scoreOf(h.probability_percent) !== scoreOf(all[i - 1].probability_percent) || h.risk_level !== all[i - 1].risk_level);
  const list = [...changes].reverse().slice(0, 8);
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
  const { t } = usePrefs();
  const current = c.outreach?.status || 'none';
  const [status, setStatus] = useState(current);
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

  const unchanged = status === current && !note.trim();
  return (
    <Card title={t('member.logTitle')} actions={<OutreachPill status={current} />}>
      <div className="stack" style={{ gap: 14 }}>
        <ResultChips value={status} onChange={setStatus} label={t('member.logTitle')} />
        <Field label={t('member.careNote')} optional htmlFor="care-note">
          <Textarea id="care-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('member.careNotePh')} maxLength={1000} />
        </Field>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="field-hint">{status === 'none' ? t('member.careNone') : t('member.careWill', { s: t(`outreach.${status}`) })}</span>
          <Button variant="primary" onClick={save} loading={saving} disabled={unchanged}>{t('member.careSave')}</Button>
        </div>
      </div>
    </Card>
  );
}

function CareLog({ c }) {
  const { t, lang } = usePrefs();
  return (
    <Card title={t('member.careLog')}>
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
  // Mở từ nút "Thêm số" ở Danh sách ưu tiên: mở luôn hộp sửa thông tin
  const [editing, setEditing] = useState(() => Boolean(location.state?.edit));
  const [offering, setOffering] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState('');
  const c = detail.data;
  // Đóng hộp sửa thì bỏ cờ edit trong lịch sử trình duyệt, để tải lại trang không tự mở lại
  const closeEdit = () => {
    setEditing(false);
    if (location.state?.edit) navigate(location.pathname, { replace: true, state: { ...location.state, edit: false } });
  };

  const recalc = async () => {
    if (busy) return;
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
            <span className="num">{t('common.years', { n: c.Age })}</span>
            <span className="num">{t('member.memberFor', { n: fmtNum(c.Lifetime, lang, 0) })}</span>
            <span className="num">{t('outreachPage.plan', { n: c.Contract_period })}, {t('member.leftShort', { n: fmtNum(c.Month_to_end_contract, lang, 0) })}</span>
            <span>{t(`market.${c.region || 'vn'}`)}</span>
          </div>
        </div>
        <div className="page-actions">
          <Button variant="ghost" icon={Pencil} onClick={() => setEditing(true)}>{t('member.editInfo')}</Button>
          {/* Nút bị khóa không nhận rê chuột, nên đặt lời giải thích trên lớp bọc ngoài */}
          <span title={offerBlock || undefined}>
            <Button icon={Gift} onClick={() => setOffering(true)} disabled={Boolean(offerBlock) || offerLoading}>
              {t('member.createOffer')}
            </Button>
          </span>
          {c.actualPhoneNumber && (
            <a className="btn btn-primary" href={`tel:${String(c.actualPhoneNumber).replace(/[^\d+]/g, '')}`}>
              <Phone size={15} aria-hidden />{t('member.callPhone', { p: c.actualPhoneNumber })}
            </a>
          )}
          <MoreMenu label={t('common.more')} items={[
            { label: busy === 'recalc' ? t('common.loading') : t('member.recalc'), icon: RefreshCw, onClick: recalc },
            ...(isAdmin ? [{ label: t('common.delete'), icon: Trash2, danger: true, onClick: () => setDeleting(true) }] : []),
          ]} />
        </div>
      </div>

      {/* Màn hẹp: hai cột gộp thành một và xếp lại theo thứ tự (pd-*), để ô ghi kết quả nằm ngay sau "Vì sao cần gọi" */}
      <div className="grid-main detail-grid">
        <div className="stack">
          <div className="pd-why">
            <Card title={level === 'high' || level === 'watch' ? t('member.whyCall') : t('level.title')}
              description={t('member.lastAssessed', { t: fmtDateTime(c.prediction?.last_predicted_at, lang) })}>
              <Assessment c={c} />
              {level !== 'pending' && <Frequency c={c} />}
            </Card>
          </div>
          <div className="pd-tips"><Tips c={c} /></div>
          <div className="pd-metrics"><Card title={t('member.metrics')} padded={false}><Metrics c={c} /></Card></div>
          <div className="pd-history"><Card title={t('member.history')} padded={false}><History c={c} /></Card></div>
        </div>
        <div className="stack">
          <div className="pd-care"><Care key={c.outreach?.updatedAt || 'none'} c={c} onChange={detail.setData} /></div>
          <div className="pd-log"><CareLog c={c} /></div>
          <div className="pd-offers"><Offers c={c} blockText={!isAdmin && canOffer ? offerBlock : ''} /></div>
        </div>
      </div>

      {editing && c && <MemberForm open customer={c} onClose={closeEdit} onSaved={() => detail.reload()} />}
      {offering && <OfferDialog open customer={c} onClose={() => setOffering(false)} onCreated={() => { detail.reload(); allowance.reload(); }} />}
      <ConfirmDialog open={deleting} onClose={() => setDeleting(false)} onConfirm={remove} loading={busy === 'delete'} danger
        title={t('member.deleteTitle', { name: c.fullName })} description={t('member.deleteText')} confirmLabel={t('common.delete')} />
    </>
  );
}
