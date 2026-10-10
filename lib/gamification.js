// O'yin tizimi: XP, darajalar, kunlik/haftalik vazifalar, ketma-ket kunlar va yutuqlar.
// Mukofotlar faqat hisob yuritish odatini rag'batlantiradi — zarur xaridlardan voz kechishga undamaydi.
import {
  NotebookPen, Wallet, PiggyBank, CalendarCheck, HandCoins, Flame, Bot, Sparkles, ListChecks,
  Archive, Target, Mountain, Trophy, ShieldCheck, Rocket, CalendarRange, Crown,
} from 'lucide-react';
import { addDays, diffDays, monthKey, shiftMonthKey, startOfWeek, monthKeyToRange } from './dates';
import { goalProgress } from './goals';

export const DAILY_QUESTS = [
  { id: 'log', xp: 20, icon: NotebookPen, target: 1, progress: (c) => (c.logDays.has(c.today) ? 1 : 0), href: '/transactions' },
  { id: 'budget', xp: 10, icon: Wallet, target: 1, progress: (c) => (c.visits.budgets === c.today ? 1 : 0), href: '/budgets' },
  { id: 'goals', xp: 10, icon: PiggyBank, target: 1, progress: (c) => (c.visits.savings === c.today ? 1 : 0), href: '/savings' },
];

export const WEEKLY_QUESTS = [
  { id: 'plan', xp: 40, icon: CalendarCheck, target: 1, progress: (c) => (c.plannedThisWeek ? 1 : 0), href: '/budgets' },
  { id: 'deposit', xp: 40, icon: HandCoins, target: 1, progress: (c) => (c.depositsThisWeek > 0 ? 1 : 0), href: '/savings' },
  { id: 'consistency', xp: 60, icon: Flame, target: 5, progress: (c) => c.weekLogDays, href: '/transactions' },
  { id: 'ask', xp: 20, icon: Bot, target: 1, progress: (c) => ((c.visits.assistantQuestion || '') >= c.weekStart ? 1 : 0), href: '/assistant' },
];

export const ACHIEVEMENTS = [
  { id: 'first_tx', xp: 20, icon: Sparkles, target: 1, progress: (c) => c.txCount },
  { id: 'tx_25', xp: 50, icon: ListChecks, target: 25, progress: (c) => c.txCount },
  { id: 'tx_100', xp: 100, icon: Archive, target: 100, progress: (c) => c.txCount },
  { id: 'first_goal', xp: 30, icon: Target, target: 1, progress: (c) => c.goalCount },
  { id: 'halfway', xp: 50, icon: Mountain, target: 50, progress: (c) => Math.floor(c.maxGoalPct) },
  { id: 'goal_done', xp: 100, icon: Trophy, target: 1, progress: (c) => c.goalsDone },
  { id: 'budget_set', xp: 30, icon: Wallet, target: 1, progress: (c) => (c.hasBudget ? 1 : 0) },
  { id: 'streak_3', xp: 30, icon: Flame, target: 3, progress: (c) => c.bestStreak },
  { id: 'streak_7', xp: 70, icon: CalendarRange, target: 7, progress: (c) => c.bestStreak },
  { id: 'streak_30', xp: 200, icon: Crown, target: 30, progress: (c) => c.bestStreak },
  { id: 'in_budget', xp: 100, icon: ShieldCheck, target: 1, progress: (c) => (c.lastMonthInBudget ? 1 : 0) },
  { id: 'explorer', xp: 40, icon: Rocket, target: 2, progress: (c) => (c.visits.simulator ? 1 : 0) + (c.visits.calculator ? 1 : 0) },
  { id: 'curious', xp: 30, icon: Bot, target: 5, progress: (c) => c.stats.aiQuestions || 0 },
];

export function computeStreaks(logDays, today) {
  const sorted = [...logDays].sort();
  let best = 0;
  let run = 0;
  let prev = null;
  for (const d of sorted) {
    run = prev && diffDays(prev, d) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }
  // Joriy seriya: bugundan (yoki bugun hali belgilanmagan bo'lsa kechadan) orqaga
  let current = 0;
  let cursor = logDays.has(today) ? today : addDays(today, -1);
  while (logDays.has(cursor)) {
    current += 1;
    cursor = addDays(cursor, -1);
  }
  return { current, best, todayLogged: logDays.has(today) };
}

