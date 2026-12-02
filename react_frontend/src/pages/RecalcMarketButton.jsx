import { useState } from 'react';
import toast from 'react-hot-toast';
import { RefreshCw } from 'lucide-react';
import { api, errorText } from '../lib/api';
import { usePrefs } from '../lib/prefs';
import { Button, ConfirmDialog } from '../ui';

/** "Cập nhật đánh giá" cho toàn bộ hội viên của thị trường đang chọn (chỉ Admin) */
export default function RecalcMarketButton({ onDone, variant = 'secondary' }) {
  const { t, market } = usePrefs();
  const [open, setOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const m = t(`market.${market}`);

  const run = async () => {
    setRunning(true);
    const id = toast.loading(t('overview.recalcRunning'));
    try {
      const res = await api.post('/customers/rescore', { region: market });
      toast.success(res.data.message, { id, duration: 7000 });
      setOpen(false);
      onDone?.();
    } catch (err) {
      if (err.sessionExpired) toast.dismiss(id);
      else toast.error(errorText(err, t), { id });
    } finally {
      setRunning(false);
    }
  };

  return (
    <>
      <Button variant={variant} icon={RefreshCw} onClick={() => setOpen(true)}>{t('overview.recalc')}</Button>
      <ConfirmDialog open={open} onClose={() => !running && setOpen(false)} onConfirm={run} loading={running}
        title={t('overview.recalcConfirmTitle')} description={t('overview.recalcConfirmText', { m })} confirmLabel={t('overview.recalc')} />
    </>
  );
}
