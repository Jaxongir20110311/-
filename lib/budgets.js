// Byudjet holatini hisoblash va ogohlantirishlar (70% / 90% / 100%)
import { diffDays, endOfMonth, endOfWeek, startOfMonth, startOfWeek } from './dates';
import { safeNumber } from './format';
import { projectExpense } from './analytics';

export const THRESHOLDS = [70, 90, 100];

export function budgetRange(period, today) {
  if (period === 'week') return { start: startOfWeek(today), end: endOfWeek(today) };
  return { start: startOfMonth(today), end: endOfMonth(today) };
}

export function periodKey(period, today) {
  return period === 'week' ? `W${startOfWeek(today)}` : `M${today.slice(0, 7)}`;
}

export function levelFor(pct) {
  if (pct >= 100) return 'over';
  if (pct >= 90) return 'danger';
  if (pct >= 70) return 'warn';
  return 'ok';
}

export function crossedThreshold(pct) {
  for (let i = THRESHOLDS.length - 1; i >= 0; i -= 1) if (pct >= THRESHOLDS[i]) return THRESHOLDS[i];
  return 0;
}

export function budgetStatus(limit, spent) {
  const l = Math.max(0, safeNumber(limit));
  const s = Math.max(0, safeNumber(spent));
  const pct = l > 0 ? (s / l) * 100 : 0;
  return { limit: l, spent: s, remaining: l - s, pct, level: l > 0 ? levelFor(pct) : 'ok' };
}

export function computeBudgetOverview(data, today) {
  const budgets = data.budgets || {};
  const period = budgets.period === 'week' ? 'week' : 'month';
  const range = budgetRange(period, today);
  const daysTotal = diffDays(range.start, range.end) + 1;
  const daysElapsed = Math.min(daysTotal, diffDays(range.start, today) + 1);
  const daysLeft = Math.max(0, daysTotal - daysElapsed + 1); // bugun ham qoldi
  const key = periodKey(period, today);

  const spentByCat = {};
  let spentTotal = 0;
  for (const tx of data.transactions) {
    if (tx.type !== 'expense' || tx.date < range.start || tx.date > range.end) continue;
    spentByCat[tx.category] = (spentByCat[tx.category] || 0) + tx.amount;
    spentTotal += tx.amount;
  }

  const overall = safeNumber(budgets.total) > 0 ? budgetStatus(budgets.total, spentTotal) : null;
  const categories = Object.entries(budgets.categories || {})
    .filter(([, limit]) => safeNumber(limit) > 0)
    .map(([category, limit]) => ({ category, ...budgetStatus(limit, spentByCat[category] || 0) }))
    .sort((a, b) => b.pct - a.pct);

  const alerts = [];
  if (overall) {
    const th = crossedThreshold(overall.pct);
    if (th) alerts.push({ key: `${key}:total:${th}`, scope: 'total', threshold: th, pct: overall.pct, status: overall });
  }
  for (const c of categories) {
    const th = crossedThreshold(c.pct);
    if (th) alerts.push({ key: `${key}:${c.category}:${th}`, scope: 'category', category: c.category, threshold: th, pct: c.pct, status: c });
  }
  alerts.sort((a, b) => b.pct - a.pct);

  const forecast = projectExpense(data.transactions, data.recurring, range.start, range.end, today);
  const safeDaily = overall && overall.remaining > 0 ? overall.remaining / Math.max(daysLeft, 1) : 0;

  return {
    period, range, key, daysTotal, daysElapsed, daysLeft,
    spentTotal, spentByCat, overall, categories, alerts, forecast, safeDaily,
    hasBudget: !!overall || categories.length > 0,
  };
}
