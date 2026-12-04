import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BarChart3, Check, Gift, ListChecks, ShieldCheck, Upload, UserCog, Users, Activity,
} from 'lucide-react';
import { usePrefs } from '../lib/prefs';
import { useAuth, homeFor } from '../lib/auth';
import { actionsFor, factorText } from '../lib/risk';
import { addOnMoney, fmtNum } from '../lib/format';
import { OutreachPill, RiskBadge, RiskScore, Segmented, Tag, ScoreTicks } from '../ui';
import Logo from '../layout/Logo';

/**
 * TRANG GIỚI THIỆU SẢN PHẨM (công khai)
 * Khu "Xem trước" dùng 3 hồ sơ mẫu có sẵn kết quả, cùng cách diễn giải với sản phẩm thật. Không gọi API.
 */
const CASES = [
  {
    key: 'drop', labelKey: 'landing.caseDrop', name: 'Nguyễn Minh Anh', level: 'high', score: 82,
    profile: { Age: 27, Contract_period: 6, Month_to_end_contract: 2, Lifetime: 4, total: 3.1, now: 1.2, addOn: 150 },
    factors: [
      { field: 'frequency_trend', state: 'down', value: 1.2, total: 3.1, mean: 1.8 },
      { field: 'Lifetime', state: 'low', value: 4 },
      { field: 'Avg_additional_charges_total', state: 'low', value: 150 },
    ],
    protective: [{ field: 'Contract_period', state: 'high', value: 6 }],
    offer: { d: 10, p: 6, v: 14 },
  },
  {
    key: 'expiring', labelKey: 'landing.caseExpiring', name: 'Trần Quốc Bảo', level: 'watch', score: 64,
    profile: { Age: 34, Contract_period: 1, Month_to_end_contract: 0, Lifetime: 2, total: 2.1, now: 2.0, addOn: 260 },
    factors: [
      { field: 'Month_to_end_contract', state: 'low', value: 0 },
      { field: 'Contract_period', state: 'low', value: 1 },
      { field: 'Lifetime', state: 'low', value: 2 },
    ],
    protective: [{ field: 'frequency_trend', state: 'stable_high', value: 2.0, total: 2.1, mean: 1.8 }],
    offer: { d: 10, p: 3, v: 14 },
  },
  {
    key: 'steady', labelKey: 'landing.caseSteady', name: 'Lê Thu Hà', level: 'healthy', score: 9,
    profile: { Age: 41, Contract_period: 12, Month_to_end_contract: 8, Lifetime: 26, total: 3.0, now: 3.4, addOn: 820 },
    factors: [],
    protective: [
      { field: 'frequency_trend', state: 'up', value: 3.4, total: 3.0, mean: 1.8 },
      { field: 'Lifetime', state: 'high', value: 26 },
      { field: 'Month_to_end_contract', state: 'high', value: 8 },
    ],
    offer: null,
  },
];

const HERO_ROWS = [
  { name: 'Nguyễn Minh Anh', phone: '0901 234 567', level: 'high', score: 82, factor: { field: 'frequency_trend', state: 'down', value: 1.2, total: 3.1 }, status: 'none' },
  { name: 'Phạm Gia Huy', phone: '0912 845 120', level: 'high', score: 76, factor: { field: 'Month_to_end_contract', state: 'low', value: 1 }, status: 'contacted' },
  { name: 'Trần Quốc Bảo', phone: '0938 112 406', level: 'watch', score: 64, factor: { field: 'Month_to_end_contract', state: 'low', value: 0 }, status: 'scheduled' },
  { name: 'Đỗ Khánh Linh', phone: '0977 301 559', level: 'watch', score: 55, factor: { field: 'Lifetime', state: 'low', value: 2 }, status: 'none' },
];

