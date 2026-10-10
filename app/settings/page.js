'use client';

import { useEffect, useState } from 'react';
import {
  User, Palette, Coins, Bell, Database, ShieldCheck, LogOut, Trash2, Download, Upload, RotateCcw, Eraser,
  Sun, Moon, Monitor, Save, Server, Lock,
} from 'lucide-react';
import { useStore, useFormat } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useUI } from '@/lib/ui';
import { useToast } from '@/components/Toast';
import { PageHeader, Field, Segmented, Toggle, Badge } from '@/components/ui/primitives';
import AmountInput from '@/components/ui/AmountInput';
import CsvImportModal from '@/components/CsvImportModal';
import { LANGUAGES } from '@/lib/i18n';
import { CURRENCY_CODES } from '@/lib/format';
import { transactionsToCSV, downloadTextFile } from '@/lib/csv';
import { storageUsageBytes } from '@/lib/storage';
import { findProfileByEmail } from '@/lib/auth';
import { validateEmail, validateName } from '@/lib/validation';

function Section({ icon: Icon, title, text, children }) {
  return (
    <section className="card settings-section">
      <div className="settings-head">
        <span className="settings-icon">
          <Icon size={18} />
        </span>
        <div>
          <h2 className="card-title">{title}</h2>
          {text && <p className="card-subtitle">{text}</p>}
        </div>
      </div>
      <div className="settings-body">{children}</div>
    </section>
  );
}