export function buildGameContext(data, today) {
  const game = data.game || {};
  const logDays = new Set(game.logDays || []);
  const weekStart = startOfWeek(today);
  const streaks = computeStreaks(logDays, today);

  let weekLogDays = 0;
  for (let i = 0; i < 7; i += 1) if (logDays.has(addDays(weekStart, i))) weekLogDays += 1;

  let depositsThisWeek = 0;
  let maxGoalPct = 0;
  let goalsDone = 0;
  for (const g of data.goals) {
    const p = goalProgress(g);
    maxGoalPct = Math.max(maxGoalPct, p.pct);
    if (p.done) goalsDone += 1;
    for (const h of g.history || []) if (h.kind === 'deposit' && h.date >= weekStart && h.date <= today) depositsThisWeek += 1;
  }

  const weekStartTs = new Date(`${weekStart}T00:00:00`).getTime();
  const plannedThisWeek =
    data.plans.some((p) => (p.createdAt || 0) >= weekStartTs) || (data.budgets.updatedAt || 0) >= weekStartTs;

  const prevKey = shiftMonthKey(monthKey(today), -1);
  const prevRange = monthKeyToRange(prevKey);
  const prevExpense = data.transactions
    .filter((t) => t.type === 'expense' && t.date >= prevRange.start && t.date <= prevRange.end)
    .reduce((s, t) => s + t.amount, 0);
  const lastMonthInBudget =
    data.budgets.period === 'month' && data.budgets.total > 0 && prevExpense > 0 && prevExpense <= data.budgets.total;

  const hasBudget = data.budgets.total > 0 || Object.values(data.budgets.categories || {}).some((v) => v > 0);

  return {
    today, weekStart, logDays, weekLogDays, depositsThisWeek, plannedThisWeek, lastMonthInBudget, hasBudget,
    maxGoalPct, goalsDone, goalCount: data.goals.length, txCount: data.transactions.length,
    visits: game.visits || {}, stats: game.stats || {}, streak: streaks.current, bestStreak: streaks.best,
    todayLogged: streaks.todayLogged,
  };
}

export function questKey(scope, id, ctx) {
  return scope === 'daily' ? `d:${ctx.today}:${id}` : `w:${ctx.weekStart}:${id}`;
}

export function evaluateQuests(data, ctx) {
  const claims = data.game?.claims || {};
  const map = (scope) => (q) => {
    const key = questKey(scope, q.id, ctx);
    const progress = Math.min(q.target, q.progress(ctx));
    return { ...q, scope, key, progress, done: progress >= q.target, claimed: !!claims[key] };
  };
  return { daily: DAILY_QUESTS.map(map('daily')), weekly: WEEKLY_QUESTS.map(map('weekly')) };
}

export function pendingAchievements(data, ctx) {
  const unlocked = data.game?.achievements || {};
  return ACHIEVEMENTS.filter((a) => !unlocked[a.id] && a.progress(ctx) >= a.target).map((a) => a.id);
}

export function totalXP(data) {
  const game = data.game || {};
  let xp = 0;
  for (const c of Object.values(game.claims || {})) xp += Number(c.xp) || 0;
  for (const a of ACHIEVEMENTS) if (game.achievements?.[a.id]) xp += a.xp;
  return xp;
}

export function xpForNextLevel(level) {
  return 100 + 50 * (level - 1);
}

export function levelInfo(xp) {
  let level = 1;
  let floor = 0;
  while (xp >= floor + xpForNextLevel(level)) {
    floor += xpForNextLevel(level);
    level += 1;
  }
  const need = xpForNextLevel(level);
  const into = xp - floor;
  return { level, xp, into, need, pct: (into / need) * 100, titleKey: `level.title.${Math.min(level, 7)}` };
}
