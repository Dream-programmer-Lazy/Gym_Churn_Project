import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { m } from 'motion/react';
import { ArrowRight, Check, Gift, LayoutDashboard, ListChecks, LogIn, Phone, Users } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { usePrefs } from '../lib/prefs';
import { useAuth, homeFor } from '../lib/auth';
import { levelSolid, levelText } from '../lib/levelStyle';
import { cn } from '../lib/utils';
import { CallCard } from '../ui';
import Logo from '../layout/Logo';
import PublicHeader from '../layout/PublicHeader';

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

const EASE = [0.23, 1, 0.32, 1];
/** Hiện dần khi cuộn tới (một lần) */
const reveal = (i = 0) => ({
  initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.5, delay: i * 0.07, ease: EASE },
});
const H2 = 'text-3xl font-bold tracking-tight text-balance';
const H3 = 'text-base font-semibold';
const LEAD = 'mt-3 max-w-2xl text-base leading-relaxed text-muted';
const LABEL = 'text-[11px] font-semibold uppercase tracking-wider';
const WRAP = 'mx-auto max-w-6xl px-6';

function ResultChips({ on }) {
  const { t } = usePrefs();
  return (
    <div className="mt-1 flex flex-wrap gap-1.5">
      {['resTalked', 'resLater', 'resNoAnswer'].map((k) => (
        <span key={k} className={cn('rounded-full border px-2.5 py-0.5 text-xs font-medium',
          k === on ? 'border-primary/40 bg-primary-soft text-primary-text' : 'border-border text-muted')}>{t(`landing.${k}`)}</span>
      ))}
    </div>
  );
}