export default function SettingsPage() {
  const { data, profile, today, actions } = useStore();
  const { t, prefs, setPrefs } = usePrefs();
  const f = useFormat();
  const toast = useToast();
  const { confirm } = useUI();
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email || '');
  const [profileErrors, setProfileErrors] = useState({});
  const [balance, setBalance] = useState(String(data.settings.startingBalance));
  const [balanceError, setBalanceError] = useState(null);
  const [importOpen, setImportOpen] = useState(false);
  const usage = storageUsageBytes();

  useEffect(() => {
    setBalance(String(data.settings.startingBalance));
  }, [data.settings.startingBalance]);

  const saveProfile = (e) => {
    e.preventDefault();
    const errs = {};
    const n = validateName(name);
    if (n.error) errs.name = n.error;
    let mail = '';
    if (email.trim()) {
      const v = validateEmail(email);
      if (v.error) errs.email = v.error;
      else if (findProfileByEmail(v.value) && findProfileByEmail(v.value).id !== profile.id) errs.email = 'err.emailTaken';
      else mail = v.value;
    }
    setProfileErrors(errs);
    if (Object.keys(errs).length) return;
    const res = actions.updateProfileInfo(profile.id, { name: n.value, email: mail });
    if (res.ok) toast.success(t('toast.profileSaved'));
    else toast.error(t('toast.storageError'));
  };

  const saveBalance = () => {
    const res = actions.updateSettings({ startingBalance: balance });
    if (!res.ok) {
      setBalanceError(res.errors.startingBalance);
      return;
    }
    setBalanceError(null);
    toast.success(t('toast.settingsSaved'));
  };

  const exportAll = () => {
    if (!data.transactions.length) {
      toast.info(t('toast.nothingToExport'));
      return;
    }
    downloadTextFile(`moneyflow-${today}.csv`, transactionsToCSV([...data.transactions].sort((a, b) => (a.date < b.date ? -1 : 1))));
    actions.logExport(data.transactions.length);
    toast.success(t('toast.exported', { count: data.transactions.length }));
  };

  const resetDemo = async () => {
    const ok = await confirm({ title: t('settings.resetDemoTitle'), message: t('settings.resetDemoMessage'), confirmLabel: t('settings.resetDemo'), danger: true });
    if (ok && actions.resetToDemo().ok) toast.success(t('toast.demoReset'));
  };

  const clearAll = async () => {
    const ok = await confirm({ title: t('settings.clearTitle'), message: t('settings.clearMessage'), confirmLabel: t('settings.clear'), danger: true });
    if (ok && actions.clearAllData().ok) toast.success(t('toast.dataCleared'));
  };

  const deleteProfile = async () => {
    const ok = await confirm({ title: t('settings.deleteProfileTitle'), message: t('settings.deleteProfileMessage', { name: profile.name }), confirmLabel: t('settings.deleteProfile'), danger: true });
    if (ok) actions.deleteCurrentProfile(profile.id);
  };

  return (
    <div className="page">
      <PageHeader title={t('nav.settings')} subtitle={t('settings.subtitle')} />

      <div className="settings-grid">
        <Section icon={User} title={t('settings.profile')} text={profile.isDemo ? t('settings.demoProfileText') : t('settings.profileText')}>
          <form className="form-grid" onSubmit={saveProfile} noValidate>
            <div className="form-row">
              <Field label={t('auth.name')} error={profileErrors.name} htmlFor="set-name">
                <input id="set-name" className="input" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
              </Field>
              <Field label={t('auth.email')} optional={profile.isDemo} error={profileErrors.email} htmlFor="set-email">
                <input id="set-email" className="input" type="email" value={email} maxLength={120} onChange={(e) => setEmail(e.target.value)} />
              </Field>
            </div>
            <div className="btn-row">
              <button type="submit" className="btn btn-primary btn-sm">
                <Save size={15} /> {t('common.save')}
              </button>
              {profile.isDemo && <Badge tone="info">{t('auth.demoProfile')}</Badge>}
            </div>
          </form>
        </Section>

        <Section icon={Palette} title={t('settings.appearance')}>
          <Field label={t('settings.theme')}>
            <Segmented
              value={prefs.theme}
              onChange={(v) => setPrefs({ theme: v })}
              options={[
                { value: 'dark', label: t('settings.themeDark'), icon: Moon },
                { value: 'light', label: t('settings.themeLight'), icon: Sun },
                { value: 'system', label: t('settings.themeSystem'), icon: Monitor },
              ]}
            />
          </Field>
          <Field label={t('settings.language')}>
            <Segmented value={prefs.language} onChange={(v) => setPrefs({ language: v })} options={LANGUAGES.map((l) => ({ value: l.id, label: l.label }))} />
          </Field>
        </Section>

        <Section icon={Coins} title={t('settings.currency')} text={t('settings.currencyText')}>
          <Field label={t('settings.currencyLabel')} htmlFor="set-currency">
            <select
              id="set-currency"
              className="input select"
              value={data.settings.currency}
              onChange={(e) => {
                actions.updateSettings({ currency: e.target.value });
                toast.success(t('toast.currencyChanged', { currency: e.target.value }));
              }}
            >
              {CURRENCY_CODES.map((c) => (
                <option key={c} value={c}>
                  {t(`currency.${c}`)} ({c})
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('settings.startingBalance')} hint={t('settings.startingBalanceHint')} error={balanceError} htmlFor="set-balance">
            <div className="input-action">
              <AmountInput id="set-balance" value={balance} onChange={setBalance} allowNegative />
              <button type="button" className="btn btn-ghost" onClick={saveBalance}>
                <Save size={15} /> {t('common.save')}
              </button>
            </div>
          </Field>
          <p className="muted small">{t('settings.example', { amount: f.money(1250000) })}</p>
        </Section>

        <Section icon={Bell} title={t('settings.notifications')}>
          <Toggle
            id="notify-budget"
            checked={data.settings.notifyBudget}
            onChange={(v) => actions.updateSettings({ notifyBudget: v })}
            label={t('settings.notifyBudget')}
            description={t('settings.notifyBudgetText')}
          />
          <Toggle
            id="notify-ach"
            checked={data.settings.notifyAchievements}
            onChange={(v) => actions.updateSettings({ notifyAchievements: v })}
            label={t('settings.notifyAchievements')}
            description={t('settings.notifyAchievementsText')}
          />
        </Section>

        <Section icon={Database} title={t('settings.data')} text={t('settings.dataText', { size: f.number(usage / 1024, 1) })}>
          <div className="settings-actions">
            <button type="button" className="btn btn-ghost" onClick={exportAll}>
              <Download size={16} /> {t('csv.export')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setImportOpen(true)}>
              <Upload size={16} /> {t('csv.import')}
            </button>
            <button type="button" className="btn btn-ghost" onClick={resetDemo}>
              <RotateCcw size={16} /> {t('settings.resetDemo')}
            </button>
            <button type="button" className="btn btn-ghost btn-danger-text" onClick={clearAll}>
              <Eraser size={16} /> {t('settings.clear')}
            </button>
          </div>
        </Section>

        <Section icon={ShieldCheck} title={t('settings.security')} text={t('settings.securityText')}>
          <ul className="info-list">
            <li>
              <Lock size={15} /> {t('settings.sec1')}
            </li>
            <li>
              <Database size={15} /> {t('settings.sec2')}
            </li>
            <li>
              <ShieldCheck size={15} /> {t('settings.sec3')}
            </li>
            <li>
              <Server size={15} /> {t('settings.sec4')}
            </li>
          </ul>
        </Section>

        <Section icon={LogOut} title={t('settings.account')}>
          <div className="settings-actions">
            <button type="button" className="btn btn-ghost" onClick={actions.signOut}>
              <LogOut size={16} /> {t('auth.logout')}
            </button>
            <button type="button" className="btn btn-danger" onClick={deleteProfile}>
              <Trash2 size={16} /> {t('settings.deleteProfile')}
            </button>
          </div>
        </Section>
      </div>

      {importOpen && <CsvImportModal onClose={() => setImportOpen(false)} />}
    </div>
  );
}
