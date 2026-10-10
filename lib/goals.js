// Jamg'arma maqsadlari: progress, sur'at va taxminiy erishish sanasi
import { addDays, diffDays } from './dates';
import { safeNumber } from './format';

const DAYS_IN_MONTH = 30.4375;

export function goalProgress(goal) {
  const target = Math.max(0, safeNumber(goal.target));
  const saved = Math.max(0, safeNumber(goal.saved));
  const pct = target > 0 ? Math.min(100, (saved / target) * 100) : 0;
  return { target, saved, pct, remaining: Math.max(0, target - saved), done: target > 0 && saved >= target };
}

// Tarixdagi qo'lda kiritilgan to'ldirishlar asosida kunlik sur'at (boshlang'ich summa hisobga olinmaydi)
export function goalDailyRate(goal, today) {
  const entries = (goal.history || []).filter((h) => h.kind === 'deposit' || h.kind === 'withdraw');
  if (!entries.length) return null;
  const first = entries.reduce((min, h) => (h.date < min ? h.date : min), entries[0].date);
  const span = diffDays(first, today);
  if (span < 7) return null;
  const net = entries.reduce((s, h) => s + (h.kind === 'deposit' ? h.amount : -h.amount), 0);
  return net > 0 ? net / span : 0;
}

export function goalForecast(goal, today) {
  const p = goalProgress(goal);
  const result = { ...p, etaDate: null, basis: null, requiredMonthly: null, requiredWeekly: null, onTrack: null, overdue: false, daysToDeadline: null };
  if (p.done) return result;

  if (goal.deadline) {
    const days = diffDays(today, goal.deadline);
    result.daysToDeadline = days;
    if (days < 0) result.overdue = true;
    else {
      // Muddat bir oydan (haftadan) qisqa bo'lsa, qolgan summa shu davrda to'planishi kerak
      const months = days / DAYS_IN_MONTH;
      result.requiredMonthly = months >= 1 ? p.remaining / months : p.remaining;
      result.requiredWeekly = days >= 7 ? p.remaining / (days / 7) : p.remaining;
    }
  }

  const plan = safeNumber(goal.monthlyPlan);
  let dailyRate = null;
  if (plan > 0) {
    dailyRate = plan / DAYS_IN_MONTH;
    result.basis = 'plan';
  } else {
    const r = goalDailyRate(goal, today);
    if (r && r > 0) {
      dailyRate = r;
      result.basis = 'history';
    }
  }

  if (dailyRate) {
    const daysNeeded = Math.ceil(p.remaining / dailyRate);
    if (daysNeeded < 365 * 50) result.etaDate = addDays(today, daysNeeded);
    if (goal.deadline && result.etaDate) result.onTrack = result.etaDate <= goal.deadline;
  }
  return result;
}

export function goalsSummary(goals) {
  let saved = 0;
  let target = 0;
  let completed = 0;
  for (const g of goals) {
    const p = goalProgress(g);
    saved += p.saved;
    target += p.target;
    if (p.done) completed += 1;
  }
  return { saved, target, completed, active: goals.length - completed, pct: target ? (saved / target) * 100 : 0 };
}

export const GOAL_COLORS = ['green', 'teal', 'blue', 'violet', 'pink', 'orange', 'yellow'];
export const GOAL_ICONS = [
  'Smartphone', 'Laptop', 'Bike', 'Plane', 'Gift', 'Car', 'House', 'GraduationCap',
  'Gamepad2', 'Camera', 'Headphones', 'Watch', 'Music', 'Target', 'PiggyBank', 'Gem',
];
