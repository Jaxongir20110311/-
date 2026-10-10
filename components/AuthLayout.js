'use client';

import { ChartPie, PiggyBank, Sparkles, Wallet, Sun, Moon, ShieldAlert } from 'lucide-react';
import Logo from './Logo';
import { usePrefs } from '@/lib/prefs';
import { LANGUAGES } from '@/lib/i18n';

const FEATURES = [
  { icon: Wallet, key: 'auth.feature1' },
  { icon: PiggyBank, key: 'auth.feature2' },
  { icon: ChartPie, key: 'auth.feature3' },
  { icon: Sparkles, key: 'auth.feature4' },
];

export default function AuthLayout({ title, subtitle, children }) {
  const { t, prefs, setPrefs, resolvedTheme } = usePrefs();
  return (
    <div className="auth">
      <aside className="auth-brand">
        <Logo size={40} />
        <div className="auth-brand-body">
          <h1 className="auth-headline">{t('auth.headline')}</h1>
          <p className="auth-lead">{t('auth.lead')}</p>
          <ul className="auth-features">
            {FEATURES.map((f) => (
              <li key={f.key}>
                <span>
                  <f.icon size={18} />
                </span>
                {t(f.key)}
              </li>
            ))}
          </ul>
        </div>
        <div className="auth-preview" aria-hidden="true">
          <div className="auth-preview-card">
            <span className="muted small">{t('dash.totalBalance')}</span>
            <strong>8 450 000</strong>
            <svg viewBox="0 0 200 50" preserveAspectRatio="none">
              <path d="M0 40 C 30 38, 40 20, 70 26 S 120 10, 140 18 S 180 4, 200 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            </svg>
          </div>
        </div>
      </aside>

      <main className="auth-main">
        <div className="auth-toolbar">
          <div className="segmented segmented-sm" role="tablist" aria-label={t('settings.language')}>
            {LANGUAGES.map((l) => (
              <button key={l.id} type="button" role="tab" aria-selected={prefs.language === l.id} className={`segmented-item ${prefs.language === l.id ? 'active' : ''}`} onClick={() => setPrefs({ language: l.id })}>
                {l.short}
              </button>
            ))}
          </div>
          <button type="button" className="btn-icon topbar-btn" onClick={() => setPrefs({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })} aria-label={t('settings.toggleTheme')}>
            {resolvedTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
          </button>
        </div>
        <div className="auth-card">
          <div className="auth-card-logo">
            <Logo size={34} />
          </div>
          <h2 className="auth-title">{title}</h2>
          {subtitle && <p className="muted">{subtitle}</p>}
          <div className="alert alert-warning auth-notice">
            <ShieldAlert size={18} />
            <span>{t('auth.demoNotice')}</span>
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
