'use client';

import { useId } from 'react';

// MoneyFlow logotipi: tangaga qarab ko'tarilayotgan "pul oqimi" to'lqini.
// Gradient ID'lari har bir nusxada noyob — yashirin (display:none) nusxa boshqalarini buzmasligi uchun.
export function LogoMark({ size = 36 }) {
  const uid = useId().replace(/:/g, '');
  const bg = `mf-bg-${uid}`;
  const shine = `mf-shine-${uid}`;
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true" className="logo-mark">
      <defs>
        <linearGradient id={bg} x1="4" y1="2" x2="38" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#34d399" />
          <stop offset="0.55" stopColor="#10b981" />
          <stop offset="1" stopColor="#0ea5e9" />
        </linearGradient>
        <linearGradient id={shine} x1="0" y1="0" x2="0" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ffffff" stopOpacity="0.35" />
          <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="12" fill={`url(#${bg})`} />
      <rect width="40" height="40" rx="12" fill={`url(#${shine})`} />
      <path
        d="M8 28.5c3.2 0 4.1-10 8-10s4.4 6.5 8 6.5 4.6-10.5 8.5-12"
        stroke="#ffffff"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32.5" cy="12.5" r="3.6" fill="#ffffff" />
      <circle cx="32.5" cy="12.5" r="1.4" fill="#10b981" />
    </svg>
  );
}

export default function Logo({ size = 36, showText = true }) {
  return (
    <span className="logo">
      <LogoMark size={size} />
      {showText && (
        <span className="logo-text">
          Money<span className="logo-accent">Flow</span>
        </span>
      )}
    </span>
  );
}
