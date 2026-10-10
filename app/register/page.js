'use client';

import Link from 'next/link';
import { useState } from 'react';
import { UserPlus } from 'lucide-react';
import AuthLayout from '@/components/AuthLayout';
import { Field } from '@/components/ui/primitives';
import { useStore } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useToast } from '@/components/Toast';
import { CURRENCY_CODES, parseAmountInput } from '@/lib/format';
import { validateEmail, validateName } from '@/lib/validation';

export default function RegisterPage() {
  const { actions } = useStore();
  const { t } = usePrefs();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', currency: 'UZS', startingBalance: '', withDemo: false });
  const [errors, setErrors] = useState({});

  const set = (k, v) => {
    setForm((p) => ({ ...p, [k]: v }));
    setErrors((p) => ({ ...p, [k]: undefined }));
  };

  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    const n = validateName(form.name);
    if (n.error) errs.name = n.error;
    const m = validateEmail(form.email);
    if (m.error) errs.email = m.error;
    let balance = 0;
    if (form.startingBalance.trim()) {
      balance = parseAmountInput(form.startingBalance);
      if (!Number.isFinite(balance) || balance > 1e12) errs.startingBalance = 'err.amountInvalid';
    }
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const res = actions.signUp({ name: n.value, email: m.value, currency: form.currency, startingBalance: balance, withDemo: form.withDemo });
    if (!res.ok) {
      setErrors(res.errors || {});
      if (res.errors?.form) toast.error(t(res.errors.form));
      return;
    }
    toast.success(t('toast.registered', { name: res.profile.name }));
  };

  return (
    <AuthLayout title={t('auth.registerTitle')} subtitle={t('auth.registerSubtitle')}>
      <form className="form-grid" onSubmit={submit} noValidate>
        <Field label={t('auth.name')} error={errors.name} htmlFor="reg-name">
          <input id="reg-name" className="input" autoComplete="given-name" maxLength={40} value={form.name} onChange={(e) => set('name', e.target.value)} placeholder={t('auth.namePlaceholder')} />
        </Field>
        <Field label={t('auth.email')} error={errors.email} htmlFor="reg-email" hint={t('auth.emailHint')}>
          <input id="reg-email" type="email" className="input" autoComplete="email" maxLength={120} value={form.email} onChange={(e) => set('email', e.target.value)} placeholder="name@example.com" />
        </Field>
        <div className="form-row">
          <Field label={t('settings.currencyLabel')} htmlFor="reg-currency">
            <select id="reg-currency" className="input select" value={form.currency} onChange={(e) => set('currency', e.target.value)}>
              {CURRENCY_CODES.map((c) => (
                <option key={c} value={c}>
                  {t(`currency.${c}`)} ({c})
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('settings.startingBalance')} optional error={errors.startingBalance} htmlFor="reg-balance">
            <input id="reg-balance" className="input" inputMode="decimal" value={form.startingBalance} onChange={(e) => set('startingBalance', e.target.value)} placeholder="0" />
          </Field>
        </div>
        <label className="check-item">
          <input type="checkbox" checked={form.withDemo} onChange={(e) => set('withDemo', e.target.checked)} />
          <span>{t('auth.withDemo')}</span>
        </label>
        <p className="muted small">{t('auth.noPasswordRegister')}</p>
        <button type="submit" className="btn btn-primary btn-lg btn-block">
          <UserPlus size={18} /> {t('auth.register')}
        </button>
      </form>
      <p className="auth-switch">
        {t('auth.haveAccount')} <Link href="/login">{t('auth.loginLink')}</Link>
      </p>
    </AuthLayout>
  );
}
