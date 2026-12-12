import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, m } from 'motion/react';
import {
  Activity, AlertTriangle, ArrowLeft, ArrowRight, Check, ClipboardCheck, FileText, Gauge, Lightbulb, RotateCcw, UserPlus, UserRound,
} from 'lucide-react';
import { api, errorText } from '../lib/api';
import { usePrefs } from '../lib/prefs';
import { emptyValues, parseNum, PLANS, validate } from '../lib/member';
import { toTrialRow, TRIAL_FEATURES, useTrial } from '../lib/trial';
import { levelSolid, levelSoft, levelText } from '../lib/levelStyle';
import { cn } from '../lib/utils';
import Logo from '../layout/Logo';
import { Button, ErrorState, Input, PageHeader, RiskBadge, ScoreTicks, Segmented, ThemeToggle } from '../ui';
import MemberForm from './MemberForm';

/**
 * MÀN DỰ BÁO MỘT HỘI VIÊN. Dùng ở hai nơi:
 * - /du-bao: công khai, không cần đăng nhập (đường cũ /nhap-thu-cong tự chuyển sang). Kết quả được thêm vào bảng
 *   ở trang chủ (lib/trial.jsx) để xuất file Excel cùng các dòng khác.
 * - /app/du-bao (inApp): mục Dự báo trong app cho Admin và nhân viên, dự báo cả người chưa là hội viên.
 *   Không lưu gì cho tới khi bấm "Lưu thành hội viên" (mở form thêm hội viên đã điền sẵn).
 * Nhập họ tên, mã hội viên (không bắt buộc) và đúng 7 cột của mô hình theo 4 bước
 * (thông tin cơ bản, hợp đồng, thói quen tập, kiểm tra), rồi bấm Dự báo.
 * Bước đang mở nằm trên URL (?buoc=2) để nút Quay lại của trình duyệt lùi đúng một bước.
 * Thị trường lấy theo lựa chọn đang dùng (trang chủ hoặc thanh trên cùng của app).
 * Chỉ gọi POST /api/predict, không lưu gì vào cơ sở dữ liệu.
 */

// Họ tên + mã hội viên (không bắt buộc) và đúng 7 cột của mô hình (lib/trial.jsx TRIAL_FEATURES)
const STEPS = [
  { key: 'basic', Icon: UserRound, fields: ['fullName', 'memberId', 'Age'] },
  { key: 'contract', Icon: FileText, fields: ['Contract_period', 'Month_to_end_contract', 'Lifetime'] },
  { key: 'habits', Icon: Activity, fields: ['Group_visits', 'Avg_class_frequency_total', 'Avg_class_frequency_current_month'] },
  { key: 'review', Icon: ClipboardCheck, fields: [] },
];

/** Một dòng: nhãn bên trái, ô nhập / nút chọn bên phải (giống mẫu) */
function Row({ label, hint, htmlFor, error, optional, children }) {
  const { t } = usePrefs();
  return (
    <div className="grid items-center gap-x-6 gap-y-2 border-b border-border py-4 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_260px]">
      <div>
        <label htmlFor={htmlFor} className="flex flex-wrap items-baseline gap-x-2 text-sm font-medium">
          {label}
          {optional && <span className="text-xs font-normal text-subtle">{t('common.optional')}</span>}
        </label>
        {hint && <p className="mt-0.5 text-xs text-muted">{hint}</p>}
      </div>
      <div className="flex flex-col gap-1.5 sm:items-end">
        {children}
        {error && <p className="text-xs text-high-text" role="alert">{error}</p>}
      </div>
    </div>
  );
}