/** Thẻ gọi mẫu: dùng CallCard chung, chỉ để xem, không bấm được */
function SampleCall({ name, phone, score, level, why, meta, result, again, quiet, flat }) {
  const { t } = usePrefs();
  return (
    <CallCard flat={flat} score={score} level={level} name={<span className="font-semibold">{name}</span>} phone={phone}
      why={rich(why)} meta={meta}
      action={(
        <span className={cn(buttonVariants({ variant: quiet ? 'secondary' : 'primary' }), 'pointer-events-none')}>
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
    <m.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6, delay: 0.2, ease: EASE }}
      className="flex overflow-hidden rounded-2xl border border-border bg-background shadow-card" role="img" aria-label={t('landing.appAria')}>
      <div className="flex w-14 shrink-0 flex-col items-center gap-2 border-r border-border bg-surface py-4 text-subtle" aria-hidden>
        <span className="mb-2"><Logo size={24} markOnly /></span>
        <span className="grid size-9 place-items-center rounded-lg bg-primary-soft text-primary-text"><ListChecks size={16} /></span>
        <span className="grid size-9 place-items-center rounded-lg"><Users size={16} /></span>
        <span className="grid size-9 place-items-center rounded-lg"><Gift size={16} /></span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3 p-4" aria-hidden>
        <div className="flex items-baseline justify-between gap-3">
          <span className="font-semibold">{t('nav.outreach')}</span>
          <span className="tabular text-xs text-muted">{t('landing.appProgress')}</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
          <m.div className="h-full rounded-full bg-primary" initial={{ width: 0 }} animate={{ width: '27%' }} transition={{ duration: 1, delay: 0.6, ease: EASE }} />
        </div>
        <div className="inline-flex w-fit gap-0.5 rounded-lg border border-border bg-surface-3 p-0.5 text-xs font-medium">
          <span className="rounded-md bg-surface px-2.5 py-1 shadow-card">{t('level.high')} <span className="tabular text-subtle">45</span></span>
          <span className="px-2.5 py-1 text-muted">{t('level.watch')} <span className="tabular text-subtle">196</span></span>
        </div>
        {HERO_CALLS.map((c, i) => (
          <m.div key={c.name} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.45, delay: 0.45 + i * 0.1, ease: EASE }}>
            <SampleCall {...c} why={t(`landing.${c.why}`)} meta={c.meta && t(`landing.${c.meta}`)} />
          </m.div>
        ))}
      </div>
    </m.div>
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
  const panel = 'rounded-2xl border border-border bg-surface p-6 shadow-card';

  return (
    <>
      <div className="mt-8 inline-flex gap-1 rounded-xl border border-border bg-surface-3 p-1" role="tablist" aria-label={t('landing.demoTabs')}>
        {CASES.map((x, i) => (
          <button key={x.key} ref={(el) => { tabs.current[i] = el; }} type="button" role="tab" id={`lp-tab-${x.key}`}
            aria-selected={i === idx} aria-controls="lp-demo-panel" tabIndex={i === idx ? 0 : -1}
            className={cn('relative inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              i === idx ? 'text-foreground' : 'text-muted hover:text-foreground')}
            onClick={() => select(i, false)} onKeyDown={(e) => onKey(e, i)}>
            {i === idx && <m.span layoutId="lp-tab" className="absolute inset-0 rounded-lg bg-surface shadow-card" transition={{ type: 'spring', bounce: 0.15, duration: 0.45 }} />}
            <i className={cn('relative size-2 rounded-full', levelSolid(x.level))} aria-hidden />
            <span className="relative">{t(`landing.${x.label}`)}</span>
          </button>
        ))}
      </div>
      <m.div key={c.key} id="lp-demo-panel" role="tabpanel" aria-labelledby={`lp-tab-${c.key}`} tabIndex={0}
        initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: EASE }}
        className="mt-5 grid items-start gap-5 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className={panel}>
          <SampleCall flat name={c.name} phone={c.phone} score={c.score} level={c.level}
            why={p('Why')} meta={p('Meta')} quiet={c.level === 'healthy'} />
          <div className="mt-6 border-t border-border pt-5">
            <span className={cn(LABEL, 'text-subtle')}>{t('landing.demoWhy')}</span>
            <ul className="mt-3 flex flex-col gap-2.5">
              {Array.from({ length: c.reasons }, (_, i) => (
                <li key={i} className="flex gap-2.5 text-sm [&_b]:font-semibold">
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', levelSolid(c.level))} aria-hidden /><span>{rich(p(`R${i + 1}`))}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-6 border-t border-border pt-5">
            <div className="flex items-baseline justify-between gap-3">
              <span className={cn(LABEL, 'text-subtle')}>{t('landing.demoChart')}</span>
              <span className="text-xs text-subtle">{t('landing.demoChartSub')}</span>
            </div>
            <div className="mt-4 grid h-28 grid-cols-12 items-end gap-2" role="img" aria-label={t('landing.demoChartAria', { list: c.weeks.join(', ') })}>
              {c.weeks.map((v, i) => {
                const tone = v === 0 ? 'bg-high' : (c.level === 'high' && i >= 7 ? 'bg-watch' : 'bg-primary');
                return (
                  <div key={i} className="flex h-full flex-col items-center justify-end gap-1" aria-hidden>
                    <span className={cn('tabular text-[11px]', v === 0 ? 'font-semibold text-high-text' : 'text-muted')}>{v}</span>
                    <m.b className={cn('w-full rounded-t', tone)} initial={{ height: 0 }} animate={{ height: v === 0 ? 2 : (v / WEEK_MAX) * 76 }}
                      transition={{ duration: 0.5, delay: i * 0.03, ease: EASE }} />
                  </div>
                );
              })}
            </div>
            <div className="mt-1.5 grid grid-cols-12 gap-2 text-center text-[11px] text-subtle" aria-hidden>
              {weeks.map((w) => <span key={w}>{w}</span>)}
            </div>
          </div>
        </div>
        <div className={panel}>
          <span className={cn(LABEL, 'text-subtle')}>{t('landing.script')}</span>
          <ol className="mt-4 flex flex-col gap-4">
            {Array.from({ length: c.script }, (_, i) => (
              <li key={i} className="flex gap-3 text-sm leading-relaxed">
                <span className="tabular grid size-6 shrink-0 place-items-center rounded-full bg-primary-soft text-xs font-bold text-primary-text">{i + 1}</span>
                <span>{p(`S${i + 1}`)}</span>
              </li>
            ))}
          </ol>
          <div className="mt-6 border-t border-border pt-5">
            <span className="text-xs text-muted">{t('landing.logResult')}</span>
            <ResultChips />
          </div>
        </div>
      </m.div>
    </>
  );
}

function Photo({ src, width, height, alt, className }) {
  return (
    <figure className={cn('overflow-hidden rounded-2xl border border-border', className)}>
      <img src={src} width={width} height={height} loading="lazy" decoding="async" alt={alt} className="h-full w-full object-cover" />
    </figure>
  );
}

export default function Landing() {
  const { t } = usePrefs();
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
  const footLink = 'text-sm text-muted transition-colors hover:text-foreground';

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader brand={{ href: '#top' }} links={[
        { href: '#buoi-sang', label: t('landing.navMorning') },
        { href: '#xem-thu', label: t('landing.navDemo') },
        { href: '#vai-tro', label: t('landing.navRoles') },
        { to: '/', label: t('landing.navTry') },
      ]} />

      <header className={cn(WRAP, 'grid scroll-mt-20 items-center gap-12 pb-20 pt-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]')} id="top">
        <div>
          <m.h1 initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: EASE }}
            className="text-5xl font-extrabold leading-[1.08] tracking-tight text-balance">{t('landing.title')}</m.h1>
          <m.p initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.08, ease: EASE }}
            className="mt-6 max-w-xl text-lg leading-relaxed text-muted">{t('landing.lead')}</m.p>
          <m.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, delay: 0.16, ease: EASE }} className="mt-8">
            <div className="flex flex-wrap items-center gap-3">
              <Link to={loginTo} className={buttonVariants({ variant: 'primary', size: 'lg' })}>{loginLabel}</Link>
              <a href="#buoi-sang" className={cn(buttonVariants({ variant: 'ghost', size: 'lg' }), 'group')}>
                {t('landing.ctaMorning')} <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
              </a>
            </div>
            {!user && <p className="mt-3 text-[13px] text-subtle">{t('landing.noAccount')}</p>}
          </m.div>
        </div>
        <HeroApp />
      </header>

      <main>
        <section className="scroll-mt-16 border-y border-border bg-surface py-20" id="buoi-sang" aria-labelledby="lp-h-morning">
          <div className={WRAP}>
            <m.div {...reveal()}>
              <h2 className={H2} id="lp-h-morning">{t('landing.morningTitle')}</h2>
              <p className={LEAD}>{t('landing.morningLead')}</p>
            </m.div>
            <div className="relative mt-10 grid gap-5 md:grid-cols-3">
              <span className="absolute left-0 right-0 top-[19px] h-px bg-border max-md:hidden" aria-hidden />
              {morning.map((n, i) => (
                <m.article key={n} {...reveal(i)} className="relative">
                  <span className="tabular relative inline-flex h-10 items-center rounded-full border border-border bg-background px-4 text-sm font-bold text-primary-text">
                    {t(`landing.m${n}Time`)}
                  </span>
                  <h3 className={cn(H3, 'mt-4')}>{t(`landing.m${n}Title`)}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{t(`landing.m${n}Text`)}</p>
                </m.article>
              ))}
            </div>
          </div>
        </section>

        <section className="scroll-mt-16 py-20" id="xem-thu" aria-labelledby="lp-h-demo">
          <div className={WRAP}>
            <m.div {...reveal()}>
              <h2 className={H2} id="lp-h-demo">{t('landing.demoTitle')}</h2>
              <p className={LEAD}>{t('landing.demoLead')}</p>
            </m.div>
            <MemberDemo />
          </div>
        </section>

        <section className="scroll-mt-16 border-y border-border bg-surface py-20" id="vai-tro" aria-labelledby="lp-h-roles">
          <div className={WRAP}>
            <m.div {...reveal()}>
              <h2 className={H2} id="lp-h-roles">{t('landing.rolesTitle')}</h2>
              <p className={LEAD}>{t('landing.rolesLead')}</p>
            </m.div>
            <div className="mt-10 grid gap-5 md:grid-cols-2">
              {roles.map(({ Icon, title, who, items }, i) => (
                <m.article key={title} {...reveal(i)} className="flex flex-col gap-5 rounded-2xl border border-border bg-background p-6">
                  <div className="flex items-center gap-3.5">
                    <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground"><Icon size={20} aria-hidden /></span>
                    <div><h3 className={H3}>{t(`landing.${title}`)}</h3><p className="text-[13px] text-muted">{t(`landing.${who}`)}</p></div>
                  </div>
                  <ul className="flex flex-col gap-3">
                    {items.map((k) => (
                      <li key={k} className="flex gap-2.5 text-sm [&_b]:font-semibold">
                        <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-full bg-primary-soft text-primary-text"><Check size={12} strokeWidth={3} aria-hidden /></span>
                        <span>{rich(t(`landing.${k}`))}</span>
                      </li>
                    ))}
                  </ul>
                  {i === 0 ? (
                    <div className="mt-auto grid grid-cols-3 divide-x divide-border rounded-xl border border-border bg-surface" role="img" aria-label={t('landing.kpiAria')}>
                      {[[t('level.high'), 45, 'high'], [t('level.watch'), 196, 'watch'], [t('landing.calledWeek'), 38, null]].map(([l, v, lv]) => (
                        <div key={l} className="px-4 py-3" aria-hidden>
                          <div className="text-xs text-muted">{l}</div>
                          <div className={cn('tabular text-2xl font-bold tracking-tight', lv && levelText(lv))}>{v}</div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-auto rounded-xl border border-border bg-surface px-4 py-3.5" role="img" aria-label={t('landing.budgetAria')}>
                      <div className="flex items-baseline justify-between gap-3 text-sm" aria-hidden>
                        <span className="text-muted">{t('landing.budget')}</span><b className="tabular font-semibold">{t('landing.budgetValue')}</b>
                      </div>
                      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-surface-3" aria-hidden><div className="h-full w-[37.5%] rounded-full bg-primary" /></div>
                    </div>
                  )}
                </m.article>
              ))}
            </div>
            <m.div {...reveal(1)}>
              <Photo className="mt-8 aspect-[21/8]" src="/landing/phong-tap-may-chay.webp" width="1600" height="1067" alt={t('landing.imgTreadmill')} />
            </m.div>
          </div>
        </section>

        <section className="py-20" aria-labelledby="lp-h-close">
          <div className={cn(WRAP, 'grid items-center gap-12 lg:grid-cols-2')}>
            <m.div {...reveal()}>
              <h2 className={H2} id="lp-h-close">{t('landing.closeTitle')}</h2>
              <p className={LEAD}>{t('landing.closeText')}</p>
              <div className="mt-7">
                <Link to={loginTo} className={buttonVariants({ variant: 'primary', size: 'lg' })}><LogIn size={16} aria-hidden />{loginLabel}</Link>
                {!user && <p className="mt-3 text-[13px] text-subtle">{t('landing.noAccount')}</p>}
              </div>
            </m.div>
            <m.div {...reveal(1)}>
              <Photo className="aspect-[3/2]" src="/landing/gia-ta-nang-som.webp" width="1400" height="933" alt={t('landing.imgDumbbells')} />
            </m.div>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface">
        <div className={cn(WRAP, 'py-10')}>
          <div className="flex flex-wrap gap-10">
            <div className="flex max-w-xs flex-col gap-3"><Logo size={20} /><span className="text-[13px] text-muted">{t('landing.footTag')}</span></div>
            <div className="ml-auto flex flex-col gap-2">
              <span className={cn(LABEL, 'text-subtle')}>{t('landing.footAbout')}</span>
              <a href="#buoi-sang" className={footLink}>{t('landing.navMorning')}</a>
              <a href="#xem-thu" className={footLink}>{t('landing.navDemo')}</a>
              <a href="#vai-tro" className={footLink}>{t('landing.navRoles')}</a>
            </div>
            <div className="flex flex-col gap-2">
              <span className={cn(LABEL, 'text-subtle')}>{t('landing.footAccount')}</span>
              <Link to={loginTo} className={footLink}>{loginLabel}</Link>
            </div>
          </div>
          <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-border pt-5 text-xs text-subtle">
            <span>{creditsA}<a href="https://www.pexels.com/license/" target="_blank" rel="noreferrer" className="underline-offset-2 hover:underline">{t('landing.creditsLink')}</a>{creditsB}</span>
            <span>{t('landing.copyright', { year: new Date().getFullYear() })}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
