import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, Eye, EyeOff } from 'lucide-react';
import { homeFor, useAuth } from '../lib/auth';
import { usePrefs } from '../lib/prefs';
import { errorText } from '../lib/api';
import { Button, ErrorState, Field, IconButton, Input, Segmented } from '../ui';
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
    <div className="auth-page">
      <header className="auth-top">
        <Link to="/" className="brand-link" aria-label={t('login.home')}><Logo /></Link>
        <Segmented size="sm" label={t('common.language')} value={lang} onChange={setLang}
          options={[{ value: 'vi', label: 'VI' }, { value: 'en', label: 'EN' }]} />
      </header>
      <main className="auth-main">
        <div className="auth-card">
          <h1 className="auth-title">{t('login.title')}</h1>
          <p className="auth-sub">{t('login.subtitle')}</p>

          <form className="auth-form" onSubmit={submit} noValidate>
            {error && <ErrorState message={error} />}
            <Field label={t('login.username')} htmlFor="username">
              <Input id="username" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus required />
            </Field>
            <Field label={t('login.password')} htmlFor="password">
              <div className="pw-wrap">
                <Input id="password" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password" required />
                <IconButton className="pw-toggle" icon={show ? EyeOff : Eye} label={show ? t('login.hide') : t('login.show')}
                  type="button" onClick={() => setShow((s) => !s)} />
              </div>
            </Field>
            <Button variant="primary" size="lg" type="submit" loading={loading} disabled={!username.trim() || !password}>
              {loading ? t('login.submitting') : t('login.submit')}
            </Button>
            {slow && <p className="field-hint" role="status">{t('login.slow')}</p>}
          </form>

          <div className="auth-foot">
            <span>{t('login.noAccount')}</span>
            <Link to="/"><ArrowLeft size={14} aria-hidden /> {t('login.home')}</Link>
          </div>
        </div>
      </main>
    </div>
  );
}
