import { Manrope } from 'next/font/google';
import Providers from '@/components/Providers';
import AppShell from '@/components/AppShell';
import { THEME_BOOTSTRAP_SCRIPT } from '@/lib/prefs';
import './globals.css';

const manrope = Manrope({
  subsets: ['latin', 'cyrillic'],
  display: 'swap',
  variable: '--font-sans',
});

export const metadata = {
  title: 'MoneyFlow',
  description: "MoneyFlow — shaxsiy moliya: daromad va xarajatlar, byudjet, jamg'arma maqsadlari va analitika.",
  applicationName: 'MoneyFlow',
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#070d1c' },
    { media: '(prefers-color-scheme: light)', color: '#f3f6fb' },
  ],
};

export default function RootLayout({ children }) {
  return (
    <html lang="ru" data-theme="dark" suppressHydrationWarning className={manrope.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP_SCRIPT }} />
      </head>
      <body>
        <Providers>
          <AppShell>{children}</AppShell>
        </Providers>
      </body>
    </html>
  );
}
