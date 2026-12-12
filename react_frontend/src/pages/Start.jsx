import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { m } from 'motion/react';
import {
  Activity, ArrowRight, Check, Download, FileSpreadsheet, FileText, Lightbulb, PenLine, TrendingDown, X,
} from 'lucide-react';
import { api, errorText } from '../lib/api';
import { usePrefs } from '../lib/prefs';
import { fmtInt, fmtPct } from '../lib/format';
import { downloadTrialTemplate, exportTrialXlsx, predictedChurn, toTrialRow, useTrial } from '../lib/trial';
import { cn } from '../lib/utils';
import {
  Button, Card, ConfirmDialog, Dialog, KpiRow, KpiTile, PageHeader, RiskBadge, RiskScore, Segmented,
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '../ui';
import PublicHeader from '../layout/PublicHeader';

const EASE = [0.23, 1, 0.32, 1];
/** Hiện dần từ dưới lên, lần lượt theo thứ tự i */
const rise = (i = 0) => ({ initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.5, delay: 0.06 * i, ease: EASE } });
const LEVEL_TOP = { high: 'before:bg-high', watch: 'before:bg-watch', healthy: 'before:bg-healthy' };
const H2 = 'text-2xl font-bold tracking-tight';

/**
 * MÀN BẮT ĐẦU — TRANG CHỦ CÔNG KHAI (/), KHÔNG CẦN ĐĂNG NHẬP.
 * Dự báo một hội viên (trang /du-bao) hoặc dự báo từ file CSV, rồi xuất kết quả ra file Excel.
 * File CSV: 7 cột của mô hình + Member_ID, Full_name, Churn. Có cột Churn thì so sánh với kết quả thực tế.
 * Chọn file xong có bước Kiểm tra file: báo số dòng hợp lệ / lỗi và lý do, chỉ dòng hợp lệ được đưa vào bảng.
 * Chỉ gọi /api/predict (không lưu gì vào cơ sở dữ liệu). Kết quả dùng chung qua lib/trial.jsx, tách theo thị trường.
 * Thị trường chọn ngay trong khung nhập dữ liệu (không đặt trên thanh trên cùng). File CSV có tiêu đề tiếng Việt
 * được tự nhận là thị trường Việt Nam.
 * Bên phải phần đầu trang là một thẻ kết quả mẫu (dữ liệu viết sẵn, không gọi API) để người xem hiểu ngay trang làm gì.
 */

/** File Việt Nam: tiêu đề tiếng Việt (xem lib/trial.jsx). Tên cột gốc dùng được cho cả hai thị trường. */
const VN_HEADER_HINT = /Thời hạn gói tập|Tuổi của hội viên|Số tháng còn lại của gói tập/i;
const STEPS_HOW = [1, 2, 3];
const SEVEN = ['Contract_period', 'Group_visits', 'Age', 'Month_to_end_contract', 'Lifetime',
  'Avg_class_frequency_total', 'Avg_class_frequency_current_month'];

const MAX_BYTES = 2 * 1024 * 1024; // khớp giới hạn ở node_backend/routes/predict.js

/* ------------------------------ Thẻ kết quả mẫu (phần đầu trang) ------------------------------ */
const PV_LIST = [
  { name: 'Trần Thị Bích', score: 64, level: 'watch' },
  { name: 'Lê Minh Châu', score: 18, level: 'healthy' },
];

