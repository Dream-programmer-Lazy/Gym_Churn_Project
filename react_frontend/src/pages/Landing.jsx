import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check, Gift, LayoutDashboard, ListChecks, LogIn, Phone, Users } from 'lucide-react';
import { usePrefs } from '../lib/prefs';
import { useAuth, homeFor } from '../lib/auth';
import { CallCard, Segmented } from '../ui';
import Logo from '../layout/Logo';

/**
 * TRANG GIỚI THIỆU (công khai), theo mẫu hướng A "Sổ gọi của quầy lễ tân".
 * Mọi hội viên trên trang là dữ liệu giả, viết sẵn; trang không gọi API.
 * Chữ nằm trong copy.js (landing.*). Đoạn bọc trong ** ** được in đậm.
 */

/** "**3 tuần** chưa đến" -> [<b>3 tuần</b>, " chưa đến"] */
const rich = (s) => s.split('**').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : part));


/** Ba thẻ gọi ở khung app mẫu phần đầu trang */
const HERO_CALLS = [
  { name: 'Mai Thu Lan', phone: '0903 418 270', score: 79, level: 'high', why: 'hero1Why', meta: 'hero1Meta' },
  { name: 'Trương Hữu Vinh', phone: '0918 552 064', score: 78, level: 'high', why: 'hero2Why', result: 'resNoAnswer', again: true },
  { name: 'Tạ Phương Thư', phone: '0937 106 815', score: 64, level: 'watch', why: 'hero3Why', meta: 'hero3Meta' },
];

/** Ba hội viên mẫu ở khu "Xem thử một hội viên" */
const CASES = [
  { key: 'drop', label: 'caseDrop', name: 'Mai Thu Lan', phone: '0903 418 270', score: 79, level: 'high',
    weeks: [3, 2, 3, 2, 3, 2, 2, 1, 1, 0, 0, 0], reasons: 3, script: 3 },
  { key: 'exp', label: 'caseExpiring', name: 'Tạ Phương Thư', phone: '0937 106 815', score: 64, level: 'watch',
    weeks: [2, 3, 2, 3, 2, 2, 3, 2, 3, 2, 2, 3], reasons: 3, script: 3 },
  { key: 'steady', label: 'caseSteady', name: 'Nguyễn Đức Anh', phone: '0912 640 381', score: 18, level: 'healthy',
    weeks: [3, 4, 3, 3, 4, 3, 3, 4, 3, 3, 3, 4], reasons: 3, script: 2 },
];
const WEEK_MAX = 4;

function ResultChips({ on }) {
  const { t } = usePrefs();
  return (
    <div className="chips">
      {['resTalked', 'resLater', 'resNoAnswer'].map((k) => (
        <span key={k} className={k === on ? 'chip is-on' : 'chip'}>{t(`landing.${k}`)}</span>
      ))}
    </div>
  );
}

/** Thẻ gọi mẫu: dùng CallCard chung, chỉ để xem, không bấm được */
function SampleCall({ name, phone, score, level, why, meta, result, again, quiet, flat }) {
  const { t } = usePrefs();
  return (
    <CallCard flat={flat} score={score} level={level} name={<span className="call-card-name">{name}</span>} phone={phone}
      why={rich(why)} meta={meta}
      action={(
        <span className={`btn btn-md lp-static ${quiet ? 'btn-secondary' : 'btn-primary'}`}>
          <Phone size={15} aria-hidden />{again ? t('landing.callAgain') : t('landing.call')}
        </span>
      )}>
      {result && <ResultChips on={result} />}
    </CallCard>
  );
}

