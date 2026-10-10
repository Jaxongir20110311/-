'use client';

import Link from 'next/link';
import { Compass, LayoutDashboard } from 'lucide-react';
import Logo from '@/components/Logo';
import { useT } from '@/lib/prefs';

export default function NotFound() {
  const t = useT();
  return (
    <div className="standalone-page">
      <div className="standalone-card">
        <Logo size={36} />
        <div className="nf-code" aria-hidden="true">
          4<span className="nf-coin">0</span>4
        </div>
        <h1 className="standalone-title">{t('nf.title')}</h1>
        <p className="muted">{t('nf.text')}</p>
        <div className="standalone-actions">
          <Link href="/dashboard" className="btn btn-primary">
            <LayoutDashboard size={17} /> {t('nf.home')}
          </Link>
          <Link href="/transactions" className="btn btn-ghost">
            <Compass size={17} /> {t('nav.transactions')}
          </Link>
        </div>
      </div>
    </div>
  );
}
