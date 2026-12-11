import { Link } from 'react-router-dom';
import { Compass, Lock } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { useT } from '../lib/prefs';
import { EmptyState } from '../ui';

export default function NotFound() {
  const t = useT();
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <EmptyState icon={Compass} title={t('notFound.title')} text={t('notFound.text')}
        action={<Link to="/app" className={buttonVariants()}>{t('notFound.home')}</Link>} />
    </div>
  );
}

/** Nhân viên mở trang chỉ dành cho quản lý (vd. được gửi đường dẫn Tổng quan): nói rõ lý do, chỉ đường về việc của mình */
export function AdminOnly() {
  const t = useT();
  return (
    <div className="grid min-h-[60vh] place-items-center">
      <EmptyState icon={Lock} title={t('adminOnly.title')} text={t('adminOnly.text')}
        action={<Link to="/app/outreach" className={buttonVariants()}>{t('adminOnly.home')}</Link>} />
    </div>
  );
}
