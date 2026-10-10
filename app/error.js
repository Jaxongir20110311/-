'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { RotateCcw, LayoutDashboard, TriangleAlert } from 'lucide-react';
import { useT } from '@/lib/prefs';

// Sahifa ichidagi kutilmagan xatolar uchun — oq ekran o'rniga tushunarli xabar
export default function ErrorPage({ error, reset }) {
  const t = useT();
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="standalone-page inline">
      <div className="standalone-card">
        <span className="error-icon">
          <TriangleAlert size={28} />
        </span>
        <h1 className="standalone-title">{t('error.title')}</h1>
        <p className="muted">{t('error.text')}</p>
        {error?.digest && <code className="error-code">#{error.digest}</code>}
        <div className="standalone-actions">
          <button type="button" className="btn btn-primary" onClick={() => reset()}>
            <RotateCcw size={17} /> {t('error.retry')}
          </button>
          <Link href="/dashboard" className="btn btn-ghost">
            <LayoutDashboard size={17} /> {t('nf.home')}
          </Link>
        </div>
      </div>
    </div>
  );
}
