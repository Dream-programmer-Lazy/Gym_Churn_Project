import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  ChevronsUpDown, Gift, LayoutDashboard, ListChecks, LogOut, Menu, Moon, Settings, Sun, Upload, Users,
} from 'lucide-react';
import { homeFor, useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { initials } from '../lib/format';
import { Avatar, IconButton, Segmented } from '../ui';
import Logo from './Logo';

const CARE_NAV = [
  { to: '/app/outreach', key: 'nav.outreach', Icon: ListChecks },
  { to: '/app/members', key: 'nav.members', Icon: Users },
  { to: '/app/offers', key: 'nav.offers', Icon: Gift },
];
const ADMIN_NAV = [
  { to: '/app/overview', key: 'nav.overview', Icon: LayoutDashboard },
  { to: '/app/import', key: 'nav.import', Icon: Upload },
  { to: '/app/settings', key: 'nav.settings', Icon: Settings },
];

function NavItem({ to, label, Icon, onNavigate, section }) {
  const active = section.startsWith(to);
  return (
    <Link to={to} className={active ? 'nav-item active' : 'nav-item'} aria-current={active ? 'page' : undefined} onClick={onNavigate}>
      <Icon size={16} aria-hidden />
      <span>{label}</span>
    </Link>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const { t, lang, setLang, theme, setTheme } = usePrefs();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  return (
    <div className="user-menu" ref={ref}>
      <button className="user-btn" aria-expanded={open} aria-haspopup="menu" onClick={() => setOpen((o) => !o)}>
        <Avatar text={initials(user.fullName)} size={28} />
        <span className="user-meta">
          <span className="user-name">{user.fullName}</span>
          <span className="user-role">{t(`role.${user.role}`)}</span>
        </span>
        <ChevronsUpDown size={14} className="subtle" aria-hidden />
      </button>
      {open && (
        <div className="popover user-popover" role="menu">
          <div className="menu-label">{t('common.language')}</div>
          <div className="menu-row">
            <Segmented size="sm" label={t('common.language')} value={lang} onChange={setLang}
              options={[{ value: 'vi', label: 'Tiếng Việt' }, { value: 'en', label: 'English' }]} />
          </div>
          <div className="menu-label">{t('common.theme')}</div>
          <div className="menu-row">
            <Segmented size="sm" label={t('common.theme')} value={theme} onChange={setTheme}
              options={[
                { value: 'light', label: <><Sun size={12} aria-hidden /> {t('common.light')}</> },
                { value: 'dark', label: <><Moon size={12} aria-hidden /> {t('common.dark')}</> },
              ]} />
          </div>
          <div className="menu-sep" />
          <button className="menu-item is-danger" role="menuitem" onClick={logout}>
            <LogOut size={15} aria-hidden /> {t('nav.logout')}
          </button>
        </div>
      )}
    </div>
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
    <div className="app">
      <aside className={`sidebar${navOpen ? ' is-open' : ''}`}>
        <div className="sidebar-brand">
          {/* Logo về trang chính theo vai trò: Tổng quan (quản lý) hoặc Danh sách ưu tiên (nhân viên) */}
          <Link to={homeFor(user)} className="brand-link" aria-label={t('nav.home')} onClick={closeNav}><Logo /></Link>
        </div>
        <nav className="sidebar-nav" aria-label={t('brand.name')}>
          {isAdmin && (
            <div className="nav-group">
              <NavItem to="/app/overview" label={t('nav.overview')} Icon={LayoutDashboard} onNavigate={closeNav} section={section} />
            </div>
          )}
          <div className="nav-group">
            <div className="nav-group-title">{t('nav.groupCare')}</div>
            {CARE_NAV.map((n) => <NavItem key={n.to} to={n.to} label={t(n.key)} Icon={n.Icon} onNavigate={closeNav} section={section} />)}
          </div>
          {isAdmin && (
            <div className="nav-group">
              <div className="nav-group-title">{t('nav.groupAdmin')}</div>
              {ADMIN_NAV.slice(1).map((n) => <NavItem key={n.to} to={n.to} label={t(n.key)} Icon={n.Icon} onNavigate={closeNav} section={section} />)}
            </div>
          )}
        </nav>
        <div className="sidebar-foot"><UserMenu /></div>
      </aside>
      {navOpen && <div className="sidebar-scrim" onClick={closeNav} aria-hidden />}

      <div className="main">
        <header className="topbar">
          <IconButton icon={Menu} label={t('nav.menu')} className="topbar-menu" onClick={() => setNavOpen(true)} />
          <div className="topbar-title">{current ? t(current.key) : ''}</div>
          <div className="topbar-date num">{today.charAt(0).toUpperCase() + today.slice(1)}</div>
          <div className="topbar-right">
            {/* Cài đặt hiện cả hai thị trường, hồ sơ hội viên theo thị trường của chính hội viên: ở đó nút này không có tác dụng */}
            {showMarket && (
              <>
                <span className="topbar-label">{t('market.label')}</span>
                <Segmented size="sm" label={t('market.label')} value={market} onChange={setMarket}
                  options={[{ value: 'vn', label: t('market.vn') }, { value: 'global', label: t('market.global') }]} />
              </>
            )}
          </div>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
