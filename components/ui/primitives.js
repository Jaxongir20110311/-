'use client';

// Kichik umumiy UI elementlari: sarlavha, maydon, segment tugmalar, progress, bo'sh holat, statistik karta
import { TrendingDown, TrendingUp, Minus } from 'lucide-react';
import { useT } from '@/lib/prefs';
import { useFormat } from '@/lib/store';

export function PageHeader({ title, subtitle, actions, eyebrow }) {
  return (
    <header className="page-header">
      <div className="page-header-text">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </header>
  );
}

export function Field({ label, error, hint, htmlFor, children, optional, className = '' }) {
  const t = useT();
  return (
    <div className={`field ${error ? 'has-error' : ''} ${className}`}>
      {label && (
        <label className="field-label" htmlFor={htmlFor}>
          {label}
          {optional && <span className="field-optional">{t('common.optional')}</span>}
        </label>
      )}
      {children}
      {error ? (
        <div className="field-error" role="alert">
          {t(error)}
        </div>
      ) : (
        hint && <div className="field-hint">{hint}</div>
      )}
    </div>
  );
}

export function Segmented({ options, value, onChange, size = 'md', ariaLabel, full = false }) {
  return (
    <div className={`segmented segmented-${size} ${full ? 'segmented-full' : ''}`} role="tablist" aria-label={ariaLabel}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          className={`segmented-item ${value === o.value ? 'active' : ''} ${o.tone ? `tone-${o.tone}` : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.icon && <o.icon size={15} />}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

export function ProgressBar({ value, level, color, size = 'md', label }) {
  const pct = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  return (
    <div
      className={`progress progress-${size} ${level ? `level-${level}` : ''}`}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <div className="progress-bar" style={{ width: `${pct}%`, ...(color ? { background: color } : {}) }} />
    </div>
  );
}

export function ProgressRing({ value, size = 120, stroke = 10, level, children }) {
  const pct = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className={`ring ${level ? `level-${level}` : ''}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} fill="none" />
        <circle
          className="ring-value"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring-content">{children}</div>
    </div>
  );
}

export function EmptyState({ icon: Icon, title, text, action, compact = false }) {
  return (
    <div className={`empty-state ${compact ? 'compact' : ''}`}>
      {Icon && (
        <div className="empty-icon">
          <Icon size={compact ? 22 : 28} />
        </div>
      )}
      <div className="empty-title">{title}</div>
      {text && <p className="empty-text">{text}</p>}
      {action && <div className="empty-action">{action}</div>}
    </div>
  );
}

// Oldingi davr bilan taqqoslash belgisi. goodWhenUp=false — xarajatlar uchun (o'sish yomon)
export function Delta({ value, goodWhenUp = true, suffix }) {
  const f = useFormat();
  const t = useT();
  if (value === null || value === undefined) return <span className="delta delta-neutral">{t('common.new')}</span>;
  const rounded = Math.round(value);
  if (rounded === 0) {
    return (
      <span className="delta delta-neutral">
        <Minus size={13} /> 0%{suffix ? ` ${suffix}` : ''}
      </span>
    );
  }
  const up = rounded > 0;
  const good = up === goodWhenUp;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span className={`delta ${good ? 'delta-good' : 'delta-bad'}`}>
      <Icon size={13} /> {f.pct(Math.min(Math.abs(rounded), 999))}
      {rounded > 999 ? '+' : ''}
      {suffix ? ` ${suffix}` : ''}
    </span>
  );
}

export function StatCard({ label, value, icon: Icon, tone = 'neutral', delta, footer, onClick }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag className={`card stat-card tone-${tone} ${onClick ? 'clickable' : ''}`} onClick={onClick} type={onClick ? 'button' : undefined}>
      <div className="stat-top">
        <span className="stat-label">{label}</span>
        {Icon && (
          <span className="stat-icon">
            <Icon size={18} />
          </span>
        )}
      </div>
      <div className="stat-value">{value}</div>
      {(delta || footer) && (
        <div className="stat-footer">
          {delta}
          {footer && <span className="muted">{footer}</span>}
        </div>
      )}
    </Tag>
  );
}

export function Badge({ children, tone = 'neutral', icon: Icon }) {
  return (
    <span className={`badge badge-${tone}`}>
      {Icon && <Icon size={12} />}
      {children}
    </span>
  );
}

export function Toggle({ checked, onChange, label, description, id }) {
  return (
    <label className="toggle-row" htmlFor={id}>
      <span className="toggle-text">
        <span className="toggle-label">{label}</span>
        {description && <span className="toggle-desc">{description}</span>}
      </span>
      <span className="toggle">
        <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="toggle-track" aria-hidden="true">
          <span className="toggle-thumb" />
        </span>
      </span>
    </label>
  );
}
