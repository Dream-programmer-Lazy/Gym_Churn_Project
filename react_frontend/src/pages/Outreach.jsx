import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Phone, TrendingUp } from 'lucide-react';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { useApi } from '../lib/useApi';
import { onRowLinkClick } from '../lib/rowLink';
import { useUrlState } from '../lib/useUrlState';
import { levelOf, mainReasonText, OUTREACH, scoreOf } from '../lib/risk';
import { fmtNum } from '../lib/format';
import {
  CallCard, Card, EmptyState, ErrorState, OutreachSelect, PageHeader, Pagination, RiskBadge, RiskScore, SearchBox, Segmented, Select,
  TableSkeleton, Tag,
} from '../ui';
import RecalcMarketButton from './RecalcMarketButton';

const PAGE_SIZE = 25;
// Đọc từ window.location: URL đã đổi ngay khi ô tìm kiếm vừa ghi (lúc rời ô), còn location của router cập nhật trễ một nhịp
const currentUrl = () => window.location.pathname + window.location.search;
// level '' = tự chọn: Nguy cơ cao, hoặc Tất cả nếu chưa có ai Nguy cơ cao
const DEFAULTS = { level: '', status: 'all', q: '', page: 1 };
const normalize = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/gi, 'd').toLowerCase();

export default function Outreach() {
  const { t, lang, market } = usePrefs();
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const [get, set] = useUrlState(DEFAULTS);
  const care = useApi('/customers/care', { region: market, levels: 'Cao,Trung bình', limit: 500 }, market);
  const status = get('status');
  const query = get('q');
  const page = Math.max(1, parseInt(get('page'), 10) || 1);
  const [saving, setSaving] = useState(null);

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
      && (status === 'all' || (x.outreach?.status || 'none') === status)
      && (!q || normalize(x.fullName).includes(q) || String(x.actualPhoneNumber || '').replace(/\s/g, '').includes(q.replace(/\s/g, ''))));
  }, [items, level, status, query]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pageCount);
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE);
  const setPage = (p) => set({ page: p });
  const filterBy = (key) => (v) => set({ [key]: v, page: 1 });
  const open = (x) => navigate(`/app/members/${x._id}`, { state: { from: currentUrl(), fromKey: 'nav.outreach' } });

  const changeStatus = async (item, next) => {
    setSaving(item._id);
    try {
      await api.patch(`/customers/${item._id}/outreach`, { status: next });
      care.setData((d) => ({ ...d, items: d.items.map((x) => (x._id === item._id ? { ...x, outreach: { ...x.outreach, status: next } } : x)) }));
      toast.success(t('outreachPage.statusSaved', { name: item.fullName }));
    } catch (err) {
      if (!err.sessionExpired) toast.error(errorText(err, t));
    } finally {
      setSaving(null);
    }
  };

  const contract = (x) => {
    const left = Number(x.Month_to_end_contract);
    return left < 1 ? t('outreachPage.contractEnds') : t('outreachPage.contractLeft', { n: fmtNum(left, lang, 0) });
  };

  return (
    <div className="stack">
      <PageHeader title={t('nav.outreach')} description={t('outreachPage.lead')}
        actions={isAdmin && <RecalcMarketButton onDone={care.reload} />} />

      {care.data?.newlyHighCount > 0 && (
        <div className="notice notice-high"><TrendingUp size={15} aria-hidden />{t('outreachPage.newlyHigh', { n: care.data.newlyHighCount })}</div>
      )}

      <Card padded={false}>
        <div className="table-toolbar">
          <Segmented size="sm" label={t('level.title')} value={level} onChange={filterBy('level')} options={[
            { value: 'all', label: t('common.all'), count: counts.all },
            { value: 'high', label: t('level.high'), count: counts.high },
            { value: 'watch', label: t('level.watch'), count: counts.watch },
          ]} />
          <Select className="select-sm" value={status} onChange={(e) => filterBy('status')(e.target.value)} aria-label={t('outreach.label')}>
            <option value="all">{t('outreach.allStatuses')}</option>
            {OUTREACH.map((s) => <option key={s} value={s}>{t(`outreach.${s}`)}</option>)}
          </Select>
          <span className="spacer" />
          <SearchBox placeholder={t('common.search')} value={query} onChange={filterBy('q')} />
        </div>

        {care.error && !care.data && <div className="card-body"><ErrorState message={care.error} onRetry={care.reload} /></div>}
        {!care.data && !care.error && <TableSkeleton cols={5} />}
        {care.data && filtered.length === 0 && <EmptyState title={t('outreachPage.emptyTitle')} text={t('outreachPage.emptyText')} />}

        {/* Điện thoại: thẻ gọi thay cho bảng, để thấy đủ lý do, hợp đồng và đổi trạng thái mà không cuộn ngang */}
        {rows.length > 0 && (
          <div className="call-list only-phone">
            {rows.map((x) => {
              const lv = levelOf(x.risk_level);
              const reason = mainReasonText({ factor: x.topFactor, legacy: x.mainReason }, market, t, lang);
              return (
                <CallCard key={x._id} score={scoreOf(x.probability_percent)} level={lv}
                  name={<a href={`/app/members/${x._id}`} className="call-card-name" onClick={(e) => { if (e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); open(x); }}>{x.fullName}</a>}
                  phone={x.actualPhoneNumber || t('common.noPhone')}
                  why={reason}
                  meta={`${contract(x)} · ${t('outreachPage.plan', { n: x.Contract_period })}`}
                  action={(
                    <>
                      {x.actualPhoneNumber && (
                        <a className="btn btn-secondary" href={`tel:${String(x.actualPhoneNumber).replace(/\s/g, '')}`}>
                          <Phone size={15} aria-hidden />{t('outreachPage.call')}
                        </a>
                      )}
                      <OutreachSelect value={x.outreach?.status} disabled={saving === x._id}
                        onChange={(v) => changeStatus(x, v)} label={`${t('outreach.label')}: ${x.fullName}`} />
                    </>
                  )}>
                  {x.newlyHigh && <div><Tag tone="high"><TrendingUp size={11} aria-hidden />{t('outreachPage.newBadge')}</Tag></div>}
                </CallCard>
              );
            })}
          </div>
        )}

        {rows.length > 0 && (
          <div className="table-wrap only-wide">
            <table className="table">
              <thead>
                <tr>
                  <th>{t('outreachPage.colMember')}</th>
                  <th>{t('outreachPage.colRisk')}</th>
                  <th>{t('outreachPage.colReason')}</th>
                  <th>{t('outreachPage.colContract')}</th>
                  <th>{t('outreachPage.colStatus')}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((x) => {
                  const lv = levelOf(x.risk_level);
                  const reason = mainReasonText({ factor: x.topFactor, legacy: x.mainReason }, market, t, lang);
                  return (
                    <tr key={x._id} className="is-link" onClick={() => open(x)}>
                      <td>
                        <div className="row" style={{ gap: 8 }}>
                          <a href={`/app/members/${x._id}`} className="cell-name" onClick={onRowLinkClick}>{x.fullName}</a>
                          {x.newlyHigh && <Tag tone="high"><TrendingUp size={11} aria-hidden />{t('outreachPage.newBadge')}</Tag>}
                        </div>
                        <div className="cell-sub num">{x.actualPhoneNumber || t('common.noPhone')}</div>
                      </td>
                      <td><div className="row" style={{ gap: 10, flexWrap: 'nowrap' }}><RiskBadge level={lv} size="sm" /><RiskScore score={scoreOf(x.probability_percent)} level={lv} /></div></td>
                      <td className="cell-reason" title={reason}>{reason || <span className="subtle">–</span>}</td>
                      <td>
                        <div className="num">{contract(x)}</div>
                        <div className="cell-sub">{t('outreachPage.plan', { n: x.Contract_period })}</div>
                      </td>
                      <td onClick={(e) => e.stopPropagation()}>
                        <OutreachSelect value={x.outreach?.status} disabled={saving === x._id}
                          onChange={(v) => changeStatus(x, v)} label={`${t('outreach.label')}: ${x.fullName}`} />
                      </td>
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
    </div>
  );
}
