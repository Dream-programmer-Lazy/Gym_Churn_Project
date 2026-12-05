import { Link } from 'react-router-dom';
import { Compass, Lock } from 'lucide-react';
import { useT } from '../lib/prefs';
import { EmptyState } from '../ui';

export default function NotFound() {
  const t = useT();
  return (
    <div className="not-found">
      <EmptyState icon={Compass} title={t('notFound.title')} text={t('notFound.text')}
        action={<Link to="/app" className="btn btn-secondary">{t('notFound.home')}</Link>} />
    </div>
  );
}

/** Nhân viên mở trang chỉ dành cho quản lý (vd. được gửi đường dẫn Tổng quan): nói rõ lý do, chỉ đường về việc của mình */
export function AdminOnly() {
  const t = useT();
  return (
    <div className="not-found">
      <EmptyState icon={Lock} title={t('adminOnly.title')} text={t('adminOnly.text')}
        action={<Link to="/app/outreach" className="btn btn-secondary">{t('adminOnly.home')}</Link>} />
    </div>
  );
}
