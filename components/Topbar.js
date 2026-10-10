'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Bell, Plus, Sun, Moon, Menu, Settings, LogOut, TriangleAlert, CalendarClock, Repeat, Trophy, BellOff, ShieldAlert } from 'lucide-react';
import { LogoMark } from './Logo';
import { usePrefs } from '@/lib/prefs';
import { useStore, useFormat } from '@/lib/store';
import { useUI } from '@/lib/ui';
import { computeBudgetOverview } from '@/lib/budgets';
import { upcomingOccurrences } from '@/lib/recurring';
import { addDays } from '@/lib/dates';
import { buildGameContext, evaluateQuests } from '@/lib/gamification';

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return { open, setOpen, ref };
}

function useNotifications() {
  const { data, today } = useStore();
  const { t } = usePrefs();
  const f = useFormat();
  return useMemo(() => {
    const items = [];
    const overview = computeBudgetOverview(data, today);
    for (const a of overview.alerts) {
      const name = a.scope === 'total' ? t('budget.overall') : t(`cat.${a.category}`);
      items.push({
        id: a.key,
        icon: a.threshold >= 100 ? ShieldAlert : TriangleAlert,
        tone: a.threshold >= 100 ? 'danger' : a.threshold >= 90 ? 'danger' : 'warning',
        title: t(a.threshold >= 100 ? 'alert.over' : 'alert.reached', { name, pct: Math.floor(a.pct) }),
        text: t('notif.remaining', { amount: f.money(a.status.remaining) }),
        href: '/budgets',
      });
    }
    const soon = addDays(today, 3);
    for (const p of data.plans.filter((x) => x.date >= today && x.date <= soon)) {
      items.push({
        id: `plan-${p.id}`,
        icon: CalendarClock,
        tone: 'info',
        title: t('notif.planSoon', { title: p.title }),
        text: `${f.money(p.amount)} · ${p.date === today ? t('common.today') : f.dateShort(p.date)}`,
        href: '/budgets',
      });
    }
    for (const o of upcomingOccurrences(data.recurring, addDays(today, 1), addDays(today, 2))) {
      items.push({
        id: `rec-${o.rule.id}-${o.date}`,
        icon: Repeat,
        tone: 'info',
        title: t('notif.recurringSoon', { title: o.rule.title }),
        text: `${o.rule.type === 'income' ? '+' : '−'}${f.money(o.rule.amount)} · ${f.dateShort(o.date)}`,
        href: '/transactions?tab=recurring',
      });
    }
    const quests = evaluateQuests(data, buildGameContext(data, today));
    const claimable = [...quests.daily, ...quests.weekly].filter((q) => q.done && !q.claimed).length;
    if (claimable) {
      items.push({ id: 'quests', icon: Trophy, tone: 'success', title: t('notif.quests', { count: claimable }), text: t('notif.questsText'), href: '/achievements' });
    }
    return items;
  }, [data, today, t, f]);
}

function NotificationsMenu() {
  const { t } = usePrefs();
  const { open, setOpen, ref } = usePopover();
  const items = useNotifications();
  return (
    <div className="popover-root" ref={ref}>
      <button
        type="button"
        className="btn-icon topbar-btn"
        onClick={() => setOpen((v) => !v)}
        aria-label={t('notif.title')}
        aria-expanded={open}
      >
        <Bell size={19} />
        {items.length > 0 && <span className="dot-badge">{items.length > 9 ? '9+' : items.length}</span>}
      </button>
      {open && (
        <div className="popover notif-popover" role="dialog" aria-label={t('notif.title')}>
          <div className="popover-header">
            <strong>{t('notif.title')}</strong>
            <span className="muted">{items.length}</span>
          </div>
          {items.length === 0 ? (
            <div className="popover-empty">
              <BellOff size={22} />
              <span>{t('notif.empty')}</span>
            </div>
          ) : (
            <ul className="notif-list">
              {items.map((n) => (
                <li key={n.id}>
                  <Link href={n.href} className={`notif-item tone-${n.tone}`} onClick={() => setOpen(false)}>
                    <span className="notif-icon">
                      <n.icon size={16} />
                    </span>
                    <span className="notif-text">
                      <span className="notif-title">{n.title}</span>
                      <span className="notif-sub">{n.text}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function ProfileMenu() {
  const { t } = usePrefs();
  const { profile, actions } = useStore();
  const { open, setOpen, ref } = usePopover();
  return (
    <div className="popover-root" ref={ref}>
      <button type="button" className="avatar-btn" onClick={() => setOpen((v) => !v)} aria-label={t('nav.profile')} aria-expanded={open}>
        <span className="avatar">{(profile?.name || '?').slice(0, 1).toUpperCase()}</span>
      </button>
      {open && (
        <div className="popover profile-popover">
          <div className="profile-head">
            <span className="avatar avatar-lg">{(profile?.name || '?').slice(0, 1).toUpperCase()}</span>
            <div>
              <div className="profile-name">{profile?.name}</div>
              <div className="muted small">{profile?.email || t('auth.demoProfile')}</div>
            </div>
          </div>
          <div className="profile-mode">{t('auth.localModeShort')}</div>
          <Link href="/settings" className="menu-item" onClick={() => setOpen(false)}>
            <Settings size={16} /> {t('nav.settings')}
          </Link>
          <button type="button" className="menu-item danger" onClick={actions.signOut}>
            <LogOut size={16} /> {t('auth.logout')}
          </button>
        </div>
      )}
    </div>
  );
}

export default function Topbar({ title, onMenu }) {
  const { t, setPrefs, resolvedTheme } = usePrefs();
  const { openTransaction } = useUI();
  const { today } = useStore();
  const f = useFormat();
  return (
    <header className="topbar">
      <div className="topbar-left">
        <button type="button" className="btn-icon topbar-btn mobile-only" onClick={onMenu} aria-label={t('nav.menu')}>
          <Menu size={20} />
        </button>
        <Link href="/dashboard" className="mobile-only topbar-logo" aria-label="MoneyFlow">
          <LogoMark size={30} />
        </Link>
        <div className="topbar-titles">
          <div className="topbar-title">{title}</div>
          <div className="topbar-date">
            {f.weekday(today)}, {f.date(today)}
          </div>
        </div>
      </div>
      <div className="topbar-right">
        <button
          type="button"
          className="btn-icon topbar-btn"
          onClick={() => setPrefs({ theme: resolvedTheme === 'dark' ? 'light' : 'dark' })}
          aria-label={t('settings.toggleTheme')}
          title={t('settings.toggleTheme')}
        >
          {resolvedTheme === 'dark' ? <Sun size={19} /> : <Moon size={19} />}
        </button>
        <NotificationsMenu />
        <button type="button" className="btn btn-primary desktop-only" onClick={() => openTransaction()}>
          <Plus size={17} /> {t('tx.addShort')}
        </button>
        <ProfileMenu />
      </div>
    </header>
  );
}
