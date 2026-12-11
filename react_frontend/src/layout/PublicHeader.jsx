import { Link } from 'react-router-dom';
import { buttonVariants } from '@/components/ui/button';
import { homeFor, useAuth } from '@/lib/auth';
import { usePrefs } from '@/lib/prefs';
import { Segmented, ThemeToggle } from '@/ui';
import Logo from './Logo';

const linkClass = 'rounded-md px-3 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-surface-2 hover:text-foreground';

/**
 * Thanh trên cùng của các trang công khai (Trang chủ, Giới thiệu).
 * links: [{ to: '/duong-dan' | href: '#neo', label }]. brand: nơi logo trỏ tới.
 */
export default function PublicHeader({ links = [], brand = { to: '/' } }) {
  const { t, lang, setLang } = usePrefs();
  const { user } = useAuth();
  const loginTo = user ? homeFor(user) : '/login';
  const brandEl = <Logo />;
  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-6">
        {brand.href
          ? <a href={brand.href} className="rounded-md" aria-label="Power Gym.AI">{brandEl}</a>
          : <Link to={brand.to} className="rounded-md" aria-label="Power Gym.AI">{brandEl}</Link>}
        <nav className="flex items-center gap-1 max-md:hidden" aria-label={t('landing.navAria')}>
          {links.map((l) => (l.href
            ? <a key={l.label} href={l.href} className={linkClass}>{l.label}</a>
            : <Link key={l.label} to={l.to} className={linkClass}>{l.label}</Link>))}
        </nav>
        <div className="ml-auto flex items-center gap-2.5">
          <ThemeToggle />
          <Segmented size="sm" label={t('common.language')} value={lang} onChange={setLang}
            options={[{ value: 'vi', label: 'VI' }, { value: 'en', label: 'EN' }]} />
          <Link to={loginTo} className={buttonVariants({ variant: user ? 'primary' : 'secondary' })}>
            {user ? t('landing.openApp') : t('landing.login')}
          </Link>
        </div>
      </div>
    </header>
  );
}