function HeroProduct() {
  const { t, lang } = usePrefs();
  return (
    <div className="lp-frame" aria-label={t('landing.heroCaption')}>
      <div className="lp-frame-bar">
        <span className="lp-frame-title"><ListChecks size={14} aria-hidden /> {t('nav.outreach')}</span>
        <Tag>{t('common.sample')}</Tag>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>{t('outreachPage.colMember')}</th>
              <th>{t('outreachPage.colRisk')}</th>
              <th className="lp-hide-sm">{t('outreachPage.colReason')}</th>
              <th>{t('outreachPage.colStatus')}</th>
            </tr>
          </thead>
          <tbody>
            {HERO_ROWS.map((r) => (
              <tr key={r.name}>
                <td><div className="cell-name">{r.name}</div><div className="cell-sub num">{r.phone}</div></td>
                <td><div className="row" style={{ gap: 10 }}><RiskBadge level={r.level} size="sm" /><RiskScore score={r.score} level={r.level} /></div></td>
                <td className="cell-reason lp-hide-sm">{factorText(r.factor, 'vn', t, lang)}</td>
                <td><OutreachPill status={r.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Sandbox() {
  const { t, lang } = usePrefs();
  const [key, setKey] = useState('drop');
  const c = CASES.find((x) => x.key === key);
  const p = c.profile;
  const actions = actionsFor(c.level, c.factors, t);
  const metric = (label, value) => (
    <div className="lp-metric"><span className="lp-metric-label">{label}</span><span className="lp-metric-value num">{value}</span></div>
  );

  return (
    <div className="lp-sandbox">
      <div className="lp-sandbox-tabs">
        <Segmented label={t('landing.previewTitle')} value={key} onChange={setKey}
          options={CASES.map((x) => ({ value: x.key, label: t(x.labelKey) }))} />
      </div>
      <div className="lp-sandbox-body">
        <div className="lp-profile">
          <div className="section-label">{t('landing.profile')}</div>
          <div className="lp-profile-name">{c.name}</div>
          <div className="lp-metrics">
            {metric(t('field.age'), t('common.years', { n: p.Age }))}
            {metric(t('field.plan'), t('common.months', { n: p.Contract_period }))}
            {metric(t('field.monthsLeft'), t('common.months', { n: p.Month_to_end_contract }))}
            {metric(t('field.memberFor'), t('common.months', { n: p.Lifetime }))}
            {metric(t('field.freqTotal'), t('common.perWeek', { n: fmtNum(p.total, lang) }))}
            {metric(t('field.freqNow'), t('common.perWeek', { n: fmtNum(p.now, lang) }))}
            {metric(t('field.addOn'), addOnMoney(p.addOn, 'vn', lang))}
          </div>
        </div>

        <div className="lp-result" aria-live="polite">
          <div className="lp-result-head">
            <div>
              <div className="section-label">{t('level.title')}</div>
              <div className="row" style={{ gap: 12 }}>
                <span className="lp-score num">{c.score}%</span>
                <RiskBadge level={c.level} />
              </div>
            </div>
            <div className="lp-scale" title={t('level.scoreHint')}>
              <div className="score-scale"><div className={`score-scale-fill fill-${c.level}`} style={{ width: `${c.score}%` }} /></div>
              <ScoreTicks />
            </div>
          </div>

          {c.factors.length > 0 && (
            <div>
              <div className="section-label">{t('landing.reasons')}</div>
              <ul className="reason-list">
                {c.factors.map((f) => (
                  <li key={f.field} className="reason"><span className={`reason-marker marker-${c.level}`} />{factorText(f, 'vn', t, lang)}</li>
                ))}
              </ul>
            </div>
          )}
          {c.protective.length > 0 && (
            <div>
              <div className="section-label">{t('landing.strengths')}</div>
              <ul className="reason-list">
                {c.protective.map((f) => (
                  <li key={f.field} className="reason"><span className="reason-marker marker-healthy" />{factorText(f, 'vn', t, lang)}</li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <div className="section-label">{t('landing.actions')}</div>
            <ol className="action-list">{actions.map((a) => <li key={a}>{a}</li>)}</ol>
          </div>
          <div className="lp-offer">
            <Gift size={16} aria-hidden />
            <div>
              <div className="lp-offer-title">{t('landing.suggestedOffer')}</div>
              <div className="muted">{c.offer ? t('landing.offerLine', c.offer) : t('landing.noOffer')}</div>
            </div>
          </div>
        </div>
      </div>
      <p className="lp-note">{t('landing.previewNote')}</p>
    </div>
  );
}

export default function Landing() {
  const { t, lang, setLang } = usePrefs();
  const { user } = useAuth();
  const loginTo = user ? homeFor(user) : '/login';
  // Đã đăng nhập: mọi nút đều ghi "Vào ứng dụng" thay vì "Đăng nhập"
  const loginLabel = user ? t('landing.openApp') : t('landing.ctaLogin');

  const how = [
    { Icon: Upload, title: 'landing.how1Title', text: 'landing.how1Text' },
    { Icon: Activity, title: 'landing.how2Title', text: 'landing.how2Text' },
    { Icon: ListChecks, title: 'landing.how3Title', text: 'landing.how3Text' },
  ];
  const features = [
    { Icon: ShieldCheck, title: 'landing.f1Title', text: 'landing.f1Text' },
    { Icon: ListChecks, title: 'landing.f2Title', text: 'landing.f2Text' },
    { Icon: Gift, title: 'landing.f3Title', text: 'landing.f3Text' },
    { Icon: BarChart3, title: 'landing.f4Title', text: 'landing.f4Text' },
  ];
  const roles = [
    { Icon: UserCog, title: 'landing.roleAdminTitle', items: ['landing.roleAdmin1', 'landing.roleAdmin2', 'landing.roleAdmin3', 'landing.roleAdmin4'] },
    { Icon: Users, title: 'landing.roleStaffTitle', items: ['landing.roleStaff1', 'landing.roleStaff2', 'landing.roleStaff3', 'landing.roleStaff4'] },
  ];

  return (
    <div className="lp">
      <header className="lp-nav">
        <div className="lp-container lp-nav-inner">
          <a href="#top" aria-label="Power Gym.AI"><Logo /></a>
          <nav className="lp-links" aria-label="Power Gym.AI">
            <a href="#how">{t('landing.navHow')}</a>
            <a href="#features">{t('landing.navFeatures')}</a>
            <a href="#preview">{t('landing.navPreview')}</a>
            <a href="#roles">{t('landing.navRoles')}</a>
          </nav>
          <div className="lp-nav-right">
            <Segmented size="sm" label={t('common.language')} value={lang} onChange={setLang}
              options={[{ value: 'vi', label: 'VI' }, { value: 'en', label: 'EN' }]} />
            <Link to={loginTo} className="btn btn-secondary btn-sm">{user ? t('landing.openApp') : t('landing.login')}</Link>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="lp-hero">
          <div className="lp-container">
            <p className="lp-eyebrow">{t('landing.eyebrow')}</p>
            <h1 className="lp-title">{t('landing.title')}</h1>
            <p className="lp-lead">{t('landing.lead')}</p>
            <div className="lp-cta">
              <a href="#preview" className="btn btn-primary btn-lg">{t('landing.ctaPreview')} <ArrowRight size={16} aria-hidden /></a>
              <Link to={loginTo} className="btn btn-secondary btn-lg">{loginLabel}</Link>
            </div>
            <HeroProduct />
          </div>
        </section>

        <section className="lp-section" id="how">
          <div className="lp-container">
            <h2 className="lp-h2">{t('landing.howTitle')}</h2>
            <p className="lp-sub">{t('landing.howLead')}</p>
            <ol className="lp-steps">
              {how.map(({ Icon, title, text }, i) => (
                <li key={title} className="lp-step">
                  <div className="lp-step-head"><span className="lp-step-num num">0{i + 1}</span><Icon size={18} aria-hidden /></div>
                  <h3 className="lp-h3">{t(title)}</h3>
                  <p className="muted">{t(text)}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="lp-section" id="features">
          <div className="lp-container">
            <h2 className="lp-h2">{t('landing.featuresTitle')}</h2>
            <div className="lp-features">
              {features.map(({ Icon, title, text }) => (
                <div key={title} className="lp-feature">
                  <Icon size={18} className="lp-feature-icon" aria-hidden />
                  <h3 className="lp-h3">{t(title)}</h3>
                  <p className="muted">{t(text)}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-section" id="preview">
          <div className="lp-container">
            <p className="lp-eyebrow">{t('landing.previewEyebrow')}</p>
            <h2 className="lp-h2">{t('landing.previewTitle')}</h2>
            <p className="lp-sub">{t('landing.previewLead')}</p>
            <Sandbox />
          </div>
        </section>

        <section className="lp-section" id="roles">
          <div className="lp-container">
            <h2 className="lp-h2">{t('landing.rolesTitle')}</h2>
            <div className="lp-roles">
              {roles.map(({ Icon, title, items }) => (
                <div key={title} className="lp-role">
                  <div className="lp-role-head"><Icon size={18} aria-hidden /><h3 className="lp-h3">{t(title)}</h3></div>
                  <ul className="lp-checks">
                    {items.map((k) => <li key={k}><Check size={15} aria-hidden />{t(k)}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="lp-section lp-final">
          <div className="lp-container lp-final-inner">
            <div>
              <h2 className="lp-h2">{t('landing.ctaTitle')}</h2>
              <p className="lp-sub">{t('landing.ctaText')}</p>
            </div>
            <Link to={loginTo} className="btn btn-primary btn-lg">{loginLabel} <ArrowRight size={16} aria-hidden /></Link>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-container lp-footer-inner">
          <Logo size={18} />
          <span className="subtle">{t('landing.footer')}</span>
        </div>
      </footer>
    </div>
  );
}
