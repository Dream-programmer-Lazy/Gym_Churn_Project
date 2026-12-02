import { useState } from 'react';
import toast from 'react-hot-toast';
import { api, errorText } from '../lib/api';
import { usePrefs } from '../lib/prefs';
import { currencyOf } from '../lib/format';
import { emptyValues, PLANS, toFormValues, toPayload, validate } from '../lib/member';
import { Button, Drawer, ErrorState, Field, Input, Segmented } from '../ui';

/**
 * Ngăn kéo thêm / sửa hội viên. Lưu xong backend đánh giá lại nguy cơ ngay.
 * customer: hồ sơ cần sửa (bỏ trống = thêm mới). onSaved(customer) được gọi sau khi lưu.
 */
export default function MemberForm({ open, onClose, customer, onSaved }) {
  const { t, market: currentMarket } = usePrefs();
  const market = customer?.region || currentMarket;
  const isEdit = !!customer;
  const [values, setValues] = useState(() => (customer ? toFormValues(customer, market) : emptyValues()));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [saving, setSaving] = useState(false);

  const set = (name) => (e) => {
    const v = e && e.target ? e.target.value : e;
    setValues((s) => ({ ...s, [name]: v }));
    if (errors[name]) setErrors((x) => ({ ...x, [name]: undefined }));
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = validate(values, t);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    setServerError('');
    try {
      const body = toPayload(values, market);
      const res = isEdit ? await api.put(`/customers/${customer._id}`, body) : await api.post('/customers', body);
      toast.success(isEdit ? t('memberForm.saved') : t('memberForm.added', { name: body.fullName }));
      onSaved?.(res.data.customer);
      onClose();
    } catch (err) {
      if (err.sessionExpired) return;
      const fieldErrors = err.response?.data?.errors;
      if (Array.isArray(fieldErrors)) {
        const map = {};
        fieldErrors.forEach((fe) => { if (fe.field) map[fe.field] = fe.message; });
        setErrors((x) => ({ ...x, ...map }));
      }
      setServerError(errorText(err, t));
    } finally {
      setSaving(false);
    }
  };

  const money = currencyOf(market) === 'USD' ? 'USD' : 'VNĐ';
  const num = (name, label, opts = {}) => (
    <Field label={label} htmlFor={`f-${name}`} error={errors[name]} hint={opts.hint}>
      <Input id={`f-${name}`} inputMode="decimal" value={values[name]} onChange={set(name)} suffix={opts.suffix} />
    </Field>
  );

  return (
    <Drawer open={open} onClose={onClose}
      title={isEdit ? t('memberForm.editTitle') : t('memberForm.addTitle')}
      description={t('memberForm.marketNote', { m: t(`market.${market}`) })}
      footer={(
        <>
          <Button onClick={onClose}>{t('common.cancel')}</Button>
          <Button variant="primary" type="submit" form="member-form" loading={saving}>
            {isEdit ? t('memberForm.submitEdit') : t('memberForm.submitAdd')}
          </Button>
        </>
      )}>
      <form id="member-form" onSubmit={submit} noValidate>
        {serverError && <div style={{ marginBottom: 16 }}><ErrorState message={serverError} /></div>}
        <div className="form-section">
          <div className="form-section-title">{t('memberForm.identity')}</div>
          <Field label={t('field.fullName')} htmlFor="f-fullName" error={errors.fullName}>
            <Input id="f-fullName" value={values.fullName} onChange={set('fullName')} autoComplete="off" />
          </Field>
          <div className="form-grid">
            <Field label={t('field.phone')} htmlFor="f-phone" optional>
              <Input id="f-phone" inputMode="tel" value={values.actualPhoneNumber} onChange={set('actualPhoneNumber')} />
            </Field>
            {num('Age', t('field.age'), { suffix: t('field.unitYears') })}
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title">{t('memberForm.contract')}</div>
          <Field label={t('field.plan')} error={errors.Contract_period}>
            <Segmented label={t('field.plan')} value={Number(values.Contract_period) || ''} onChange={set('Contract_period')}
              options={PLANS[market].map((p) => ({ value: p, label: t('common.months', { n: p }) }))} />
          </Field>
          <div className="form-grid">
            {num('Month_to_end_contract', t('field.monthsLeft'), { suffix: t('field.unitMonths') })}
            {num('Lifetime', t('field.memberFor'), { suffix: t('field.unitMonths') })}
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title">{t('memberForm.habits')}</div>
          <div className="form-grid">
            {num('Avg_class_frequency_total', t('field.freqTotal'), { suffix: t('field.unitPerWeek'), hint: t('field.freqHint') })}
            {num('Avg_class_frequency_current_month', t('field.freqNow'), { suffix: t('field.unitPerWeek') })}
          </div>
          {num('Avg_additional_charges_total', t('field.addOn'), { suffix: money, hint: t('field.addOnHint') })}
        </div>
      </form>
    </Drawer>
  );
}
