import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { api, errorText } from '../lib/api';
import { useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { useApi } from '../lib/useApi';
import { offerCost } from '../lib/offers';
import { fmtMoney } from '../lib/format';
import { Button, CopyButton, Dialog, ErrorState, Field, OfferCode, Segmented, Skeleton, Textarea } from '../ui';

/** Tạo ưu đãi giữ chân cho 1 hội viên (Quản lý và Nhân viên), trong hạn mức tháng */
export default function OfferDialog({ open, onClose, customer, onCreated }) {
  const { t, lang } = usePrefs();
  const { isAdmin } = useAuth();
  const region = customer.region || 'vn';
  const info = useApi('/offers/allowance', { region }, region);
  const [discount, setDiscount] = useState(null);
  const [days, setDays] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);

  const d = info.data;
  const pct = discount ?? d?.defaultDiscount ?? 10;
  const valid = days ?? d?.defaultValidDays ?? 14;
  const price = d?.prices?.[customer.Contract_period];
  const cost = offerCost(price, pct, region);
  const money = (v) => fmtMoney(v, d?.currency, lang);
  const over = !isAdmin && cost > (d?.remaining ?? 0);

  const create = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await api.post('/offers/single', { customerId: customer._id, discountPercent: pct, validDays: valid });
      setCreated(res.data.offer);
      toast.success(t('offers.singleCreated', { code: res.data.offer.code }));
      onCreated?.();
    } catch (err) {
      if (!err.sessionExpired) setError(errorText(err, t));
    } finally {
      setSaving(false);
    }
  };

  if (created) {
    return (
      <Dialog open={open} onClose={onClose} title={t('offers.singleTitle')} width={520}
        footer={<><CopyButton value={created.message} label={t('member.copyMessage')} variant="secondary" size="md" /><Button variant="primary" onClick={onClose}>{t('common.close')}</Button></>}>
        <div className="flex flex-col gap-4">
          <OfferCode code={created.code} />
          <Field label={t('offers.messageLabel')}>
            <Textarea readOnly value={created.message} rows={4} />
          </Field>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onClose={onClose} title={t('offers.singleTitle')} width={520}
      description={t('offers.singleLead', { name: customer.fullName, p: customer.Contract_period })}
      footer={(
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="primary" onClick={create} loading={saving} disabled={!d || !price || over}>{t('offers.singleCreate')}</Button>
        </>
      )}>
      {!d && !info.error && <Skeleton height={14} />}
      {info.error && <ErrorState message={info.error} onRetry={info.reload} />}
      {d && (
        <div className="flex flex-col gap-4">
          {error && <ErrorState message={error} />}
          <Field label={t('offers.discount')}>
            <Segmented label={t('offers.discount')} value={pct} onChange={setDiscount}
              options={d.discountOptions.map((x) => ({ value: x, label: `${x}%` }))} />
          </Field>
          <Field label={t('offers.validity')}>
            <Segmented label={t('offers.validity')} value={valid} onChange={setDays}
              options={d.validDaysOptions.map((x) => ({ value: x, label: t('offers.days', { n: x }) }))} />
          </Field>
          {price ? (
            <p className="rounded-lg border border-primary/25 bg-primary-soft px-3.5 py-3 text-[13px] text-primary-text">{t('offers.singlePreview', { a: money(price), b: money(price - cost), c: money(cost) })}</p>
          ) : <p className="rounded-lg border border-border bg-surface-2 px-3.5 py-3 text-[13px] text-muted">{t('offers.noPrice')}</p>}
          {isAdmin ? (
            <p className="text-xs text-muted">
              {t('offers.managerNoLimit')}{' '}
              <Link to="/app/settings" onClick={onClose} className="font-medium text-primary-text underline-offset-2 hover:underline">{t('offers.setAllowance')}</Link>
            </p>
          ) : (
            <p className={over ? 'text-xs font-medium text-high-text' : 'text-xs text-muted'}>
              {d.budget > 0
                ? t('offers.allowanceText', { a: money(d.spent), b: money(d.budget), c: money(d.remaining) })
                : t('offers.allowanceNoneStaff')}
            </p>
          )}
        </div>
      )}
    </Dialog>
  );
}