function HeroPreview() {
  const { t } = usePrefs();
  const label = 'text-[11px] font-semibold uppercase tracking-wider text-subtle';
  return (
    <m.div {...rise(3)} role="img" aria-label={t('start.pvAria')}
      className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
      <div className="flex items-center justify-between border-b border-border bg-surface-2 px-5 py-3">
        <span className={label}>{t('start.pvTitle')}</span>
        <span className="rounded-full border border-border bg-surface px-2.5 py-0.5 text-[11px] font-medium text-muted">{t('common.sample')}</span>
      </div>
      <div className="px-5 py-5" aria-hidden>
        <div className="font-semibold">Nguyễn Văn An</div>
        <div className="text-xs text-muted">{t('start.pvMeta')}</div>
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <div className="text-xs text-muted">{t('start.pvScore')}</div>
            <div className="tabular text-6xl font-extrabold leading-none tracking-tighter text-high-text">81<span className="text-3xl">%</span></div>
          </div>
          <RiskBadge level="high" />
        </div>
        <div className="relative mt-4 h-2 rounded-full bg-surface-3">
          <m.div className="h-full rounded-full bg-high" initial={{ width: 0 }} animate={{ width: '81%' }} transition={{ duration: 1.1, delay: 0.5, ease: EASE }} />
          {[50, 70].map((v) => <span key={v} className="absolute -bottom-0.5 -top-0.5 w-0.5 bg-surface" style={{ left: `${v}%` }} />)}
        </div>
        <ul className="mt-4 flex flex-col gap-2 text-[13px]">
          {[[TrendingDown, 'pvR1'], [Activity, 'pvR2'], [Activity, 'pvR3']].map(([Icon, k]) => (
            <li key={k} className="flex items-center gap-2.5"><Icon size={15} className="shrink-0 text-high" />{t(`start.${k}`)}</li>
          ))}
        </ul>
        <p className="mt-4 flex items-center gap-2.5 rounded-lg bg-high-soft px-3.5 py-2.5 text-[13px] font-medium text-high-text">
          <Lightbulb size={15} className="shrink-0" />{t('start.pvAdvice')}
        </p>
      </div>
      <div className="border-t border-border px-5 py-4" aria-hidden>
        <div className={cn(label, 'mb-2')}>{t('start.pvList')}</div>
        {PV_LIST.map((x) => (
          <div key={x.name} className="flex items-center gap-3 py-1.5 text-[13px]">
            <span className="flex-1 font-semibold">{x.name}</span>
            <RiskBadge level={x.level} size="sm" />
            <RiskScore score={x.score} level={x.level} />
          </div>
        ))}
      </div>
    </m.div>
  );
}