function HeroApp() {
  const { t } = usePrefs();
  return (
    <div className="lp-app" role="img" aria-label={t('landing.appAria')}>
      <div className="lp-app-side" aria-hidden>
        <span className="lp-app-mark"><Logo size={24} markOnly /></span>
        <span className="is-on"><ListChecks size={16} /></span>
        <span><Users size={16} /></span>
        <span><Gift size={16} /></span>
      </div>
      <div className="lp-app-main" aria-hidden>
        <div className="lp-app-head">
          <span className="lp-app-title">{t('nav.outreach')}</span>
          <span className="lp-app-progress num">{t('landing.appProgress')}</span>
        </div>
        <div className="lp-progress"><i style={{ width: '27%' }} /></div>
        <div className="lp-seg">
          <span className="is-on">{t('level.high')} <span className="num subtle">45</span></span>
          <span>{t('level.watch')} <span className="num subtle">196</span></span>
        </div>
        {HERO_CALLS.map((c) => (
          <SampleCall key={c.name} {...c} why={t(`landing.${c.why}`)} meta={c.meta && t(`landing.${c.meta}`)} />
        ))}
      </div>
    </div>
  );
}

function MemberDemo() {
  const { t } = usePrefs();
  const [idx, setIdx] = useState(0);
  const tabs = useRef([]);
  const c = CASES[idx];
  const p = (k) => t(`landing.${c.key}${k}`);
  const weeks = t('landing.weeks').split(',');

  const select = (i, focus) => {
    setIdx(i);
    if (focus) tabs.current[i]?.focus();
  };
  const onKey = (e, i) => {
    const n = CASES.length;
    const next = { ArrowRight: (i + 1) % n, ArrowDown: (i + 1) % n, ArrowLeft: (i - 1 + n) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    select(next, true);
  };

  return (
    <>
      <div className="lp-tabs" role="tablist" aria-label={t('landing.demoTabs')}>
        {CASES.map((x, i) => (
          <button key={x.key} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`lp-tab-${x.key}`}
            aria-selected={i === idx} aria-controls="lp-demo-panel" tabIndex={i === idx ? 0 : -1}
            className="lp-tab" onClick={() => select(i, false)} onKeyDown={(e) => onKey(e, i)}>
            <i className={`lp-tab-dot bg-${x.level}`} aria-hidden />{t(`landing.${x.label}`)}
          </button>
        ))}
      </div>
      <div key={c.key} id="lp-demo-panel" className="lp-demo" role="tabpanel" aria-labelledby={`lp-tab-${c.key}`} tabIndex={0}>
        <div className="lp-panel">
          <SampleCall flat name={c.name} phone={c.phone} score={c.score} level={c.level}
            why={p('Why')} meta={p('Meta')} quiet={c.level === 'healthy'} />
          <div className="lp-panel-sec">
            <span className="lp-panel-title">{t('landing.demoWhy')}</span>
            <ul className={`lp-reasons bar-${c.level}`}>
              {Array.from({ length: c.reasons }, (_, i) => <li key={i}><span>{rich(p(`R${i + 1}`))}</span></li>)}
            </ul>
          </div>
          <div className="lp-panel-sec">
            <div className="lp-panel-row">
              <span className="lp-panel-title">{t('landing.demoChart')}</span>
              <span className="lp-label subtle">{t('landing.demoChartSub')}</span>
            </div>
            <div className="lp-chart" role="img" aria-label={t('landing.demoChartAria', { list: c.weeks.join(', ') })}>
              {c.weeks.map((v, i) => {
                const tone = v === 0 ? 'high' : (c.level === 'high' && i >= 7 ? 'watch' : 'accent');
                return (
                  <div key={i} aria-hidden>
                    <span className={v === 0 ? 'lp-label num lv-high' : 'lp-label num muted'}>{v}</span>
                    <b className={`bg-${tone}`} style={{ height: v === 0 ? 2 : (v / WEEK_MAX) * 76 }} />
                  </div>
                );
              })}
            </div>
            <div className="lp-chart-x lp-label subtle" aria-hidden>
              {weeks.map((w) => <span key={w}>{w}</span>)}
            </div>
          </div>
        </div>
        <div className="lp-panel">
          <span className="lp-panel-title">{t('landing.script')}</span>
          <ol className="lp-script">
            {Array.from({ length: c.script }, (_, i) => <li key={i}><span>{p(`S${i + 1}`)}</span></li>)}
          </ol>
          <div className="lp-panel-sec">
            <span className="lp-label muted">{t('landing.logResult')}</span>
            <ResultChips />
          </div>
        </div>
      </div>
    </>
  );
}

