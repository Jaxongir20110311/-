'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Sidebar, MobileDrawer, BottomNav } from './Navigation';
import Topbar from './Topbar';
import { LogoMark } from './Logo';
import { useStore } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { AUTH_ROUTES, findNavItem } from '@/lib/navigation';

function Splash() {
  return (
    <div className="splash" role="status" aria-label="MoneyFlow">
      <div className="splash-logo">
        <LogoMark size={56} />
      </div>
      <div className="splash-bar">
        <span />
      </div>
    </div>
  );
}

// Ilova qobig'i: kirishni tekshirish, navigatsiya va sahifa animatsiyasi
export default function AppShell({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const { status, profile, data } = useStore();
  const { t } = usePrefs();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const closeDrawer = useCallback(() => setDrawerOpen(false), []);

  const navItem = findNavItem(pathname);
  const isAuthRoute = AUTH_ROUTES.includes(pathname);
  const isAppRoute = !!navItem;
  const loggedIn = !!profile && !!data;

  useEffect(() => {
    if (status !== 'ready') return;
    if (isAppRoute && !loggedIn) router.replace('/login');
    if (isAuthRoute && loggedIn) router.replace('/dashboard');
  }, [status, isAppRoute, isAuthRoute, loggedIn, router]);

  useEffect(() => {
    const name = navItem ? t(navItem.key) : isAuthRoute ? t(pathname === '/login' ? 'auth.loginTitle' : 'auth.registerTitle') : null;
    document.title = name ? `${name} — MoneyFlow` : 'MoneyFlow';
  }, [navItem, isAuthRoute, pathname, t]);

  if (status === 'loading') return <Splash />;
  if ((isAppRoute && !loggedIn) || (isAuthRoute && loggedIn)) return <Splash />;
  if (!isAppRoute) return children;

  return (
    <div className="app">
      <Sidebar />
      <MobileDrawer open={drawerOpen} onClose={closeDrawer} />
      <div className="app-main">
        <Topbar title={t(navItem.key)} onMenu={() => setDrawerOpen(true)} />
        <main className="content" id="main">
          <div key={pathname} className="page-enter">
            {children}
          </div>
        </main>
      </div>
      <BottomNav onMenu={() => setDrawerOpen(true)} />
    </div>
  );
}
