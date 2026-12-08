import { useState } from 'react';
import toast from 'react-hot-toast';
import { RefreshCw } from 'lucide-react';
import { api, errorText } from '../lib/api';
import { usePrefs } from '../lib/prefs';
import { Button, ConfirmDialog } from '../ui';

/**
 * Câu báo kết quả dựng từ số liệu máy chủ trả về, theo ngôn ngữ đang chọn.
 * (Không dùng res.data.message vì máy chủ luôn viết câu đó bằng tiếng Việt.)
 */
function resultText(data, t, m) {
  if (!data.total) return t('overview.recalcNone', { m });
  const c = data.counts || {};
  const parts = [t('overview.recalcDone', { n: data.scored, m, high: c['Cao'] ?? 0, watch: c['Trung bình'] ?? 0, healthy: c['Thấp'] ?? 0 })];
  if (data.newlyHigh) parts.push(t('overview.recalcNewHigh', { n: data.newlyHigh }));
  if (data.failed) parts.push(t('overview.recalcFailed', { n: data.failed }));
  return parts.join(' ');
}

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
      toast.success(resultText(res.data, t, m), { id, duration: 7000 });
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
