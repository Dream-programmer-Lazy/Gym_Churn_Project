import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { m } from 'motion/react';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { homeFor, useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { errorText } from '../lib/api';
import { levelSolid } from '../lib/levelStyle';
import { cn } from '../lib/utils';
import { Button, ErrorState, Field, IconButton, Input, RiskBadge, Segmented, ThemeToggle } from '../ui';
import Logo from '../layout/Logo';

// Máy chủ miễn phí có thể "ngủ": sau 5 giây chưa trả lời thì giải thích để người dùng không bấm lại
const SLOW_MS = 5000;

export default function Login() {
  const { user, login } = useAuth();
  const { t, lang, setLang } = usePrefs();
  const navigate = useNavigate();
  const location = useLocation();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [slow, setSlow] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  if (user && !loading) return <Navigate to={homeFor(user)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    timer.current = setTimeout(() => setSlow(true), SLOW_MS);
    try {
      const u = await login(username.trim(), password);
      const from = location.state?.from;
      const allowed = from && from.startsWith('/app') && (u.role === 'Admin' || !/overview|import|settings/.test(from));
      navigate(allowed ? from : homeFor(u), { replace: true });
    } catch (err) {
      setError(err.response?.status === 429
        ? t('login.tooMany', { n: err.response.data?.retryAfterMinutes ?? 15 })
        : errorText(err, t));
      setLoading(false);
    } finally {
      clearTimeout(timer.current);
      setSlow(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-background lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* Cột trái: nhắc lại phần mềm làm gì (chỉ màn rộng) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden border-r border-border bg-surface p-10 lg:flex">
        <Link to="/" className="w-fit rounded-md" aria-label={t('login.home')}><Logo /></Link>
        <div className="max-w-md">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-primary-text">{t('start.eyebrow')}</span>
          <p className="mt-4 text-4xl font-extrabold leading-tight tracking-tight text-balance">
            {t('start.titleA')}<span className="text-high-text">{t('start.titleB')}</span>
          </p>
          <div className="mt-8 flex flex-col gap-2.5" aria-hidden>
            {[['high', 81], ['watch', 64], ['healthy', 18]].map(([lv, v], i) => (
              <m.div key={lv} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.45, delay: 0.15 + i * 0.08, ease: [0.23, 1, 0.32, 1] }}
                className="flex items-center gap-3 rounded-xl border border-border bg-background px-4 py-3">
                <RiskBadge level={lv} />
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
                  <span className={cn('block h-full rounded-full', levelSolid(lv))} style={{ width: `${v}%` }} />
                </span>
                <span className="tabular w-10 text-right text-sm font-semibold">{v}%</span>
              </m.div>
            ))}
          </div>
        </div>
        <span className="text-xs text-subtle">{t('landing.copyright', { year: new Date().getFullYear() })}</span>
      </aside>

      <div className="flex flex-col">
        <header className="flex h-16 items-center gap-3 px-6">
          <Link to="/" className="rounded-md lg:hidden" aria-label={t('login.home')}><Logo /></Link>
          <div className="ml-auto flex items-center gap-2.5">
            <ThemeToggle />
            <Segmented size="sm" label={t('common.language')} value={lang} onChange={setLang}
              options={[{ value: 'vi', label: 'VI' }, { value: 'en', label: 'EN' }]} />
          </div>
        </header>
        <main className="flex flex-1 items-center justify-center px-6 pb-16">
          <m.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
            className="w-full max-w-sm">
            <h1 className="text-2xl font-bold tracking-tight">{t('login.title')}</h1>
            <p className="mt-1.5 text-sm text-muted">{t('login.subtitle')}</p>

            <form className="mt-8 flex flex-col gap-4" onSubmit={submit} noValidate>
              {error && <ErrorState message={error} />}
              <Field label={t('login.username')} htmlFor="username">
                <Input id="username" className="h-11" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus required />
              </Field>
              <Field label={t('login.password')} htmlFor="password">
                <div className="relative">
                  <Input id="password" className="h-11 pr-11" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password" required />
                  <IconButton className="absolute right-1.5 top-1/2 -translate-y-1/2" icon={show ? EyeOff : Eye} label={show ? t('login.hide') : t('login.show')}
                    type="button" onClick={() => setShow((s) => !s)} />
                </div>
              </Field>
              <Button variant="primary" size="lg" type="submit" className="mt-2 w-full" loading={loading} disabled={!username.trim() || !password}>
                {loading ? t('login.submitting') : t('login.submit')}
              </Button>
              {slow && <p className="text-xs text-muted" role="status">{t('login.slow')}</p>}
            </form>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5 text-[13px] text-muted">
              <span>{t('login.noAccount')}</span>
              <Link to="/" className="inline-flex items-center gap-1.5 font-medium text-primary-text hover:underline"><ArrowLeft size={14} aria-hidden /> {t('login.home')}</Link>
            </div>
          </m.div>
        </main>
      </div>
    </div>
  );
}
