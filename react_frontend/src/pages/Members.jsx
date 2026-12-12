import { useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useNavigate } from 'react-router-dom';
import { Download, Plus, Upload, UserCheck, X } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { matchStaff, STAFF_ALL, STAFF_NONE, useStaff } from '../lib/staff';
import { usePrefs } from '../lib/prefs';
import { useApi } from '../lib/useApi';
import { useUrlState } from '../lib/useUrlState';
import { levelOf, scoreOf } from '../lib/risk';
import { fmtDate, fmtNum, fmtRelative } from '../lib/format';
import { downloadCsv } from '../lib/member';
import { cn } from '../lib/utils';
import {
  Button, Card, EmptyState, ErrorState, NameCell, PageHeader, Pagination, RefreshButton, RiskBadge, RiskScore, SearchBox, Segmented, Select, SortHead,
  Table, TableBody, TableCell, TableFoot, TableHead, TableHeader, TableRow, TableSkeleton, TableToolbar,
} from '../ui';
import MemberForm from './MemberForm';

const PAGE_SIZE = 25;
// Đọc từ window.location: URL đã đổi ngay khi ô tìm kiếm vừa ghi (lúc rời ô), còn location của router cập nhật trễ một nhịp
const currentUrl = () => window.location.pathname + window.location.search;
const DEFAULTS = { level: 'all', q: '', sort: 'score', dir: 'desc', page: 1, staff: STAFF_ALL };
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
  const [get, set] = useUrlState(DEFAULTS);
  const list = useApi('/customers', { region: market }, market);
  const level = get('level');
  const query = get('q');
  const sortKey = Object.hasOwn(SORTERS, get('sort')) ? get('sort') : 'score';
  const sortDir = get('dir') === 'asc' ? 'asc' : 'desc';
  const sort = useMemo(() => ({ key: sortKey, dir: sortDir }), [sortKey, sortDir]);
  const page = Math.max(1, parseInt(get('page'), 10) || 1);
  const setPage = (p) => set({ page: p });
  const [adding, setAdding] = useState(false);
  // Nhân viên phụ trách: quản lý lọc, chọn nhiều hội viên rồi giao (nhân viên chỉ nhận về hội viên của mình)
  const staff = useStaff(isAdmin);
  const staffFilter = isAdmin ? get('staff') : STAFF_ALL;
  const [selected, setSelected] = useState(() => new Set());
  const [assigning, setAssigning] = useState(false);

  const items = useMemo(() => (list.data || []).filter((x) => matchStaff(staffFilter, x.assignedTo)), [list.data, staffFilter]);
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
    set({ sort: key, dir: sort.key === key && sort.dir === 'desc' ? 'asc' : 'desc', page: 1 });
  };
  const exportCsv = () => {
    const header = [t('field.fullName'), t('field.phone'), t('field.age'), `${t('field.plan')} (${t('field.unitMonths')})`,
      `${t('field.monthsLeft')} (${t('field.unitMonths')})`, `${t('field.memberFor')} (${t('field.unitMonths')})`,
      `${t('field.freqTotal')} (${t('field.unitPerWeek')})`, `${t('field.freqNow')} (${t('field.unitPerWeek')})`,
      `${t('field.group')} (0/1)`, `${t('level.score')} (%)`, t('level.title'), t('outreach.label')];
    const data = filtered.map((c) => [
      c.fullName, c.actualPhoneNumber || '', c.Age, c.Contract_period, c.Month_to_end_contract, c.Lifetime,
      c.Avg_class_frequency_total, c.Avg_class_frequency_current_month,
      c.Group_visits ?? '',
      scoreOf(c.prediction?.probability_percent) ?? '', t(`level.${levelOf(c.prediction?.risk_level)}`),
      t(`outreach.${c.outreach?.status || 'none'}`),
    ]);
    downloadCsv(`power-gym-members-${market}-${new Date().toISOString().slice(0, 10)}.csv`, header, data);
  };

  // Chỉ tính hội viên đang hiện (đúng thị trường, bộ lọc, ô tìm): đổi thị trường hay bộ lọc thì người bị ẩn không bị giao nhầm
  const shownSelected = filtered.filter((c) => selected.has(c._id)).map((c) => c._id);
  const unassigned = isAdmin && staffFilter === STAFF_ALL ? items.filter((c) => !c.assignedTo).length : 0;
  const toggle = (id) => setSelected((cur) => { const n = new Set(cur); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const pageIds = rows.map((c) => c._id);
  const allOnPage = pageIds.length > 0 && pageIds.every((id) => selected.has(id));
  const togglePage = () => setSelected((cur) => {
    const n = new Set(cur);
    pageIds.forEach((id) => (allOnPage ? n.delete(id) : n.add(id)));
    return n;
  });
  // Giao (staffId) hoặc bỏ giao (null) các hội viên đang chọn. Chỉ ghi khi quản lý bấm chọn.
  const assign = async (staffId) => {
    const ids = shownSelected;
    if (!ids.length) return;
    setAssigning(true);
    try {
      await api.patch('/customers/assign', { ids, staffId });
      const done = new Set(ids);
      list.setData((d) => d.map((c) => (done.has(c._id) ? { ...c, assignedTo: staffId } : c)));
      toast.success(staffId ? t('assign.done', { n: ids.length, name: staff.nameOf(staffId) }) : t('assign.undone', { n: ids.length }));
      setSelected(new Set());
    } catch (err) {
      if (!err.sessionExpired) toast.error(errorText(err, t));
    } finally {
      setAssigning(false);
    }
  };

  const head = (k, label, num) => <SortHead k={k} sort={sort} onSort={sortBy} num={num}>{label}</SortHead>;

  const open = (c) => navigate(`/app/members/${c._id}`, { state: { from: currentUrl(), fromKey: 'nav.members' } });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader className="mb-1" title={t('nav.members')}
        description={isAdmin ? t('membersPage.lead', { m: t(`market.${market}`) }) : t('assign.staffLead', { m: t(`market.${market}`) })}
        actions={(
          <>
            <RefreshButton sources={[list]} />
            <Button icon={Download} onClick={exportCsv} disabled={!filtered.length}>{t('common.export')}</Button>
            {isAdmin && <Link to="/app/import" className={buttonVariants()}><Upload size={15} aria-hidden /> {t('membersPage.import')}</Link>}
            <Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>{t('membersPage.add')}</Button>
          </>
        )} />

      <Card padded={false}>
        <TableToolbar>
          <Segmented size="sm" label={t('level.title')} value={level} onChange={(v) => set({ level: v, page: 1 })} options={[
            { value: 'all', label: t('common.all'), count: counts.all },
            { value: 'high', label: t('level.high'), count: counts.high },
            { value: 'watch', label: t('level.watch'), count: counts.watch },
            { value: 'healthy', label: t('level.healthy'), count: counts.healthy },
            ...(counts.pending ? [{ value: 'pending', label: t('level.pending'), count: counts.pending }] : []),
          ]} />
          {isAdmin && staff.list.length > 0 && (
            <Select className="w-auto min-w-44" value={staffFilter} onChange={(e) => { setSelected(new Set()); set({ staff: e.target.value, page: 1 }); }} aria-label={t('assign.label')}>
              <option value={STAFF_ALL}>{t('assign.allStaff')}</option>
              <option value={STAFF_NONE}>{t('assign.none')}</option>
              {staff.list.map((u) => <option key={u._id} value={u._id}>{u.fullName}</option>)}
            </Select>
          )}
          <div className="ml-auto"><SearchBox placeholder={t('common.search')} value={query} onChange={(v) => set({ q: v, page: 1 })} /></div>
        </TableToolbar>

        {/* Thanh giao việc: chỉ hiện khi quản lý đã chọn hội viên */}
        {/* Hội viên chưa giao: nhân viên không thấy họ, nhắc quản lý giao */}
        {unassigned > 0 && staff.list.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 border-b border-border bg-watch-soft px-5 py-2.5 text-[13px] text-watch-text">
            <span>{t('assign.unassignedNote', { n: unassigned })}</span>
            <Button size="sm" variant="ghost" onClick={() => set({ staff: STAFF_NONE, page: 1 })}>{t('assign.showUnassigned')}</Button>
          </div>
        )}

        {isAdmin && shownSelected.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 border-b border-border bg-primary-soft px-5 py-2.5 text-[13px]">
            <span className="tabular font-semibold text-primary-text">{t('assign.selected', { n: shownSelected.length })}</span>
            {staff.list.length > 0 ? (
              <Select className="h-8 w-auto min-w-44" value="" disabled={assigning} aria-label={t('assign.to')}
                onChange={(e) => { if (e.target.value) assign(e.target.value); }}>
                <option value="">{t('assign.to')}</option>
                {staff.list.map((u) => <option key={u._id} value={u._id}>{u.fullName}</option>)}
              </Select>
            ) : staff.loaded && <span className="text-muted">{t('assign.noStaff')}</span>}
            <Button size="sm" variant="ghost" icon={UserCheck} disabled={assigning} onClick={() => assign(null)}>{t('assign.unassign')}</Button>
            <Button size="sm" variant="ghost" icon={X} className="ml-auto" onClick={() => setSelected(new Set())}>{t('assign.clear')}</Button>
          </div>
        )}

        {list.error && !list.data && <div className="p-5"><ErrorState message={list.error} onRetry={list.reload} /></div>}
        {!list.data && !list.error && <TableSkeleton cols={6} />}
        {list.data && items.length === 0 && (isAdmin ? (
          <EmptyState title={t('membersPage.emptyTitle')} text={t('membersPage.emptyText')}
            action={<Button variant="primary" icon={Plus} onClick={() => setAdding(true)}>{t('membersPage.add')}</Button>} />
        ) : <EmptyState title={t('assign.staffEmptyTitle')} text={t('assign.staffEmptyText')} />)}
        {list.data && items.length > 0 && filtered.length === 0 && <EmptyState title={t('membersPage.noMatch')} />}

        {rows.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                {isAdmin && (
                  <TableHead className="w-10">
                    <input type="checkbox" className="size-4 cursor-pointer accent-primary" checked={allOnPage} onChange={togglePage} aria-label={t('assign.selectAll')} />
                  </TableHead>
                )}
                {head('name', t('membersPage.colMember'))}
                {head('score', t('membersPage.colRisk'))}
                {head('freq', t('membersPage.colFreq'), true)}
                {head('left', t('membersPage.colContract'), true)}
                {head('plan', t('membersPage.colPlan'), true)}
                <TableHead>{t('field.group')}</TableHead>
                {head('assessed', t('membersPage.colAssessed'))}
                {isAdmin && <TableHead>{t('assign.col')}</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((c) => {
                const lv = levelOf(c.prediction?.risk_level);
                return (
                  <TableRow key={c._id} data-link="true" onClick={() => open(c)}>
                    {isAdmin && (
                      <TableCell className="w-10" onClick={(e) => e.stopPropagation()}>
                        <input type="checkbox" className="size-4 cursor-pointer accent-primary" checked={selected.has(c._id)} onChange={() => toggle(c._id)}
                          aria-label={t('assign.selectRow', { name: c.fullName })} />
                      </TableCell>
                    )}
                    <NameCell href={`/app/members/${c._id}`} name={c.fullName} sub={c.actualPhoneNumber || t('common.noPhone')} />
                    <TableCell>
                      <div className="flex items-center gap-2.5 whitespace-nowrap"><RiskBadge level={lv} size="sm" /><RiskScore score={scoreOf(c.prediction?.probability_percent)} level={lv} /></div>
                    </TableCell>
                    <TableCell className="tabular whitespace-nowrap text-right">{t('common.perWeek', { n: fmtNum(c.Avg_class_frequency_current_month, lang) })}</TableCell>
                    <TableCell className="tabular whitespace-nowrap text-right">{t('common.months', { n: fmtNum(c.Month_to_end_contract, lang, 0) })}</TableCell>
                    <TableCell className="tabular whitespace-nowrap text-right">{t('common.months', { n: c.Contract_period })}</TableCell>
                    <TableCell className="text-muted">{c.Group_visits === 1 ? t('field.groupYes') : c.Group_visits === 0 ? t('field.groupNo') : '—'}</TableCell>
                    <TableCell title={fmtDate(c.prediction?.last_predicted_at, lang)} className="whitespace-nowrap text-muted">{fmtRelative(c.prediction?.last_predicted_at, lang)}</TableCell>
                    {isAdmin && (
                      <TableCell className={cn('whitespace-nowrap', !c.assignedTo && 'text-subtle')}>
                        {c.assignedTo ? (staff.nameOf(c.assignedTo) || '—') : t('assign.none')}
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}

        {filtered.length > 0 && (
          <TableFoot>
            <span>{t('common.rows', { n: filtered.length })}</span>
            <Pagination page={current} pageCount={pageCount} onChange={setPage} />
          </TableFoot>
        )}
      </Card>

      {adding && (
        <MemberForm open onClose={() => setAdding(false)}
          onSaved={(c) => { list.reload(); if (c?._id) navigate(`/app/members/${c._id}`); }} />
      )}
    </div>
  );
}
