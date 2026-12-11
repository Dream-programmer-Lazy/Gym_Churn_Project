import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, ArrowLeft, Gift, Pencil, Phone, RefreshCw, Trash2 } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { levelSolid, levelText } from '@/lib/levelStyle';
import { cn } from '@/lib/utils';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { useApi } from '../lib/useApi';
import { canAffordOffer } from '../lib/offers';
import { actionsFor, factorText, flagText, levelOf, scoreOf } from '../lib/risk';
import { fmtDate, fmtDateTime, fmtMoney, fmtNum } from '../lib/format';
import {
  Button, Card, ConfirmDialog, CopyButton, EmptyState, ErrorState, Field, MoreMenu, OfferCode, OutreachPill, ResultChips, RiskBadge,
  ScoreTicks, Skeleton, Table, TableBody, TableCell, TableRow, Textarea,
} from '../ui';
import MemberForm from './MemberForm';
import OfferDialog from './OfferDialog';
import ScoreTrend from './member/ScoreTrend';

/** Nhãn nhỏ đầu mỗi phần trong thẻ */
function SectionLabel({ children }) {
  return <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-subtle">{children}</div>;
}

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
    <div className="grid gap-6 sm:grid-cols-[200px_minmax(0,1fr)]">
      <div>
        <SectionLabel>{t('level.score')}</SectionLabel>
        <div className={cn('tabular text-[56px] font-extrabold leading-none tracking-tighter', levelText(level))}>
          {score}<span className="text-2xl font-bold">%</span>
        </div>
        <div className="mt-2"><RiskBadge level={level} /></div>
        <div className="relative mt-4 h-2 rounded-full bg-surface-3" title={t('level.scoreHint')}>
          <div className={cn('h-full rounded-full', levelSolid(level))} style={{ width: `${score}%` }} />
          {[50, 70].map((v) => <span key={v} className="absolute -top-0.5 -bottom-0.5 w-0.5 bg-surface" style={{ left: `${v}%` }} aria-hidden />)}
        </div>
        <ScoreTicks />
        <p className="mt-2 text-xs text-muted">{t('member.scoreRule')}</p>
      </div>
      <div className="flex flex-col gap-5">
        <div>
          <SectionLabel>{t('member.reasons')}</SectionLabel>
          {reasons.length ? (
            <ul className="flex flex-col gap-2.5">
              {reasons.map((r) => (
                <li key={r.key} className="flex gap-2.5 text-sm">
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', levelSolid(level))} aria-hidden />
                  <span>{r.text}{r.sub && <span className="block text-xs text-subtle">{r.sub}</span>}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted">{t('member.noReasons')}</p>}
        </div>
        {strengths.length > 0 && (
          <div>
            <SectionLabel>{t('member.strengths')}</SectionLabel>
            <ul className="flex flex-col gap-2.5">
              {strengths.map((r) => (
                <li key={r.key} className="flex gap-2.5 text-sm"><span className="mt-1.5 size-2 shrink-0 rounded-full bg-healthy" aria-hidden />{r.text}</li>
              ))}
            </ul>
          </div>
        )}
        {flags.length > 0 && (
          <div className="flex gap-2.5 rounded-lg border border-watch/30 bg-watch-soft px-3.5 py-3 text-[13px] text-watch-text">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden />
            <div><div className="font-semibold">{t('member.checkData')}</div>{flags.map((f) => <div key={f.field + f.code}>{flagText(f, t)}</div>)}</div>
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
    [t('member.freqUsual'), usual, 'bg-primary'],
    [t('member.freqNow'), now, drop || low ? 'bg-high' : 'bg-primary'],
    ...(gym !== null ? [[t('member.freqGym'), gym, 'bg-subtle']] : []),
  ];
  return (
    <div className="mt-6 border-t border-border pt-5">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <SectionLabel>{t('member.freqTitle')}</SectionLabel>
        <span className="text-xs text-subtle">{t('member.freqScale')}</span>
      </div>
      <div className="flex flex-col gap-2.5">
        {rows.map(([label, v, fill]) => (
          <div key={label} className="grid grid-cols-[150px_minmax(0,1fr)_110px] items-center gap-3 text-[13px]">
            <span className="text-muted">{label}</span>
            <span className="h-2 overflow-hidden rounded-full bg-surface-3" aria-hidden>
              <span className={cn('block h-full rounded-full', fill)} style={{ width: `${Math.min(100, Math.max(1, (v / 7) * 100))}%` }} />
            </span>
            <span className={cn('tabular text-right font-semibold', fill === 'bg-high' && 'text-high-text')}>{t('common.perWeek', { n: fmtNum(v, lang) })}</span>
          </div>
        ))}
      </div>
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
      <ol className="flex flex-col gap-3">
        {actions.map((a, i) => (
          <li key={a} className="flex gap-3 text-sm">
            <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-bold text-primary-text">{i + 1}</span>
            <span className="pt-0.5">{a}</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function Metrics({ c }) {
  const { t, lang } = usePrefs();
  const items = [
    [t('field.plan'), t('common.months', { n: c.Contract_period })],
    [t('field.monthsLeft'), t('common.months', { n: fmtNum(c.Month_to_end_contract, lang, 0) })],
    [t('field.memberFor'), t('common.months', { n: fmtNum(c.Lifetime, lang, 0) })],
    [t('field.age'), t('common.years', { n: c.Age })],
    [t('field.group'), c.Group_visits === 1 ? t('field.groupYes') : c.Group_visits === 0 ? t('field.groupNo') : t('common.never')],
  ];
  return (
    <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-5">
      {items.map(([label, value]) => (
        <div key={label} className="bg-surface px-5 py-4">
          <div className="text-xs text-muted">{label}</div>
          <div className="tabular mt-0.5 font-semibold">{value}</div>
        </div>
      ))}
    </div>
  );
}

function History({ c }) {
  const { t, lang } = usePrefs();
  // Chỉ giữ những lần điểm hoặc mức thay đổi so với lần trước (chạy lại nhiều lần cùng kết quả không lặp dòng)
  const changes = (c.predictionHistory || []).filter((h, i, all) => i === 0
    || scoreOf(h.probability_percent) !== scoreOf(all[i - 1].probability_percent) || h.risk_level !== all[i - 1].risk_level);
  const list = [...changes].reverse().slice(0, 8);
  if (!list.length) return <p className="p-5 text-sm text-muted">{t('member.historyEmpty')}</p>;
  return (
    <>
      <div className="px-5 pt-4"><ScoreTrend history={changes} /></div>
      <Table>
        <TableBody>
          {list.map((h, i) => {
            const lv = levelOf(h.risk_level);
            return (
              <TableRow key={`${h.last_predicted_at}-${i}`}>
                <TableCell className="tabular text-muted">{fmtDateTime(h.last_predicted_at, lang)}</TableCell>
                <TableCell><RiskBadge level={lv} size="sm" /></TableCell>
                <TableCell className="tabular text-right font-semibold">{scoreOf(h.probability_percent)}%</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </>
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
      <div className="flex flex-col gap-4">
        <ResultChips value={status} onChange={setStatus} label={t('member.logTitle')} />
        <Field label={t('member.careNote')} optional htmlFor="care-note">
          <Textarea id="care-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('member.careNotePh')} maxLength={1000} />
        </Field>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted">{status === 'none' ? t('member.careNone') : t('member.careWill', { s: t(`outreach.${status}`) })}</span>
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
      {(c.outreachLog || []).length === 0 ? <p className="text-sm text-muted">{t('member.careLogEmpty')}</p> : (
        <ol className="relative flex flex-col gap-4 before:absolute before:bottom-1 before:left-[5px] before:top-1 before:w-px before:bg-border">
          {c.outreachLog.slice(0, 20).map((e, i) => (
            <li key={`${e.at}-${i}`} className="relative pl-6">
              <span className="absolute left-0 top-1.5 size-[11px] rounded-full border-2 border-surface bg-primary" aria-hidden />
              <div className="flex flex-wrap items-center gap-2"><OutreachPill status={e.status} /><span className="tabular text-xs text-subtle">{fmtDateTime(e.at, lang)} · {e.by}</span></div>
              {e.note && <p className="mt-1.5 text-[13px] text-muted">{e.note}</p>}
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
      {blockText && <p className="mb-3 text-xs text-muted">{blockText}</p>}
      {offers.length === 0 ? <p className="text-sm text-muted">{t('member.offersEmpty')}</p> : (
        <div className="flex flex-col divide-y divide-border">
          {offers.map((o) => (
            <div key={o.code} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0">
              <div className="flex items-center justify-between gap-3">
                <OfferCode code={o.code} />
                <span className="tabular text-[13px] text-muted">-{o.discount_percent}% · {fmtMoney(o.discount_amount, o.currency, lang)}</span>
              </div>
              <div className="text-xs text-subtle">{fmtDate(o.createdAt, lang)} · {t('member.expires', { d: fmtDate(o.expires_at, lang) })}{o.sent_by ? ` · ${o.sent_by}` : ''}</div>
              {o.message && <div><CopyButton value={o.message} label={t('member.copyMessage')} /></div>}
            </div>
          ))}
        </div>
      )}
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
  // Mở từ nút "Thêm số" ở Danh sách ưu tiên: mở luôn hộp sửa thông tin, con trỏ ở ô Số điện thoại
  // ('' = đóng, 'details' = mở bằng nút Sửa thông tin, 'phone' = mở từ Thêm số)
  const [editing, setEditing] = useState(() => (location.state?.edit ? 'phone' : ''));
  const [offering, setOffering] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState('');
  const c = detail.data;
  // Đóng hộp sửa thì bỏ cờ edit trong lịch sử trình duyệt, để tải lại trang không tự mở lại
  const closeEdit = () => {
    setEditing('');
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

  const back = (
    <Link to={from} className="mb-4 inline-flex items-center gap-1.5 rounded-md text-[13px] font-medium text-muted transition-colors hover:text-foreground">
      <ArrowLeft size={14} aria-hidden /> {fromLabel}
    </Link>
  );

  if (detail.error && !c) return <>{back}<ErrorState message={detail.error} onRetry={detail.reload} /></>;
  if (!c) return <>{back}<div className="flex flex-col gap-4"><Skeleton width={240} height={28} /><Skeleton height={220} className="rounded-xl" /></div></>;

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

  const meta = [
    c.actualPhoneNumber || t('common.noPhone'),
    t('common.years', { n: c.Age }),
    t('member.memberFor', { n: fmtNum(c.Lifetime, lang, 0) }),
    `${t('outreachPage.plan', { n: c.Contract_period })}, ${t('member.leftShort', { n: fmtNum(c.Month_to_end_contract, lang, 0) })}`,
    t(`market.${c.region || 'vn'}`),
  ];

  return (
    <>
      {back}
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-bold tracking-tight">{c.fullName} <RiskBadge level={level} /></h1>
          <div className="tabular mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
            {meta.map((x) => <span key={x}>{x}</span>)}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" icon={Pencil} onClick={() => setEditing('details')}>{t('member.editInfo')}</Button>
          {/* Nút bị khóa không nhận rê chuột, nên đặt lời giải thích trên lớp bọc ngoài */}
          <span title={offerBlock || undefined}>
            <Button icon={Gift} onClick={() => setOffering(true)} disabled={Boolean(offerBlock) || offerLoading}>
              {t('member.createOffer')}
            </Button>
          </span>
          {c.actualPhoneNumber && (
            <a className={buttonVariants({ variant: 'primary' })} href={`tel:${String(c.actualPhoneNumber).replace(/[^\d+]/g, '')}`}>
              <Phone size={15} aria-hidden />{t('member.callPhone', { p: c.actualPhoneNumber })}
            </a>
          )}
          <MoreMenu label={t('common.more')} items={[
            { label: busy === 'recalc' ? t('common.loading') : t('member.recalc'), icon: RefreshCw, onClick: recalc },
            ...(isAdmin ? [{ label: t('common.delete'), icon: Trash2, danger: true, onClick: () => setDeleting(true) }] : []),
          ]} />
        </div>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
        <div className="flex min-w-0 flex-col gap-5">
          <Card title={level === 'high' || level === 'watch' ? t('member.whyCall') : t('level.title')}
            description={t('member.lastAssessed', { t: fmtDateTime(c.prediction?.last_predicted_at, lang) })}>
            <Assessment c={c} />
            {level !== 'pending' && <Frequency c={c} />}
          </Card>
          <Tips c={c} />
          <Card title={t('member.metrics')} padded={false}><Metrics c={c} /></Card>
          <Card title={t('member.history')} padded={false}><History c={c} /></Card>
        </div>
        <div className="flex min-w-0 flex-col gap-5 lg:sticky lg:top-20">
          <Care key={c.outreach?.updatedAt || 'none'} c={c} onChange={detail.setData} />
          <CareLog c={c} />
          <Offers c={c} blockText={!isAdmin && canOffer ? offerBlock : ''} />
        </div>
      </div>

      {editing && c && <MemberForm open customer={c} focusPhone={editing === 'phone'} onClose={closeEdit} onSaved={() => detail.reload()} />}
      {offering && <OfferDialog open customer={c} onClose={() => setOffering(false)} onCreated={() => { detail.reload(); allowance.reload(); }} />}
      <ConfirmDialog open={deleting} onClose={() => setDeleting(false)} onConfirm={remove} loading={busy === 'delete'} danger
        title={t('member.deleteTitle', { name: c.fullName })} description={t('member.deleteText')} confirmLabel={t('common.delete')} />
    </>
  );
}
