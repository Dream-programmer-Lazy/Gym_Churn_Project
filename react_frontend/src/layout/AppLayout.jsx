import { Suspense, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { m } from 'motion/react';
import {
  ChevronsUpDown, Gauge, LayoutDashboard, ListChecks, LogOut, Menu, Moon, Settings, Sun, Upload, Users, X,
} from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import PageLoader from '@/components/PageLoader';
import { homeFor, useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { initials } from '../lib/format';
import { cn } from '../lib/utils';
import { Avatar, IconButton, Segmented, ThemeToggle } from '../ui';
import Logo from './Logo';

const CARE_NAV = [
  { to: '/app/outreach', key: 'nav.outreach', Icon: ListChecks },
  { to: '/app/members', key: 'nav.members', Icon: Users },
  { to: '/app/du-bao', key: 'nav.predict', Icon: Gauge },
];
const ADMIN_NAV = [
  { to: '/app/overview', key: 'nav.overview', Icon: LayoutDashboard },
  { to: '/app/import', key: 'nav.import', Icon: Upload },
  { to: '/app/settings', key: 'nav.settings', Icon: Settings },
];

/** Mục menu bên trái. Mục đang mở có nền trượt theo (Motion layoutId) */
function NavItem({ to, label, Icon, onNavigate, section }) {
  const active = section.startsWith(to);
  return (
    <Link to={to} aria-current={active ? 'page' : undefined} onClick={onNavigate}
      className={cn('relative flex min-h-9 items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] font-medium leading-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        active ? 'text-primary-text' : 'text-muted hover:bg-surface-3 hover:text-foreground')}>
      {active && (
        <m.span layoutId="nav-active" className="absolute inset-0 rounded-lg bg-primary-soft"
          transition={{ type: 'spring', bounce: 0.15, duration: 0.4 }} aria-hidden />
      )}
      <Icon size={16} className="relative shrink-0" aria-hidden />
      <span className="relative">{label}</span>
    </Link>
  );
}

function NavGroup({ title, children }) {
  return (
    <div className="flex flex-col gap-0.5">
      {title && <div className="px-3 pb-1.5 pt-4 text-[11px] font-semibold uppercase tracking-wider text-subtle">{title}</div>}
      {children}
    </div>
  );
}

/** Thẻ người dùng ở chân menu: đổi ngôn ngữ, giao diện, đăng xuất (Radix DropdownMenu) */
function UserMenu() {
  const { user, logout } = useAuth();
  const { t, lang, setLang, theme, setTheme } = usePrefs();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="flex w-full cursor-pointer items-center gap-2.5 rounded-lg p-2 text-left transition-colors hover:bg-surface-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          <Avatar text={initials(user.fullName)} size={32} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-[13px] font-semibold">{user.fullName}</span>
            <span className="text-xs text-subtle">{t(`role.${user.role}`)}</span>
          </span>
          <ChevronsUpDown size={14} className="text-subtle" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-60">
        <DropdownMenuLabel>{t('common.language')}</DropdownMenuLabel>
        <div className="px-1.5 pb-1.5">
          <Segmented size="sm" full label={t('common.language')} value={lang} onChange={setLang}
            options={[{ value: 'vi', label: 'Tiếng Việt' }, { value: 'en', label: 'English' }]} />
        </div>
        <DropdownMenuLabel>{t('common.theme')}</DropdownMenuLabel>
        <div className="px-1.5 pb-1.5">
          <Segmented size="sm" full label={t('common.theme')} value={theme} onChange={setTheme}
            options={[
              { value: 'light', label: <span className="inline-flex items-center gap-1"><Sun size={12} aria-hidden /> {t('common.light')}</span> },
              { value: 'dark', label: <span className="inline-flex items-center gap-1"><Moon size={12} aria-hidden /> {t('common.dark')}</span> },
            ]} />
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem danger onSelect={logout}><LogOut aria-hidden /> {t('nav.logout')}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function AppLayout() {
  const { user, isAdmin } = useAuth();
  const { t, lang, market, setMarket } = usePrefs();
  const [navOpen, setNavOpen] = useState(false);
  const location = useLocation();
  // Nhân viên không thấy mục quản trị nên tiêu đề trên cùng cũng không lấy từ đó (trang bị chặn để trống)
  const all = isAdmin ? [...CARE_NAV, ...ADMIN_NAV] : CARE_NAV;
  // Hồ sơ hội viên thuộc về danh sách đã mở nó (Ưu tiên chăm sóc, Ưu đãi…), không mặc định là Hội viên
  const from = location.state?.from;
  const section = location.pathname.startsWith('/app/members/') && typeof from === 'string' && from.startsWith('/app/')
    ? from.split('?')[0] : location.pathname;
  const current = all.find((n) => section.startsWith(n.to));
  const closeNav = () => setNavOpen(false);
  const showMarket = !location.pathname.startsWith('/app/settings') && !location.pathname.startsWith('/app/members/');
  // Ngày hôm nay ở thanh trên, như trang đầu của sổ gọi: "Thứ Hai, 07/12" / "Monday, 7 Dec"
  const today = new Date().toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-GB',
    lang === 'vi' ? { weekday: 'long', day: '2-digit', month: '2-digit' } : { weekday: 'long', day: 'numeric', month: 'short' });

  return (
    <div className="flex min-h-screen bg-background">
      {/* ---------- Menu bên trái ---------- */}
      <aside className={cn('fixed inset-y-0 left-0 z-40 flex w-[264px] flex-col border-r border-border bg-surface transition-transform duration-200 ease-out',
        'max-lg:-translate-x-full max-lg:shadow-[var(--shadow-pop)]', navOpen && 'max-lg:translate-x-0')}>
        <div className="flex h-14 items-center justify-between border-b border-border px-4">
          {/* Logo về trang chính theo vai trò: Tổng quan (quản lý) hoặc Danh sách ưu tiên (nhân viên) */}
          <Link to={homeFor(user)} className="rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={t('nav.home')} onClick={closeNav}><Logo /></Link>
          <IconButton icon={X} label={t('common.close')} className="lg:hidden" onClick={closeNav} />
        </div>
        <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-3" aria-label={t('brand.name')}>
          {isAdmin && (
            <NavGroup>
              <NavItem to="/app/overview" label={t('nav.overview')} Icon={LayoutDashboard} onNavigate={closeNav} section={section} />
            </NavGroup>
          )}
          <NavGroup title={t('nav.groupCare')}>
            {CARE_NAV.map((n) => <NavItem key={n.to} to={n.to} label={t(n.key)} Icon={n.Icon} onNavigate={closeNav} section={section} />)}
          </NavGroup>
          {isAdmin && (
            <NavGroup title={t('nav.groupAdmin')}>
              {ADMIN_NAV.slice(1).map((n) => <NavItem key={n.to} to={n.to} label={t(n.key)} Icon={n.Icon} onNavigate={closeNav} section={section} />)}
            </NavGroup>
          )}
        </nav>
        <div className="border-t border-border p-2"><UserMenu /></div>
      </aside>
      {navOpen && <div className="fixed inset-0 z-30 bg-[var(--overlay)] lg:hidden" onClick={closeNav} aria-hidden />}

      {/* ---------- Nội dung ---------- */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[264px]">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border bg-background px-4 lg:px-8">
          <IconButton icon={Menu} label={t('nav.menu')} className="lg:hidden" onClick={() => setNavOpen(true)} />
          <div className="truncate text-sm font-semibold">{current ? t(current.key) : ''}</div>
          <div className="tabular hidden text-[13px] text-subtle sm:block">· {today.charAt(0).toUpperCase() + today.slice(1)}</div>
          <div className="ml-auto flex items-center gap-2">
            {/* Cài đặt hiện cả hai thị trường, hồ sơ hội viên theo thị trường của chính hội viên: ở đó nút này không có tác dụng */}
            {showMarket && (
              <Segmented size="sm" label={t('market.label')} value={market} onChange={setMarket}
                options={[{ value: 'vn', label: t('market.vn') }, { value: 'global', label: t('market.global') }]} />
            )}
            <ThemeToggle className="size-8" />
            {/* Người đang đăng nhập và vai trò (góp ý buổi demo 1, B1-11) */}
            <div className="hidden items-center gap-2 border-l border-border pl-3 md:flex">
              <Avatar text={initials(user.fullName)} size={28} />
              <div className="flex flex-col leading-tight">
                <span className="max-w-40 truncate text-[13px] font-semibold">{user.fullName}</span>
                <span className="text-[11px] text-subtle">{t(`role.${user.role}`)}</span>
              </div>
            </div>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 lg:px-8 lg:py-8">
          {/* Đổi trang: nội dung mới hiện dần lên */}
          <m.div key={location.pathname} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}>
            <Suspense fallback={<PageLoader />}>
              <Outlet />
            </Suspense>
          </m.div>
        </main>
      </div>
    </div>
  );
}