function LoginCta({ user, to, label }) {
  const { t } = usePrefs();
  return (
    <div className="lp-cta-block">
      <div className="lp-ctas">
        <Link to={to} className="btn btn-primary btn-lg"><LogIn size={16} aria-hidden />{label}</Link>
      </div>
      {!user && <p className="lp-note">{t('landing.noAccount')}</p>}
    </div>
  );
}

export default function Landing() {
  const { t, lang, setLang } = usePrefs();
  const { user } = useAuth();
  const loginTo = user ? homeFor(user) : '/login';
  // Đã đăng nhập: mọi nút đều ghi "Vào ứng dụng" thay vì "Đăng nhập"
  const loginLabel = user ? t('landing.openApp') : t('landing.login');
  const [creditsA, creditsB] = t('landing.credits').split('{link}');

  const morning = [1, 2, 3];
  const roles = [
    { Icon: LayoutDashboard, title: 'adminTitle', who: 'adminWho', items: ['admin1', 'admin2', 'admin3'] },
    { Icon: ListChecks, title: 'staffTitle', who: 'staffWho', items: ['staff1', 'staff2', 'staff3'] },
  ];

  return (
    <div className="lp">
      <header>
        <div className="lp-wrap lp-nav">
          <a href="#top" className="lp-brand" aria-label="Power Gym.AI"><Logo /></a>
          <nav className="lp-links" aria-label={t('landing.navAria')}>
            <a href="#buoi-sang">{t('landing.navMorning')}</a>
            <a href="#xem-thu">{t('landing.navDemo')}</a>
            <a href="#vai-tro">{t('landing.navRoles')}</a>
          </nav>
          <div className="lp-nav-right">
            <Segmented size="sm" label={t('common.language')} value={lang} onChange={setLang}
              options={[{ value: 'vi', label: 'VI' }, { value: 'en', label: 'EN' }]} />
            <Link to={loginTo} className="btn btn-secondary btn-md">{loginLabel}</Link>
          </div>
        </div>

        <div className="lp-wrap lp-hero" id="top">
          <div className="lp-hero-text">
            <h1 className="lp-h1">{t('landing.title')}</h1>
            <p className="lp-lead">{t('landing.lead')}</p>
            <div className="lp-cta-block">
              <div className="lp-ctas">
                <Link to={loginTo} className="btn btn-primary btn-lg">{loginLabel}</Link>
                <a href="#buoi-sang" className="btn btn-ghost btn-lg lp-ghost">{t('landing.ctaMorning')} <ArrowRight size={16} className="lp-arrow" aria-hidden /></a>
              </div>
              {!user && <p className="lp-note">{t('landing.noAccount')}</p>}
            </div>
          </div>
          <HeroApp />
        </div>
      </header>

      <main>
        <section className="lp-sec lp-sec-alt" id="buoi-sang" aria-labelledby="lp-h-morning">
          <div className="lp-wrap">
            <div className="lp-sec-head">
              <h2 className="lp-h2" id="lp-h-morning">{t('landing.morningTitle')}</h2>
              <p className="lp-p">{t('landing.morningLead')}</p>
            </div>
            <div className="lp-steps">
              {morning.map((n) => (
                <article key={n} className="lp-step">
                  <span className="lp-step-time num">{t(`landing.m${n}Time`)}</span>
                  <h3 className="lp-h3">{t(`landing.m${n}Title`)}</h3>
                  <p className="lp-p">{t(`landing.m${n}Text`)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-sec" id="xem-thu" aria-labelledby="lp-h-demo">
          <div className="lp-wrap">
            <div className="lp-sec-head">
              <h2 className="lp-h2" id="lp-h-demo">{t('landing.demoTitle')}</h2>
              <p className="lp-p">{t('landing.demoLead')}</p>
            </div>
            <MemberDemo />
          </div>
        </section>

        <section className="lp-sec lp-sec-alt" id="vai-tro" aria-labelledby="lp-h-roles">
          <div className="lp-wrap">
            <div className="lp-sec-head">
              <h2 className="lp-h2" id="lp-h-roles">{t('landing.rolesTitle')}</h2>
              <p className="lp-p">{t('landing.rolesLead')}</p>
            </div>
            <div className="lp-roles">
              {roles.map(({ Icon, title, who, items }, i) => (
                <article key={title} className="lp-role">
                  <div className="lp-role-who">
                    <span className="lp-role-badge"><Icon size={18} aria-hidden /></span>
                    <div><h3 className="lp-h3">{t(`landing.${title}`)}</h3><p className="lp-note">{t(`landing.${who}`)}</p></div>
                  </div>
                  <ul className="lp-checks">
                    {items.map((k) => <li key={k}><Check size={16} aria-hidden /><span>{rich(t(`landing.${k}`))}</span></li>)}
                  </ul>
                  {i === 0 ? (
                    <div className="lp-kpis" role="img" aria-label={t('landing.kpiAria')}>
                      <div aria-hidden><span className="lp-label muted">{t('level.high')}</span><span className="lp-kpi num lv-high">45</span></div>
                      <div aria-hidden><span className="lp-label muted">{t('level.watch')}</span><span className="lp-kpi num lv-watch">196</span></div>
                      <div aria-hidden><span className="lp-label muted">{t('landing.calledWeek')}</span><span className="lp-kpi num">38</span></div>
                    </div>
                  ) : (
                    <div className="lp-budget" role="img" aria-label={t('landing.budgetAria')}>
                      <div className="lp-budget-row" aria-hidden><span className="muted">{t('landing.budget')}</span><b className="num">{t('landing.budgetValue')}</b></div>
                      <div className="lp-progress" aria-hidden><i style={{ width: '37.5%' }} /></div>
                    </div>
                  )}
                </article>
              ))}
            </div>
            <figure className="lp-photo lp-roles-photo">
              <img src="/landing/phong-tap-may-chay.webp" width="1600" height="1067" loading="lazy" decoding="async" alt={t('landing.imgTreadmill')} />
            </figure>
          </div>
        </section>

        <section className="lp-sec" aria-labelledby="lp-h-close">
          <div className="lp-wrap lp-close">
            <div className="lp-close-text">
              <h2 className="lp-h2" id="lp-h-close">{t('landing.closeTitle')}</h2>
              <p className="lp-p">{t('landing.closeText')}</p>
              <LoginCta user={user} to={loginTo} label={loginLabel} />
            </div>
            <figure className="lp-photo lp-close-photo">
              <img src="/landing/gia-ta-nang-som.webp" width="1400" height="933" loading="lazy" decoding="async" alt={t('landing.imgDumbbells')} />
            </figure>
          </div>
        </section>
      </main>

      <footer className="lp-foot">
        <div className="lp-wrap">
          <div className="lp-foot-in">
            <div className="lp-foot-col"><Logo size={20} /><span className="lp-note">{t('landing.footTag')}</span></div>
            <span className="lp-foot-sp" />
            <div className="lp-foot-col">
              <span className="lp-label">{t('landing.footAbout')}</span>
              <a href="#buoi-sang">{t('landing.navMorning')}</a>
              <a href="#xem-thu">{t('landing.navDemo')}</a>
              <a href="#vai-tro">{t('landing.navRoles')}</a>
            </div>
            <div className="lp-foot-col">
              <span className="lp-label">{t('landing.footAccount')}</span>
              <Link to={loginTo}>{loginLabel}</Link>
            </div>
          </div>
          <div className="lp-foot-bottom">
            <span>{creditsA}<a href="https://www.pexels.com/license/" target="_blank" rel="noreferrer">{t('landing.creditsLink')}</a>{creditsB}</span>
            <span>{t('landing.copyright', { year: new Date().getFullYear() })}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