/* ------------------------------ Bảng kết quả ------------------------------ */
function Results({ rows, onExport, onClear }) {
  const { t, lang } = usePrefs();
  const count = { high: 0, watch: 0, healthy: 0, failed: 0, compared: 0, matched: 0 };
  rows.forEach((r) => {
    if (!r.ok) { count.failed += 1; return; }
    if (count[r.level] !== undefined) count[r.level] += 1;
    if (r.actual !== null) {
      count.compared += 1;
      if (predictedChurn(r) === r.actual) count.matched += 1;
    }
  });
  const hasActual = rows.some((r) => r.actual !== null);
  const tiles = 4 + (count.failed ? 1 : 0) + (count.compared ? 1 : 0);

  return (
    <section className="flex scroll-mt-24 flex-col gap-5" id="ket-qua" aria-labelledby="start-results-title">
      <PageHeader title={<span id="start-results-title">{t('start.resultsTitle', { n: fmtInt(rows.length, lang) })}</span>} description={t('start.resultsNote')}
        actions={(
          <>
            <Button variant="ghost" onClick={onClear}>{t('start.clear')}</Button>
            <Button variant="primary" icon={Download} onClick={onExport}>{t('start.exportXlsx')}</Button>
          </>
        )} />

      {/* Ô "Lỗi" chỉ hiện khi có dòng lỗi; ô "Khớp thực tế" chỉ hiện khi file có cột Churn */}
      <KpiRow cols={tiles}>
        <KpiTile label={t('start.total')} value={fmtInt(rows.length, lang)} />
        <KpiTile tone="high" label={t('level.high')} value={fmtInt(count.high, lang)} />
        <KpiTile tone="watch" label={t('level.watch')} value={fmtInt(count.watch, lang)} />
        <KpiTile tone="healthy" label={t('level.healthy')} value={fmtInt(count.healthy, lang)} />
        {count.failed > 0 && <KpiTile label={t('importPage.failed')} value={<span className="text-high-text">{fmtInt(count.failed, lang)}</span>} />}
        {count.compared > 0 && (
          <KpiTile label={t('start.matchRate')} value={fmtPct(count.matched, count.compared, lang)}
            sub={t('start.matchSub', { m: fmtInt(count.matched, lang), n: fmtInt(count.compared, lang) })} />
        )}
      </KpiRow>

      <Card padded={false}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-20 text-right">{t('start.colNo')}</TableHead>
              <TableHead>{t('membersPage.colMember')}</TableHead>
              <TableHead>{t('membersPage.colRisk')}</TableHead>
              {hasActual && <TableHead>{t('start.colActual')}</TableHead>}
              <TableHead>{t('start.colWhy')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => {
              const match = r.actual !== null && r.ok ? predictedChurn(r) === r.actual : null;
              return (
                <TableRow key={r.key}>
                  {/* Dòng nhập tay không có số dòng trong file: ghi "Nhập tay" để không nhầm với dòng CSV */}
                  <TableCell className={cn('whitespace-nowrap text-right text-subtle', r.line && 'tabular')}>{r.line ?? t('start.manualRow')}</TableCell>
                  <TableCell>
                    <div className="whitespace-nowrap font-semibold">{r.fullName || t('start.noName')}</div>
                    <div className="tabular mt-0.5 text-xs text-subtle">{r.memberId || '—'}</div>
                  </TableCell>
                  {r.ok ? (
                    <>
                      <TableCell><div className="flex items-center gap-2.5 whitespace-nowrap"><RiskBadge level={r.level} size="sm" /><RiskScore score={r.score} level={r.level} /></div></TableCell>
                      {hasActual && (
                        <TableCell>
                          {r.actual === null ? <span className="text-subtle">—</span> : (
                            <span className="inline-flex items-center gap-2.5 whitespace-nowrap">
                              {t(r.actual ? 'start.actualLeft' : 'start.actualStayed')}
                              {match
                                ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-healthy-text"><Check size={14} aria-hidden />{t('start.match')}</span>
                                : <span className="inline-flex items-center gap-1 text-xs font-semibold text-high-text"><X size={14} aria-hidden />{t('start.miss')}</span>}
                            </span>
                          )}
                        </TableCell>
                      )}
                      <TableCell className="min-w-64 text-muted">{r.reasons.length ? r.reasons.join(' · ') : '—'}</TableCell>
                    </>
                  ) : (
                    <TableCell colSpan={hasActual ? 3 : 2} className="text-high-text">{r.error || t('common.loadError')}</TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </section>
  );
}

/* ------------------------------ Kiểm tra file trước khi dự báo ------------------------------ */
const CHECK_SHOW_ERRORS = 20;

function CsvCheckDialog({ check, onRun, onOther, onClose }) {
  const { t, lang } = usePrefs();
  if (!check) return null;
  const bad = check.results.filter((r) => r.ok === false);
  const n = check.results.length;
  const ok = n - bad.length;
  const num = (x) => fmtInt(x, lang);
  return (
    <Dialog open onClose={onClose} width={620} title={t('csvCheck.title')} description={t('csvCheck.file', { name: check.name })}
      footer={(
        <>
          <Button onClick={onOther}>{t('csvCheck.other')}</Button>
          {ok > 0 && <Button variant="primary" onClick={onRun} data-initial-focus>{t('csvCheck.run', { n: num(ok) })}</Button>}
        </>
      )}>
      <p className="text-sm">
        {bad.length ? t('csvCheck.summary', { n: num(n), ok: num(ok), bad: num(bad.length) }) : t('csvCheck.allOk', { n: num(n) })}
      </p>
      {bad.length > 0 && (
        <>
          <p className="mt-1 text-[13px] text-muted">{ok > 0 ? t('csvCheck.badNote') : t('csvCheck.noneOk')}</p>
          <h3 className="mt-4 text-[13px] font-semibold">{t('csvCheck.errorsTitle')}</h3>
          <div className="mt-2 max-h-72 overflow-y-auto rounded-lg border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16 text-right">{t('csvCheck.colLine')}</TableHead>
                  <TableHead>{t('csvCheck.colName')}</TableHead>
                  <TableHead>{t('csvCheck.colReason')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bad.slice(0, CHECK_SHOW_ERRORS).map((r) => (
                  <TableRow key={r.line}>
                    <TableCell className="tabular text-right text-subtle">{r.line}</TableCell>
                    <TableCell className="whitespace-nowrap">{r.fullName || t('start.noName')}</TableCell>
                    <TableCell className="text-high-text">{(r.errors || []).join(' ') || t('common.loadError')}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {bad.length > CHECK_SHOW_ERRORS && <p className="mt-2 text-xs text-muted">{t('csvCheck.more', { n: num(bad.length - CHECK_SHOW_ERRORS) })}</p>}
        </>
      )}
    </Dialog>
  );
}

/* ------------------------------ Trang ------------------------------ */
export default function Start() {
  // Ngôn ngữ và thị trường độc lập (lib/prefs.jsx)
  const { t, market, setMarket, lang } = usePrefs();
  const { byMarket, add, clear, nextKey } = useTrial();
  const navigate = useNavigate();
  const location = useLocation();

  const [csvBusy, setCsvBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [check, setCheck] = useState(null);   // { name, region, results } chờ người dùng xem rồi bấm Dự báo
  const fileRef = useRef(null);
  const rows = byMarket[market];

  const showResults = () => requestAnimationFrame(() => document.getElementById('ket-qua')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));

  // Từ trang Dự báo một hội viên bấm "Xem bảng kết quả" (/#ket-qua): cuộn xuống bảng
  useEffect(() => {
    if (location.hash === '#ket-qua') showResults();
  }, [location.hash]);

  const onFile = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = ''; // chọn lại cùng file vẫn chạy
    if (!f) return;
    if (!/\.csv$/i.test(f.name)) { toast.error(t('importPage.notCsv')); return; }
    if (f.size > MAX_BYTES) { toast.error(t('start.tooBig')); return; }
    // Tiêu đề tiếng Việt -> chắc chắn là file Việt Nam: tự chuyển thị trường để không chấm nhầm mô hình
    let region = market;
    try {
      if (market !== 'vn' && VN_HEADER_HINT.test(await f.slice(0, 2000).text())) {
        region = 'vn';
        setMarket('vn');
        toast(t('start.vnDetected'), { id: 'vn-detected' });
      }
    } catch { /* không đọc được phần đầu file: giữ thị trường đang chọn */ }
    const form = new FormData();
    form.append('file', f);
    form.append('region', region);
    form.append('lang', lang);
    setCsvBusy(true);
    try {
      const res = await api.post('/predict/csv', form);
      setCheck({ name: f.name, region, results: res.data.results || [] });
    } catch (err) {
      toast.error(errorText(err, t));
    } finally {
      setCsvBusy(false);
    }
  };

  // Chỉ đưa dòng hợp lệ vào bảng kết quả
  const runCheck = () => {
    const list = check.results.filter((r) => r.ok !== false).map((r) => toTrialRow(nextKey(), r));
    add(check.region, list);
    setCheck(null);
    toast.success(t('start.doneCsv', { n: list.length }));
    showResults();
  };
  const chooseOther = () => { setCheck(null); fileRef.current?.click(); };

  const action = 'group flex min-w-0 items-center gap-3.5 rounded-xl border px-4 py-4 text-left transition-[background-color,border-color,transform] active:scale-[0.99] disabled:cursor-wait disabled:opacity-70';

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader links={[{ to: '/du-bao', label: t('start.manual') }, { to: '/gioi-thieu', label: t('start.navAbout') }]} />

      <main className="mx-auto flex max-w-6xl flex-col gap-16 px-6 pb-24 pt-12">
        <section className="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_400px]" aria-labelledby="start-title">
          <div>
            <m.span {...rise(0)} className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary-soft px-3 py-1 text-xs font-semibold text-primary-text">
              <Activity size={14} aria-hidden />{t('start.eyebrow')}
            </m.span>
            <m.h1 {...rise(1)} id="start-title" className="mt-5 text-5xl font-extrabold leading-[1.08] tracking-tight text-balance lg:text-[56px]">
              {t('start.titleA')}
              <span className="relative whitespace-nowrap text-high-text">
                {t('start.titleB')}
                <svg className="absolute -bottom-1.5 left-0 h-2.5 w-full text-high/30" viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden>
                  <path d="M2 7 Q 50 1 100 5 T 198 4" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </span>
            </m.h1>
            <m.p {...rise(2)} className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
              {t('start.lead')} <b className="font-semibold text-foreground">{t('start.free')}</b>
            </m.p>

            {/* Khung nhập dữ liệu: chọn thị trường rồi chọn cách nhập */}
            <m.div {...rise(3)} className="mt-8 overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
              <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3.5">
                <Segmented size="sm" label={t('market.label')} value={market} onChange={setMarket}
                  options={[{ value: 'vn', label: t('market.vn') }, { value: 'global', label: t('market.global') }]} />
              </div>
              <div className="grid gap-3 p-4 sm:grid-cols-2">
                <button type="button" className={cn(action, 'border-primary bg-primary text-primary-foreground hover:bg-primary-hover')} onClick={() => navigate('/du-bao')}>
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-foreground text-primary"><PenLine size={18} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{t('start.manual')}</span>
                    <span className="block text-xs opacity-80">{t('start.manualDesc')}</span>
                  </span>
                  <ArrowRight size={16} className="shrink-0 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </button>
                <button type="button" className={cn(action, 'border-border bg-surface hover:border-primary/50 hover:bg-surface-2')} disabled={csvBusy} aria-busy={csvBusy} onClick={() => fileRef.current?.click()}>
                  <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary-soft text-primary-text"><FileSpreadsheet size={18} aria-hidden /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold">{csvBusy ? t('start.csvBusy') : t('start.csv')}</span>
                    <span className="block text-xs text-muted">{t('start.csvDesc')}</span>
                  </span>
                  <ArrowRight size={16} className="shrink-0 text-muted transition-transform group-hover:translate-x-0.5" aria-hidden />
                </button>
                <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={onFile} />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface-2 px-5 py-3">
                <button type="button" className="inline-flex items-center gap-1.5 rounded text-[13px] font-semibold text-primary-text hover:underline" onClick={() => downloadTrialTemplate(market)}>
                  <FileText size={14} aria-hidden />{t('start.template', { m: t(`market.${market}`) })}
                </button>
                <span className="text-xs text-subtle">{t('start.note')}</span>
              </div>
            </m.div>
          </div>
          <HeroPreview />
        </section>

        {rows.length === 0 && (
          <section aria-labelledby="start-levels-title">
            <h2 className={H2} id="start-levels-title">{t('start.levelsTitle')}</h2>
            <div className="mt-6 grid gap-4 md:grid-cols-3">
              {[['high', 'lvHigh'], ['watch', 'lvWatch'], ['healthy', 'lvHealthy']].map(([lv, key], i) => (
                <m.div key={lv} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }}
                  transition={{ duration: 0.45, delay: i * 0.07, ease: EASE }}
                  className={cn('relative overflow-hidden rounded-xl border border-border bg-surface p-5 shadow-card before:absolute before:inset-x-0 before:top-0 before:h-1', LEVEL_TOP[lv])}>
                  <RiskBadge level={lv} />
                  <p className="mt-3 text-sm leading-relaxed text-muted">{t(`start.${key}`)}</p>
                </m.div>
              ))}
            </div>
          </section>
        )}

        {rows.length === 0 && (
          <section aria-labelledby="start-how-title">
            <h2 className={H2} id="start-how-title">{t('start.howTitle')}</h2>
            <div className="mt-6 grid items-start gap-5 lg:grid-cols-2">
              <ol className="relative flex flex-col gap-3">
                {STEPS_HOW.map((n) => (
                  <li key={n} className="flex gap-4 rounded-xl border border-border bg-surface p-5 shadow-card">
                    <span className="tabular grid size-8 shrink-0 place-items-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{n}</span>
                    <div>
                      <h3 className="font-semibold">{t(`start.how${n}Title`)}</h3>
                      <p className="mt-0.5 text-sm text-muted">{t(`start.how${n}Text`)}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
                <h3 className="font-semibold">{t('start.sevenTitle')}</h3>
                <ol className="mt-3 flex flex-col divide-y divide-border">
                  {SEVEN.map((f, i) => (
                    <li key={f} className="flex items-center gap-3 py-2.5 text-sm">
                      <span className="tabular grid size-6 shrink-0 place-items-center rounded-md bg-primary-soft text-xs font-bold text-primary-text">{i + 1}</span>
                      {t(`wizard.f.${f}`)}
                    </li>
                  ))}
                </ol>
                <p className="mt-3 text-xs text-muted">{t('start.sevenNote')}</p>
              </div>
            </div>
          </section>
        )}

        {rows.length > 0 && <Results rows={rows} onExport={() => exportTrialXlsx(rows, market, t)} onClear={() => setConfirmClear(true)} />}
      </main>

      <ConfirmDialog open={confirmClear} onClose={() => setConfirmClear(false)} danger
        title={t('start.clearTitle')} description={t('start.clearText')} confirmLabel={t('start.clear')}
        onConfirm={() => { clear(market); setConfirmClear(false); }} />
      <CsvCheckDialog check={check} onRun={runCheck} onOther={chooseOther} onClose={() => setCheck(null)} />
    </div>
  );
}
