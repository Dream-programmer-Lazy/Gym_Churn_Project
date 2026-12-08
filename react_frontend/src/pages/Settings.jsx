import { useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2 } from 'lucide-react';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { useApi } from '../lib/useApi';
import { fmtDate } from '../lib/format';
import { parseMoney } from '../lib/member';
import {
  Button, Card, ConfirmDialog, Dialog, ErrorState, Field, IconButton, Input, PageHeader, Segmented, TableSkeleton, Tag,
} from '../ui';

function BudgetRow({ region }) {
  const { t, lang } = usePrefs();
  const s = useApi('/settings', { region }, region);
  const [value, setValue] = useState(null);
  const [saving, setSaving] = useState(false);
  const shown = value ?? (s.data ? String(s.data.staffMonthlyBudget) : '');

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
    <div className="row" style={{ alignItems: 'flex-end' }}>
      <Field label={t(`market.${region}`)} htmlFor={`budget-${region}`}
        hint={s.data?.updatedAt ? `${fmtDate(s.data.updatedAt, lang)}${s.data.updatedBy ? ` · ${s.data.updatedBy}` : ''}` : undefined}>
        <Input id={`budget-${region}`} inputMode="numeric" value={shown} onChange={(e) => setValue(e.target.value)}
          suffix={region === 'vn' ? 'VND' : 'USD'} style={{ width: 240 }} disabled={!s.data} />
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
      <form id="add-user" className="stack" style={{ gap: 14 }} onSubmit={submit}>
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
    <div className="stack">
      <PageHeader title={t('nav.settings')} description={t('settings.lead')} />

      <Card title={t('settings.budgetTitle')} description={t('settings.budgetText')}>
        <div className="stack" style={{ gap: 16 }}>
          <BudgetRow region="vn" />
          <BudgetRow region="global" />
        </div>
      </Card>

      <Card title={t('settings.usersTitle')} padded={false}
        actions={<Button size="sm" variant="primary" icon={Plus} onClick={() => setAdding(true)}>{t('settings.addUser')}</Button>}>
        {users.error && !users.data && <div className="card-body"><ErrorState message={users.error} onRetry={users.reload} /></div>}
        {!users.data && !users.error && <TableSkeleton rows={3} cols={4} />}
        {users.data && (
          <div className="table-wrap"><table className="table">
            <thead>
              <tr><th>{t('settings.colName')}</th><th>{t('settings.colUsername')}</th><th>{t('settings.colRole')}</th><th>{t('settings.colCreated')}</th><th /></tr>
            </thead>
            <tbody>
              {users.data.map((u) => {
                const isMe = u.username === user.username;
                return (
                  <tr key={u._id}>
                    <td className="cell-name">{u.fullName} {isMe && <Tag tone="accent">{t('settings.you')}</Tag>}</td>
                    <td className="muted">{u.username}</td>
                    <td>{t(`role.${u.role}`)}</td>
                    <td className="muted num">{fmtDate(u.createdAt, lang)}</td>
                    <td className="cell-actions">
                      {!isMe && <IconButton icon={Trash2} label={t('settings.deleteUser', { name: u.fullName })} onClick={() => setRemoving(u)} />}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )}
      </Card>

      {adding && <AddUser open onClose={() => setAdding(false)} onCreated={users.reload} />}
      <ConfirmDialog open={!!removing} onClose={() => setRemoving(null)} onConfirm={remove} loading={busy} danger
        title={removing ? t('settings.deleteUser', { name: removing.fullName }) : ''} description={t('settings.deleteUserText')} confirmLabel={t('common.delete')} />
    </div>
  );
}
