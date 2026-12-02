import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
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
