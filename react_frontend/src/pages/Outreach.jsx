import { useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Phone, PhoneMissed, TrendingUp } from 'lucide-react';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { useApi } from '../lib/useApi';
import { useUrlState } from '../lib/useUrlState';
import { levelOf, mainReasonText, OUTREACH, scoreOf } from '../lib/risk';
import { fmtDateTime, fmtNum, fmtRelative } from '../lib/format';
import {
  CallCard, Card, EmptyState, ErrorState, PageHeader, Pagination, ResultChips, SearchBox, Segmented, Select, Skeleton, Tag,
} from '../ui';
import RecalcMarketButton from './RecalcMarketButton';

const PAGE_SIZE = 25;
// Đọc từ window.location: URL đã đổi ngay khi ô tìm kiếm vừa ghi (lúc rời ô), còn location của router cập nhật trễ một nhịp
const currentUrl = () => window.location.pathname + window.location.search;
// level '' = tự chọn: Nguy cơ cao, hoặc Tất cả nếu chưa có ai Nguy cơ cao
const DEFAULTS = { level: '', status: 'all', q: '', page: 1 };
const normalize = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();
const telOf = (phone) => `tel:${String(phone).replace(/[^\d+]/g, '')}`;
const isToday = (d) => {
  if (!d) return false;
  const x = new Date(d);
  const n = new Date();
  return x.getFullYear() === n.getFullYear() && x.getMonth() === n.getMonth() && x.getDate() === n.getDate();
};
const statusOf = (x) => x.outreach?.status || 'none';
// In đậm vế đầu của lý do (tới dấu phẩy hoặc ngoặc đầu tiên), như cuốn sổ gọi: đọc lướt thấy ngay điều chính
const emphasize = (text) => {
  const m = /^(.{6,70}?)([,(].*)$/.exec(text || '');
  return m ? <><b>{m[1]}</b>{m[2]}</> : text;
};

/** Cột phải: tiến độ gọi hôm nay và những người vừa vào Nguy cơ cao */
function TodayPanel({ items, level, newly, linkState }) {
  const { t, lang } = usePrefs();
  const pool = level === 'all' ? items : items.filter((x) => levelOf(x.risk_level) === level);
  const today = pool.filter((x) => statusOf(x) !== 'none' && isToday(x.outreach?.updatedAt));
  const by = (s) => today.filter((x) => statusOf(x) === s).length;
  const pct = pool.length ? Math.round((today.length / pool.length) * 100) : 0;
  const levelName = level === 'all' ? t('common.all').toLowerCase() : t(`level.${level}`);
  return (
    <aside className="outreach-aside">
      <section className="card today-card">
        <h2 className="card-title">{t('outreachPage.todayTitle')}</h2>
        <div className="today-big">
          <span className="num today-count">{today.length}</span>
          <span className="today-of">{t('outreachPage.todayOf', { n: fmtNum(pool.length, lang, 0) })}</span>
        </div>
        <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}
          aria-label={t('outreachPage.todayTitle')}>
          <span style={{ width: `${pct}%` }} />
        </div>
        <dl className="today-stats">
          {['contacted', 'scheduled', 'no_response', 'renewed'].map((s) => (
            <div key={s}><dt>{t(`outreach.${s}`)}</dt><dd className="num">{by(s)}</dd></div>
          ))}
        </dl>
        <p className="field-hint">{t('outreachPage.todayHint', { level: levelName })}</p>
      </section>
      {newly.length > 0 && (
        <section className="card today-card">
          <h2 className="card-title today-moved"><TrendingUp size={16} aria-hidden />{t('outreachPage.movedTitle', { n: newly.length })}</h2>
          <p className="field-hint">{t('outreachPage.movedText')}</p>
          <ul className="moved-list">
            {newly.slice(0, 8).map((x) => (
              <li key={x._id}>
                <Link to={`/app/members/${x._id}`} state={linkState()}>{x.fullName}</Link>
                <span className="num lv-high">{scoreOf(x.probability_percent)}%</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </aside>
  );
}

export default function Outreach() {
  const { t, lang, market } = usePrefs();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const [get, set] = useUrlState(DEFAULTS);
  const care = useApi('/customers/care', { region: market, levels: 'Cao,Trung bình', limit: 500 }, market);
  const status = get('status');
  const query = get('q');
  const page = Math.max(1, parseInt(get('page'), 10) || 1);
  // Thẻ đang lưu (nhiều thẻ có thể lưu cùng lúc)
  const [saving, setSaving] = useState(() => new Set());
  // Thẻ vừa ghi kết quả vẫn ở lại trên màn dù không còn khớp bộ lọc trạng thái, tới khi đổi bộ lọc hoặc đổi trang
  const [kept, setKept] = useState(() => new Set());
  // Toast Hoàn tác đang mở của từng hội viên: ghi kết quả mới thì đóng toast cũ để không hoàn tác nhầm
  const toasts = useRef(new Map());

  const items = useMemo(() => care.data?.items || [], [care.data]);
  const counts = useMemo(() => ({
    all: items.length,
    high: items.filter((x) => x.risk_level === 'Cao').length,
    watch: items.filter((x) => x.risk_level === 'Trung bình').length,
  }), [items]);
  // Mặc định chỉ hiện Nguy cơ cao để có danh sách ngắn, làm được trong ngày.
  // Nếu chưa có ai Nguy cơ cao thì hiện tất cả để không mở ra một trang trống.
  // Người dùng tự bấm chọn thì luôn giữ đúng lựa chọn đó (ghi rõ trên URL).
  const level = get('level') || (care.data && counts.high === 0 ? 'all' : 'high');

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    return items.filter((x) => (level === 'all' || levelOf(x.risk_level) === level)
      && (status === 'all' || statusOf(x) === status || kept.has(x._id))
      && (!q || normalize(x.fullName).includes(q) || String(x.actualPhoneNumber || '').replace(/\s/g, '').includes(q.replace(/\s/g, ''))));
  }, [items, level, status, query, kept]);
  const newly = useMemo(() => items.filter((x) => x.newlyHigh), [items]);
  // Lần đánh giá gần nhất trong danh sách, để người gọi biết số liệu mới tới đâu
  const assessedAt = useMemo(() => items.reduce((m, x) => (x.last_predicted_at && (!m || x.last_predicted_at > m) ? x.last_predicted_at : m), null), [items]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const first = (current - 1) * PAGE_SIZE;
  const rows = filtered.slice(first, first + PAGE_SIZE);
  const setPage = (p) => { setKept(new Set()); set({ page: p }); };
  const filterBy = (key) => (v) => { setKept(new Set()); set({ [key]: v, page: 1 }); };
  const linkState = () => ({ from: currentUrl(), fromKey: 'nav.outreach' });
  const open = (x) => navigate(`/app/members/${x._id}`, { state: linkState() });

  const patch = (id, next) => care.setData((d) => ({
    ...d,
    items: d.items.map((x) => (x._id === id ? { ...x, outreach: { ...x.outreach, status: next, updatedAt: new Date().toISOString() } } : x)),
  }));

  // Ghi kết quả một chạm; toast có nút Hoàn tác để sửa ngay khi bấm nhầm
  const record = async (item, next, undoing = false) => {
    const prev = statusOf(item);
    const mark = (on) => setSaving((cur) => { const n = new Set(cur); if (on) n.add(item._id); else n.delete(item._id); return n; });
    const old = toasts.current.get(item._id);
    if (old) { toast.dismiss(old); toasts.current.delete(item._id); }
    mark(true);
    try {
      await api.patch(`/customers/${item._id}/outreach`, { status: next });
      patch(item._id, next);
      setKept((cur) => new Set(cur).add(item._id));
      if (undoing) return;
      const text = next === 'none'
        ? t('outreachPage.resultCleared', { name: item.fullName })
        : t('outreachPage.resultSaved', { s: t(`outreach.${next}`), name: item.fullName });
      const id = toast.success((tt) => (
        <span className="toast-row">
          <span>{text}</span>
          <button type="button" className="toast-action" onClick={() => {
            toast.dismiss(tt.id);
            toasts.current.delete(item._id);
            record({ ...item, outreach: { ...item.outreach, status: next } }, prev, true);
          }}>{t('common.undo')}</button>
        </span>
      ), { duration: 6000 });
      toasts.current.set(item._id, id);
    } catch (err) {
      if (!err.sessionExpired) toast.error(errorText(err, t));
    } finally {
      mark(false);
    }
  };

  const contract = (x) => {
    const left = Number(x.Month_to_end_contract);
    return left < 1 ? t('outreachPage.contractEnds') : t('outreachPage.contractLeft', { n: fmtNum(left, lang, 0) });
  };
  const lastCall = (x) => (statusOf(x) === 'none'
    ? t('outreachPage.neverCalled')
    : t('outreachPage.lastCall', { s: t(`outreach.${statusOf(x)}`), t: fmtRelative(x.outreach?.updatedAt, lang) }));

  return (
    <div className="stack">
      <PageHeader title={t('nav.outreach')}
        description={assessedAt ? `${t('outreachPage.lead')} ${t('outreachPage.assessedAt', { t: fmtDateTime(assessedAt, lang) })}` : t('outreachPage.lead')}
        actions={isAdmin && <RecalcMarketButton onDone={care.reload} />} />

      <div className="outreach-layout">
        <div className="outreach-main">
          <div className="outreach-filters">
            <Segmented label={t('level.title')} value={level} onChange={filterBy('level')} options={[
              { value: 'high', label: t('level.high'), count: counts.high },
              { value: 'watch', label: t('level.watch'), count: counts.watch },
              { value: 'all', label: t('common.all'), count: counts.all },
            ]} />
            <Select className="select-sm" value={status} onChange={(e) => filterBy('status')(e.target.value)} aria-label={t('outreach.label')}>
              <option value="all">{t('outreach.allStatuses')}</option>
              {OUTREACH.map((s) => <option key={s} value={s}>{t(`outreach.${s}`)}</option>)}
            </Select>
            <SearchBox placeholder={t('outreachPage.search')} value={query} onChange={filterBy('q')} />
          </div>

          {care.error && !care.data && <Card><ErrorState message={care.error} onRetry={care.reload} /></Card>}
          {!care.data && !care.error && (
            <div className="call-list">{[0, 1, 2, 3].map((i) => <Skeleton key={i} height={112} />)}</div>
          )}
          {care.data && filtered.length === 0 && (
            <Card><EmptyState title={t('outreachPage.emptyTitle')} text={t('outreachPage.emptyText')} /></Card>
          )}

          {rows.length > 0 && (
            <div className="call-list">
              {rows.map((x) => {
                const lv = levelOf(x.risk_level);
                const st = statusOf(x);
                const reason = mainReasonText({ factor: x.topFactor, legacy: x.mainReason }, market, t, lang);
                return (
                  <CallCard key={x._id} score={scoreOf(x.probability_percent)} level={lv}
                    name={(
                      <a href={`/app/members/${x._id}`} className="call-card-name" onClick={(e) => {
                        if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
                        e.preventDefault();
                        open(x);
                      }}>{x.fullName}</a>
                    )}
                    phone={x.actualPhoneNumber || <span className="subtle">{t('common.noPhone')}</span>}
                    why={emphasize(reason)}
                    meta={`${t('outreachPage.plan', { n: x.Contract_period })} · ${contract(x)} · ${lastCall(x)}`}
                    action={x.actualPhoneNumber ? (
                      <a className={`btn ${st === 'no_response' ? 'btn-secondary' : 'btn-primary'}`} href={telOf(x.actualPhoneNumber)}>
                        <Phone size={15} aria-hidden />{st === 'no_response' ? t('outreachPage.callAgain') : t('outreachPage.call')}
                      </a>
                    ) : (
                      <button type="button" className="btn btn-secondary"
                        onClick={() => navigate(`/app/members/${x._id}`, { state: { ...linkState(), edit: true } })}>
                        <PhoneMissed size={15} aria-hidden />{t('outreachPage.addPhone')}
                      </button>
                    )}>
                    {x.newlyHigh && <div><Tag tone="high"><TrendingUp size={12} aria-hidden />{t('outreachPage.newBadge')}</Tag></div>}
                    <ResultChips value={st} disabled={saving.has(x._id)} onChange={(v) => record(x, v)}
                      label={t('outreachPage.logFor', { name: x.fullName })} />
                  </CallCard>
                );
              })}
            </div>
          )}

          {filtered.length > 0 && (
            <div className="outreach-foot">
              <span className="num">{t('outreachPage.shown', { a: first + 1, b: first + rows.length, n: filtered.length })}</span>
              <Pagination page={current} pageCount={pageCount} onChange={setPage} />
            </div>
          )}
        </div>

        {care.data && <TodayPanel items={items} level={level} newly={newly} linkState={linkState} />}
      </div>
    </div>
  );
}
