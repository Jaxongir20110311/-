import {
  LayoutDashboard, ArrowLeftRight, PiggyBank, ChartPie, Wallet, CalendarDays, Sparkles, Calculator,
  ChartSpline, Trophy, History, Settings,
} from 'lucide-react';

export const NAV_SECTIONS = [
  {
    id: 'main',
    items: [
      { href: '/dashboard', key: 'nav.dashboard', icon: LayoutDashboard },
      { href: '/transactions', key: 'nav.transactions', icon: ArrowLeftRight },
      { href: '/savings', key: 'nav.savings', icon: PiggyBank },
      { href: '/analytics', key: 'nav.analytics', icon: ChartPie },
      { href: '/budgets', key: 'nav.budgets', icon: Wallet },
      { href: '/calendar', key: 'nav.calendar', icon: CalendarDays },
    ],
  },
  {
    id: 'tools',
    items: [
      { href: '/assistant', key: 'nav.assistant', icon: Sparkles },
      { href: '/calculator', key: 'nav.calculator', icon: Calculator },
      { href: '/simulator', key: 'nav.simulator', icon: ChartSpline },
    ],
  },
  {
    id: 'progress',
    items: [
      { href: '/achievements', key: 'nav.achievements', icon: Trophy },
      { href: '/activity', key: 'nav.activity', icon: History },
      { href: '/settings', key: 'nav.settings', icon: Settings },
    ],
  },
];

export const NAV_ITEMS = NAV_SECTIONS.flatMap((s) => s.items);
export const AUTH_ROUTES = ['/login', '/register'];

export function findNavItem(pathname) {
  return NAV_ITEMS.find((i) => pathname === i.href || pathname.startsWith(`${i.href}/`)) || null;
}
