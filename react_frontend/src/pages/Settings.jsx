import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { useApi } from '../lib/useApi';
import { fmtDate, fmtInt, initials } from '../lib/format';
import { parseMoney } from '../lib/member';
import {
  Avatar, Button, Card, ConfirmDialog, Dialog, ErrorState, Field, IconButton, Input, PageHeader, Segmented, Table, TableBody, TableCell, TableHead, TableHeader, TableRow, TableSkeleton, Tag,
} from '../ui';

function BudgetRow({ region }) {
  const { t, lang } = usePrefs();
  const s = useApi('/settings', { region }, region);
  const [value, setValue] = useState(null);
  const [saving, setSaving] = useState(false);
  // Hiện số có dấu phân cách hàng nghìn cho dễ đọc; parseMoney bỏ dấu khi lưu
  const shown = value ?? (s.data ? fmtInt(s.data.staffMonthlyBudget, region === 'vn' ? 'vi' : 'en') : '');

  const save = async () => {
    const n = parseMoney(shown || '0');
    setSaving(true);
    try {
      const res = await api.put('/settings', { region, staffMonthlyBudget: Number.isFinite(n) ? n : 0 });
      s.setData(res.data.setting);
      setValue(null);
      toast.success(t('settings.budgetSaved'));
    } catch (err) {
      if (!err.sessionExpired) toast.error(errorText(err, t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-wrap items-end gap-3 rounded-lg border border-border bg-surface-2 px-4 py-3.5">
      <Field label={t(`market.${region}`)} htmlFor={`budget-${region}`}
        hint={s.data?.updatedAt ? `${fmtDate(s.data.updatedAt, lang)}${s.data.updatedBy ? ` · ${s.data.updatedBy}` : ''}` : undefined}>
        <Input id={`budget-${region}`} inputMode="numeric" value={shown} onChange={(e) => setValue(e.target.value)}
          suffix={region === 'vn' ? 'VND' : 'USD'} className="w-60" disabled={!s.data} />
      </Field>
      <Button onClick={save} loading={saving} disabled={value === null}>{t('common.save')}</Button>
    </div>
  );
}

function AddUser({ open, onClose, onCreated }) {
  const { t } = usePrefs();
  const [form, setForm] = useState({ fullName: '', username: '', password: '', role: 'Staff' });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e && e.target ? e.target.value : e }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/auth/register', form);
      toast.success(t('settings.userCreated', { name: form.fullName }));
      onCreated();
      onClose();
    } catch (err) {
      if (!err.sessionExpired) setError(errorText(err, t));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} title={t('settings.addUser')}
      footer={(
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="primary" type="submit" form="add-user" loading={saving}
            disabled={!form.fullName.trim() || !form.username.trim() || form.password.length < 6}>{t('settings.addUser')}</Button>
        </>
      )}>
      <form id="add-user" className="flex flex-col gap-4" onSubmit={submit}>
        {error && <ErrorState message={error} />}
        <Field label={t('settings.colName')} htmlFor="u-name"><Input id="u-name" value={form.fullName} onChange={set('fullName')} /></Field>
        <Field label={t('settings.colUsername')} htmlFor="u-username"><Input id="u-username" value={form.username} onChange={set('username')} autoComplete="off" /></Field>
        <Field label={t('login.password')} htmlFor="u-password" hint={t('settings.passwordHint')}>
          <Input id="u-password" type="password" value={form.password} onChange={set('password')} autoComplete="new-password" />
        </Field>
        <Field label={t('settings.colRole')}>
          <Segmented label={t('settings.colRole')} value={form.role} onChange={set('role')}
            options={[{ value: 'Staff', label: t('role.Staff') }, { value: 'Admin', label: t('role.Admin') }]} />
        </Field>
      </form>
    </Dialog>
  );
}

export default function SettingsPage() {
  const { t, lang } = usePrefs();
  const { user } = useAuth();
  const users = useApi('/auth/users');
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const remove = async () => {
    setBusy(true);
    try {
      await api.delete(`/auth/users/${removing._id}`);
      toast.success(t('settings.userDeleted'));
      setRemoving(null);
      users.reload();
    } catch (err) {
      if (!err.sessionExpired) toast.error(errorText(err, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      <PageHeader className="mb-1" title={t('nav.settings')} description={t('settings.lead')} />

      <Card title={t('settings.budgetTitle')} description={t('settings.budgetText')}>
        <div className="grid gap-3 xl:grid-cols-2">
          <BudgetRow region="vn" />
          <BudgetRow region="global" />
        </div>
      </Card>

      <Card title={t('settings.usersTitle')} padded={false}
        actions={<Button size="sm" variant="primary" icon={Plus} onClick={() => setAdding(true)}>{t('settings.addUser')}</Button>}>
        {users.error && !users.data && <div className="p-5"><ErrorState message={users.error} onRetry={users.reload} /></div>}
        {!users.data && !users.error && <TableSkeleton rows={3} cols={4} />}
        {users.data && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('settings.colName')}</TableHead><TableHead>{t('settings.colUsername')}</TableHead>
                <TableHead>{t('settings.colRole')}</TableHead><TableHead>{t('settings.colCreated')}</TableHead><TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.data.map((u) => {
                const isMe = u.username === user.username;
                return (
                  <TableRow key={u._id}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Avatar text={initials(u.fullName)} />
                        <span className="font-semibold">{u.fullName}</span>
                        {isMe && <Tag tone="accent">{t('settings.you')}</Tag>}
                      </div>
                    </TableCell>
                    <TableCell className="font-mono text-xs text-muted">{u.username}</TableCell>
                    <TableCell>{t(`role.${u.role}`)}</TableCell>
                    <TableCell className="tabular text-muted">{fmtDate(u.createdAt, lang)}</TableCell>
                    <TableCell className="w-12 text-right">
                      {!isMe && <IconButton icon={Trash2} label={t('settings.deleteUser', { name: u.fullName })} onClick={() => setRemoving(u)} />}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      {adding && <AddUser open onClose={() => setAdding(false)} onCreated={users.reload} />}
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} loading={busy} danger
        title={removing ? t('settings.deleteUser', { name: removing.fullName }) : ''} description={t('settings.deleteUserText')} confirmLabel={t('common.delete')} />
    </div>
  );
}