/** Danh sách bước bên trái: bước đã qua có dấu tích và bấm để quay lại */
function Stepper({ step, onGo }) {
  const { t } = usePrefs();
  return (
    <ol className="flex flex-col gap-1" aria-label={t('wizard.progressAria')}>
      {STEPS.map((s, i) => {
        const done = i < step;
        const active = i === step;
        return (
          <li key={s.key}>
            <button type="button" disabled={!done} onClick={() => onGo(i)} aria-current={active ? 'step' : undefined}
              className={cn(
                'relative flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm transition-colors',
                active ? 'font-semibold text-foreground' : done ? 'cursor-pointer text-muted hover:bg-surface-2 hover:text-foreground' : 'text-subtle',
              )}>
              {active && <m.span layoutId="wz-step" className="absolute inset-0 rounded-lg border border-border bg-surface shadow-card" transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }} />}
              <span className={cn(
                'relative grid size-7 shrink-0 place-items-center rounded-full border text-xs font-bold transition-colors',
                done ? 'border-primary bg-primary text-primary-foreground' : active ? 'border-primary bg-primary-soft text-primary-text' : 'border-border bg-surface',
              )}>
                {done ? <Check size={14} strokeWidth={3} aria-hidden /> : <s.Icon size={14} aria-hidden />}
              </span>
              <span className="relative">
                <span className="tabular block text-[11px] font-medium uppercase tracking-wider text-subtle">{t('wizard.step', { n: i + 1, total: STEPS.length })}</span>
                {t(`wizard.${s.key}`)}
              </span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function Result({ data }) {
  const { t } = usePrefs();
  const row = toTrialRow('view', data);
  const reasons = data.reasons || [];
  const warnings = data.warnings || [];
  const advice = data.advice || {};
  const level = row.level;
  return (
    <m.section aria-live="polite" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: [0.23, 1, 0.32, 1] }}
      className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
      <div className={cn('h-1', levelSolid(level))} aria-hidden />
      <div className="grid gap-6 p-6 sm:grid-cols-[220px_minmax(0,1fr)]">
        <div>
          <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold"><Gauge size={16} className="text-primary-text" aria-hidden />{t('wizard.resultTitle')}</h2>
          <div className="text-xs text-muted">{t('level.score')}</div>
          <div className={cn('tabular text-6xl font-extrabold leading-none tracking-tighter', levelText(level))}>
            {row.score}<span className="text-2xl font-bold">%</span>
          </div>
          <div className="mt-3"><RiskBadge level={level} /></div>
          {/* Kết luận bằng lời: "rời bỏ hay ở lại" (góp ý buổi demo 1, B1-04) */}
          <p className={cn('mt-3 text-base font-semibold', levelText(level))}>
            <span className="text-xs font-medium text-muted">{t('level.verdictLabel')}: </span>{t(`level.verdict.${level}`)}
          </p>
          <p className="mt-0.5 text-xs text-muted">{t('level.verdictNote')}</p>
          <div className="relative mt-4 h-2 rounded-full bg-surface-3">
            <m.div className={cn('h-full rounded-full', levelSolid(level))} initial={{ width: 0 }} animate={{ width: `${row.score}%` }} transition={{ duration: 0.8, ease: [0.23, 1, 0.32, 1] }} />
            {[50, 70].map((v) => <span key={v} className="absolute -bottom-0.5 -top-0.5 w-0.5 bg-surface" style={{ left: `${v}%` }} aria-hidden />)}
          </div>
          <ScoreTicks />
        </div>
        <div className="flex flex-col gap-4">
          <div className={cn('rounded-lg px-4 py-3.5', levelSoft(level))}>
            <div className="mb-1 flex items-center gap-2 text-[13px] font-semibold"><Lightbulb size={15} aria-hidden />{t('wizard.advice')}</div>
            <p className="text-sm"><b>{advice.title}.</b> {advice.text}</p>
            {advice.actions?.length > 0 && (
              <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 text-sm">{advice.actions.map((a) => <li key={a}>{a}</li>)}</ul>
            )}
          </div>
          {reasons.length > 0 && (
            <div>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-subtle">{t('wizard.why')}</div>
              <ul className="flex flex-col gap-2.5">
                {reasons.map((r) => (
                  <li key={r.title} className="flex gap-2.5 text-sm">
                    <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', levelSolid(level))} aria-hidden />
                    <span><b className="font-semibold">{r.title}.</b> <span className="text-muted">{r.detail}</span></span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {warnings.length > 0 && (
            <div className="flex gap-2.5 rounded-lg border border-watch/30 bg-watch-soft px-3.5 py-3 text-[13px] text-watch-text">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden />
              <div><div className="font-semibold">{t('wizard.check')}</div>{warnings.map((w) => <div key={w.message}>{w.message}</div>)}</div>
            </div>
          )}
        </div>
      </div>
    </m.section>
  );
}

const clampStep = (raw) => {
  const n = parseInt(raw, 10);
  return Number.isFinite(n) ? Math.min(Math.max(n - 1, 0), STEPS.length - 1) : 0;
};

export default function TryForm({ inApp = false }) {
  const { t, lang, market } = usePrefs();
  const { add, nextKey } = useTrial();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const urlStep = clampStep(params.get('buoc'));
  /**
   * Đổi bước: tiến (Tiếp tục) thì thêm vào lịch sử trình duyệt và đánh dấu wzBack; còn lại thay chỗ và bỏ dấu,
   * vì mục lịch sử phía trước lúc đó không còn chắc là bước liền trước.
   */
  const setStep = (i, { push = false } = {}) => {
    const nextParams = new URLSearchParams(params);
    if (i > 0) nextParams.set('buoc', String(i + 1)); else nextParams.delete('buoc');
    setParams(nextParams, { replace: !push, state: push ? { wzBack: true } : { ...location.state, wzBack: false } });
    window.scrollTo({ top: 0 });
  };
  const [saving, setSaving] = useState(false);
  const [values, setValues] = useState(() => ({ ...emptyValues(), memberId: '' }));
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [serverError, setServerError] = useState('');
  const [result, setResult] = useState(null);


  const set = (name) => (e) => {
    const v = e && e.target ? e.target.value : e;
    setValues((s) => ({ ...s, [name]: v }));
    if (errors[name]) setErrors((x) => ({ ...x, [name]: undefined }));
    setResult(null);   // đổi số liệu thì kết quả cũ không còn đúng
  };

  /** Lỗi của các ô trong bước đang mở (họ tên và mã hội viên không bắt buộc) */
  const stepErrors = (fields) => {
    const all = validate({ ...values, fullName: values.fullName || '-' }, t);
    return Object.fromEntries(Object.entries(all).filter(([k]) => fields.includes(k)));
  };

  // Mở thẳng ?buoc=3 (tải lại trang, dán link) khi các bước trước chưa nhập: hiện ngay bước đầu tiên còn thiếu,
  // rồi sửa URL cho khớp
  const firstInvalid = STEPS.slice(0, urlStep).findIndex((s) => Object.keys(stepErrors(s.fields)).length > 0);
  const step = firstInvalid >= 0 ? firstInvalid : urlStep;
  useEffect(() => {
    if (firstInvalid >= 0) setStep(firstInvalid);
  });

  const total = STEPS.length;
  const current = STEPS[step];
  const isLast = step === total - 1;

  const next = () => {
    const errs = stepErrors(current.fields);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setStep(Math.min(step + 1, total - 1), { push: true });
  };
  // Bấm vào bước đã qua ở danh sách bên trái để quay lại sửa
  const go = (i) => {
    if (i < step) setStep(i);
  };
  const prev = () => {
    if (step === 0) { if (!inApp) navigate('/'); return; }
    // Bước này được mở bằng nút Tiếp tục: lùi lịch sử để nút Quay lại của trình duyệt không bị lặp bước
    if (location.state?.wzBack) navigate(-1); else setStep(step - 1);
  };

  const assess = async () => {
    // Kiểm tra lại toàn bộ (người dùng có thể đã quay lại sửa); lỗi ở bước nào thì mở bước đó
    const errs = stepErrors(STEPS.flatMap((s) => s.fields));
    if (Object.keys(errs).length) {
      setErrors(errs);
      setStep(STEPS.findIndex((s) => s.fields.some((f) => errs[f])));
      return;
    }
    const features = Object.fromEntries(TRIAL_FEATURES.map((f) => [f, f === 'Group_visits' ? values[f] : parseNum(values[f])]));
    setBusy(true);
    setServerError('');
    try {
      const res = await api.post('/predict', { ...features, region: market, lang });
      setResult(res.data);
      if (!inApp) {
        add(market, [toTrialRow(nextKey(), {
          ...res.data, fullName: values.fullName.trim(), memberId: values.memberId.trim(), input: features,
        })]);
      }
    } catch (err) {
      setServerError(errorText(err, t));
    } finally {
      setBusy(false);
    }
  };

  const restart = () => {
    setValues({ ...emptyValues(), memberId: '' });
    setErrors({});
    setResult(null);
    setStep(0);
  };

  const numInput = (name, suffix) => (
    <Input id={`w-${name}`} className="w-full sm:w-[260px]" inputMode="decimal" value={values[name]} onChange={set(name)} suffix={suffix} />
  );
  const groupText = values.Group_visits === 1 ? t('field.groupYes') : values.Group_visits === 0 ? t('field.groupNo') : '—';
  const review = [
    [t('field.fullName'), values.fullName.trim() || t('start.noName')],
    [t('wizard.memberId'), values.memberId.trim() || '—'],
    [t('wizard.f.Age'), t('common.years', { n: values.Age })],
    [t('wizard.f.Contract_period'), t('common.months', { n: values.Contract_period })],
    [t('wizard.f.Month_to_end_contract'), t('common.months', { n: values.Month_to_end_contract })],
    [t('wizard.f.Lifetime'), t('common.months', { n: values.Lifetime })],
    [t('wizard.f.Group_visits'), groupText],
    [t('wizard.f.Avg_class_frequency_total'), `${values.Avg_class_frequency_total} ${t('field.unitPerWeek')}`],
    [t('wizard.f.Avg_class_frequency_current_month'), `${values.Avg_class_frequency_current_month} ${t('field.unitPerWeek')}`],
  ];

  const card = () => (
      <AnimatePresence mode="wait" initial={false}>
        <m.section key={current.key} aria-labelledby="wz-card-title"
          initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -16 }}
          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
          className="rounded-xl border border-border bg-surface shadow-card">
          <div className="flex items-start gap-3.5 border-b border-border px-6 py-5">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-text"><current.Icon size={19} aria-hidden /></span>
            <div>
              <h2 className="text-lg font-semibold tracking-tight" id="wz-card-title">{t(`wizard.${current.key}`)}</h2>
              <p className="text-sm text-muted">{t(`wizard.intro${step + 1}`)}</p>
            </div>
          </div>
          <div className="px-6 py-1">
            {current.key === 'basic' && (
              <>
                <Row label={t('field.fullName')} htmlFor="w-fullName" optional>
                  <Input id="w-fullName" className="w-full sm:w-[260px]" value={values.fullName} onChange={set('fullName')} autoComplete="off" />
                </Row>
                <Row label={t('wizard.memberId')} htmlFor="w-memberId" optional>
                  <Input id="w-memberId" className="w-full sm:w-[260px]" value={values.memberId} onChange={set('memberId')} autoComplete="off" />
                </Row>
                <Row label={t('wizard.f.Age')} htmlFor="w-Age" error={errors.Age}>{numInput('Age', t('field.unitYears'))}</Row>
              </>
            )}

            {current.key === 'contract' && (
              <>
                <Row label={t('wizard.f.Contract_period')} error={errors.Contract_period}>
                  <Segmented label={t('wizard.f.Contract_period')} value={Number(values.Contract_period) || ''} onChange={set('Contract_period')}
                    options={PLANS[market].map((p) => ({ value: p, label: t('common.months', { n: p }) }))} className="sm:self-end" />
                </Row>
                <Row label={t('wizard.f.Month_to_end_contract')} htmlFor="w-Month_to_end_contract" error={errors.Month_to_end_contract}>
                  {numInput('Month_to_end_contract', t('field.unitMonths'))}
                </Row>
                <Row label={t('wizard.f.Lifetime')} htmlFor="w-Lifetime" error={errors.Lifetime}>{numInput('Lifetime', t('field.unitMonths'))}</Row>
              </>
            )}

            {current.key === 'habits' && (
              <>
                <Row label={t('wizard.f.Group_visits')} hint={t('field.groupHint')} error={errors.Group_visits}>
                  <Segmented label={t('wizard.f.Group_visits')} value={values.Group_visits} onChange={set('Group_visits')}
                    options={[{ value: 1, label: t('field.groupYes') }, { value: 0, label: t('field.groupNo') }]} className="sm:self-end" />
                </Row>
                <Row label={t('wizard.f.Avg_class_frequency_total')} hint={t('field.freqHint')} htmlFor="w-Avg_class_frequency_total"
                  error={errors.Avg_class_frequency_total}>
                  {numInput('Avg_class_frequency_total', t('field.unitPerWeek'))}
                </Row>
                <Row label={t('wizard.f.Avg_class_frequency_current_month')} hint={t('field.freqHint')} htmlFor="w-Avg_class_frequency_current_month"
                  error={errors.Avg_class_frequency_current_month}>
                  {numInput('Avg_class_frequency_current_month', t('field.unitPerWeek'))}
                </Row>
              </>
            )}

            {current.key === 'review' && (
              <dl className="py-2">
                {review.map(([k, v]) => (
                  <div key={k} className="flex items-baseline justify-between gap-4 border-b border-border py-3 last:border-b-0">
                    <dt className="text-[13px] text-muted">{k}</dt>
                    <dd className="tabular whitespace-nowrap text-right text-sm font-semibold">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
        </m.section>
      </AnimatePresence>
  );

  const actions = (
    <>
      <Button size="lg" icon={ArrowLeft} onClick={prev} className="mr-auto" disabled={inApp && step === 0}>{t('wizard.prev')}</Button>
      {!isLast && <Button size="lg" variant="primary" iconRight={ArrowRight} onClick={next}>{t('wizard.next')}</Button>}
      {isLast && !result && <Button size="lg" variant="primary" icon={Gauge} loading={busy} onClick={assess}>{t('wizard.assess')}</Button>}
      {isLast && result && inApp && <Button size="lg" icon={UserPlus} onClick={() => setSaving(true)}>{t('wizard.saveMember')}</Button>}
      {isLast && result && <Button size="lg" variant={inApp ? 'secondary' : 'primary'} icon={RotateCcw} onClick={restart}>{t('wizard.again')}</Button>}
    </>
  );

  const body = (
    <>
      <aside className={inApp ? 'lg:sticky lg:top-20' : 'lg:sticky lg:top-28'}>
        {!inApp && <h1 className="mb-1 text-2xl font-bold tracking-tight">{t('wizard.title')}</h1>}
        <p className="tabular mb-6 text-sm text-muted">{t('wizard.step', { n: step + 1, total })}</p>
        <div className="max-lg:hidden"><Stepper step={step} onGo={go} /></div>
      </aside>
      <div className="flex min-w-0 flex-col gap-5">
        {card()}
        {isLast && serverError && <ErrorState message={serverError} />}
        {isLast && result && (
          <>
            <Result data={result} />
            {!inApp && (
              <p className="text-center text-sm text-muted">
                {t('wizard.added')}{' '}
                <Link to="/#ket-qua" className="font-medium text-primary-text underline-offset-2 hover:underline">{t('wizard.viewAll')}</Link>
              </p>
            )}
          </>
        )}
        {inApp && <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">{actions}</div>}
      </div>
    </>
  );

  if (inApp) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t('wizard.title')} description={t('wizard.appLead')} />
        <div className="grid items-start gap-8 lg:grid-cols-[220px_minmax(0,1fr)]">{body}</div>
        {saving && (
          <MemberForm open onClose={() => setSaving(false)}
            initial={Object.fromEntries(Object.entries(values).filter(([k]) => k !== 'memberId'))}
            onSaved={(c) => { if (c?._id) navigate(`/app/members/${c._id}`, { state: { from: location.pathname + location.search, fromKey: 'nav.predict' } }); }} />
        )}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-20 border-b border-border bg-background">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-6">
          <Link to="/" className="inline-flex items-center gap-1.5 rounded-md text-[13px] font-medium text-muted transition-colors hover:text-foreground"
            aria-label={t('wizard.back')} title={t('wizard.back')}>
            <ArrowLeft size={16} aria-hidden /><span>{t('wizard.back')}</span>
          </Link>
          <span className="h-5 w-px bg-border" aria-hidden />
          <Link to="/" className="rounded-md" aria-label="Power Gym.AI"><Logo /></Link>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden rounded-full border border-border bg-surface px-3 py-1 text-xs font-medium text-muted sm:inline">
              {t('wizard.marketNote', { m: t(`market.${market}`) })}
            </span>
            <ThemeToggle />
          </div>
        </div>
        <div className="h-0.5 bg-surface-3" role="progressbar" aria-label={t('wizard.progressAria')}
          aria-valuemin={1} aria-valuemax={total} aria-valuenow={step + 1}>
          <m.div className="h-full bg-primary" animate={{ width: `${((step + 1) / total) * 100}%` }} transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }} />
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-start gap-8 px-6 pb-32 pt-10 lg:grid-cols-[240px_minmax(0,1fr)]">
        {body}
      </main>

      <footer className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface">
        <div className="mx-auto flex max-w-6xl items-center justify-end gap-3 px-6 py-3.5 lg:pl-[calc(240px+3.5rem)]">
          {actions}
        </div>
      </footer>
    </div>
  );
}
