'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LogIn, Sparkles, ChevronRight, Mail } from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import { Field } from '@/components/ui/primitives';
import { useStore } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useToast } from '@/components/Toast';
import { listProfiles } from '@/lib/auth';
import { validateEmail } from '@/lib/validation';

export default function LoginPage() {
  const { actions } = useStore();
  const { t } = usePrefs();
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [error, setError] = useState(null);
  const [profiles, setProfiles] = useState([]);

  useEffect(() => {
    setProfiles(listProfiles());
  }, []);

  const submit = (e) => {
    e.preventDefault();
    const v = validateEmail(email);
    if (v.error) {
      setError(v.error);
      return;
    }
    const res = actions.signIn(v.value);
    if (!res.ok) setError(res.errors.email);
    else toast.success(t('toast.welcomeBack', { name: res.profile.name }));
  };

  const demo = () => {
    const res = actions.signInDemo();
    if (res.ok) toast.success(t('toast.demoOpened'));
    else toast.error(t('toast.storageError'));
  };

  return (
    <AuthLayout title={t('auth.loginTitle')} subtitle={t('auth.loginSubtitle')}>
      <button type="button" className="btn btn-primary btn-lg btn-block" onClick={demo}>
        <Sparkles size={18} /> {t('auth.openDemo')}
      </button>

      {profiles.length > 0 && (
        <div className="auth-profiles">
          <div className="muted small">{t('auth.localProfiles')}</div>
          {profiles.map((p) => (
            <button key={p.id} type="button" className="profile-pick" onClick={() => actions.signInProfile(p.id)}>
              <span className="avatar">{p.name.slice(0, 1).toUpperCase()}</span>
              <span className="profile-pick-info">
                <strong>{p.name}</strong>
                <span className="muted small">{p.isDemo ? t('auth.demoProfile') : p.email}</span>
              </span>
              <ChevronRight size={16} />
            </button>
          ))}
        </div>
      )}

      <div className="divider">
        <span>{t('auth.orEmail')}</span>
      </div>

      <form className="form-grid" onSubmit={submit} noValidate>
        <Field label={t('auth.email')} error={error} htmlFor="login-email" hint={t('auth.noPasswordHint')}>
          <div className="input-with-icon">
            <Mail size={16} />
            <input
              id="login-email"
              type="email"
              className="input"
              autoComplete="email"
              value={email}
              placeholder="name@example.com"
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
            />
          </div>
        </Field>
        <button type="submit" className="btn btn-ghost btn-block">
          <LogIn size={17} /> {t('auth.login')}
        </button>
      </form>

      <p className="auth-switch">
        {t('auth.noAccount')} <Link href="/register">{t('auth.registerLink')}</Link>
      </p>
    </AuthLayout>
  );
}
