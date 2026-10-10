'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo } from 'react';
import { LayoutDashboard, ArrowLeftRight, PiggyBank, Plus, Menu, X, Flame, LogOut } from 'lucide-react';
import Logo from './Logo';
import { NAV_SECTIONS } from '@/lib/navigation';
import { usePrefs } from '@/lib/prefs';
import { useStore } from '@/lib/store';
import { useUI } from '@/lib/ui';
import { buildGameContext, levelInfo, totalXP } from '@/lib/gamification';

function isActive(pathname, href) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavLinks({ onNavigate }) {
  const pathname = usePathname();
  const { t } = usePrefs();
  return (
    <nav className="nav" aria-label={t('nav.label')}>
      {NAV_SECTIONS.map((section) => (
        <div key={section.id} className="nav-section">
          <div className="nav-section-title">{t(`nav.section.${section.id}`)}</div>
          {section.items.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`nav-link ${active ? 'active' : ''}`}
                aria-current={active ? 'page' : undefined}
                title={t(item.key)}
                onClick={onNavigate}
              >
                <item.icon size={19} />
                <span className="nav-label">{t(item.key)}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function UserCard() {
  const { t } = usePrefs();
  const { data, profile, today } = useStore();
  const info = useMemo(() => {
    const ctx = buildGameContext(data, today);
    return { level: levelInfo(totalXP(data)), streak: ctx.streak };
  }, [data, today]);
  return (
    <Link href="/achievements" className="user-card" title={t('nav.achievements')}>
      <span className="avatar">{(profile?.name || '?').slice(0, 1).toUpperCase()}</span>
      <span className="user-card-info">
        <span className="user-card-name">{profile?.name}</span>
        <span className="user-card-meta">
          {t('game.levelShort', { level: info.level.level })}
          <span className="streak-chip">
            <Flame size={12} /> {info.streak}
          </span>
        </span>
        <span className="mini-progress">
          <span style={{ width: `${info.level.pct}%` }} />
        </span>
      </span>
    </Link>
  );
}

export function Sidebar() {
  return (
    <aside className="sidebar">
      <Link href="/dashboard" className="sidebar-logo" aria-label="MoneyFlow">
        <Logo size={34} />
      </Link>
      <NavLinks />
      <div className="sidebar-footer">
        <UserCard />
      </div>
    </aside>
  );
}

export function MobileDrawer({ open, onClose }) {
  const { t } = usePrefs();
  const { actions } = useStore();
  const pathname = usePathname();

  useEffect(() => {
    onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  return (
    <div className={`drawer-root ${open ? 'open' : ''}`} aria-hidden={!open}>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={t('nav.menu')}>
        <div className="drawer-header">
          <Logo size={32} />
          <button type="button" className="btn-icon" onClick={onClose} aria-label={t('common.close')}>
            <X size={20} />
          </button>
        </div>
        <UserCard />
        <NavLinks onNavigate={onClose} />
        <button type="button" className="nav-link logout-link" onClick={actions.signOut}>
          <LogOut size={19} />
          <span className="nav-label">{t('auth.logout')}</span>
        </button>
      </aside>
    </div>
  );
}

export function BottomNav({ onMenu }) {
  const pathname = usePathname();
  const { t } = usePrefs();
  const { openTransaction } = useUI();
  const tabs = [
    { href: '/dashboard', key: 'nav.dashboardShort', icon: LayoutDashboard },
    { href: '/transactions', key: 'nav.transactionsShort', icon: ArrowLeftRight },
  ];
  const tabs2 = [{ href: '/savings', key: 'nav.savingsShort', icon: PiggyBank }];
  const renderTab = (tab) => (
    <Link key={tab.href} href={tab.href} className={`bottom-tab ${isActive(pathname, tab.href) ? 'active' : ''}`}>
      <tab.icon size={21} />
      <span>{t(tab.key)}</span>
    </Link>
  );
  return (
    <nav className="bottom-nav" aria-label={t('nav.label')}>
      {tabs.map(renderTab)}
      <button type="button" className="bottom-fab" onClick={() => openTransaction()} aria-label={t('tx.addTitle')}>
        <Plus size={26} />
      </button>
      {tabs2.map(renderTab)}
      <button type="button" className="bottom-tab" onClick={onMenu}>
        <Menu size={21} />
        <span>{t('nav.more')}</span>
      </button>
    </nav>
  );
}
