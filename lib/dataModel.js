// Yagona ma'lumotlar formati va uni tozalash (buzilgan qiymatlar grafik va hisob-kitoblarni buzmasligi uchun)
import { EXPENSE_CATEGORIES, fallbackCategory, isValidCategory, isValidMethod } from './categories';
import { CURRENCY_CODES } from './format';
import { isValidISODate } from './dates';
import { GOAL_COLORS, GOAL_ICONS } from './goals';
import { FREQUENCIES } from './recurring';
import { LIMITS } from './validation';
import { uid } from './storage';

export const DATA_VERSION = 1;
export const ACTIVITY_LIMIT = 500;

export function createEmptyData({ currency = 'UZS', startingBalance = 0 } = {}) {
  return {
    version: DATA_VERSION,
    settings: { currency, startingBalance, notifyBudget: true, notifyAchievements: true },
    transactions: [],
    goals: [],
    budgets: { period: 'month', total: 0, categories: {}, updatedAt: null },
    plans: [],
    recurring: [],
    activity: [],
    game: { claims: {}, achievements: {}, logDays: [], visits: {}, stats: { aiQuestions: 0 } },
    alerts: { shown: {} },
  };
}

const num = (v, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
const str = (v, max = 500) => (typeof v === 'string' ? v.slice(0, max) : '');
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const validAmount = (v) => Number.isFinite(Number(v)) && Number(v) > 0 && Number(v) <= LIMITS.maxAmount;

function cleanTransaction(t) {
  if (!isObj(t)) return null;
  const type = t.type === 'income' ? 'income' : t.type === 'expense' ? 'expense' : null;
  if (!type || !validAmount(t.amount) || !isValidISODate(t.date)) return null;
  return {
    id: str(t.id, 80) || uid('t_'),
    type,
    amount: Number(t.amount),
    title: str(t.title, LIMITS.titleMax).trim() || '—',
    category: isValidCategory(type, t.category) ? t.category : fallbackCategory(type),
    date: t.date,
    method: isValidMethod(t.method) ? t.method : 'other',
    note: str(t.note, LIMITS.noteMax),
    recurringId: t.recurringId ? str(t.recurringId, 80) : undefined,
    createdAt: num(t.createdAt, Date.now()),
    updatedAt: num(t.updatedAt, num(t.createdAt, Date.now())),
  };
}

function cleanGoal(g) {
  if (!isObj(g) || !validAmount(g.target)) return null;
  return {
    id: str(g.id, 80) || uid('g_'),
    name: str(g.name, LIMITS.goalNameMax).trim() || '—',
    target: Number(g.target),
    saved: Math.max(0, num(g.saved)),
    deadline: isValidISODate(g.deadline) ? g.deadline : null,
    monthlyPlan: Math.max(0, num(g.monthlyPlan)),
    icon: GOAL_ICONS.includes(g.icon) ? g.icon : 'Target',
    color: GOAL_COLORS.includes(g.color) ? g.color : 'green',
    image: typeof g.image === 'string' && g.image.startsWith('data:image/') ? g.image : null,
    history: Array.isArray(g.history)
      ? g.history
          .filter((h) => isObj(h) && ['initial', 'deposit', 'withdraw'].includes(h.kind) && isValidISODate(h.date) && Number(h.amount) >= 0)
          .map((h) => ({ id: str(h.id, 80) || uid('h_'), kind: h.kind, amount: Number(h.amount), date: h.date, note: str(h.note, 120) }))
      : [],
    createdAt: num(g.createdAt, Date.now()),
  };
}

function cleanPlan(p) {
  if (!isObj(p) || !validAmount(p.amount) || !isValidISODate(p.date)) return null;
  return {
    id: str(p.id, 80) || uid('pl_'),
    title: str(p.title, LIMITS.titleMax).trim() || '—',
    amount: Number(p.amount),
    date: p.date,
    category: isValidCategory('expense', p.category) ? p.category : 'other',
    createdAt: num(p.createdAt, Date.now()),
  };
}

function cleanRule(r) {
  if (!isObj(r)) return null;
  const type = r.type === 'income' ? 'income' : r.type === 'expense' ? 'expense' : null;
  if (!type || !validAmount(r.amount) || !FREQUENCIES.includes(r.frequency) || !isValidISODate(r.startDate)) return null;
  return {
    id: str(r.id, 80) || uid('r_'),
    type,
    amount: Number(r.amount),
    title: str(r.title, LIMITS.titleMax).trim() || '—',
    category: isValidCategory(type, r.category) ? r.category : fallbackCategory(type),
    method: isValidMethod(r.method) ? r.method : 'other',
    note: str(r.note, LIMITS.noteMax),
    frequency: r.frequency,
    startDate: r.startDate,
    nextDate: isValidISODate(r.nextDate) ? r.nextDate : r.startDate,
    dayOfMonth: Math.min(31, Math.max(1, Math.round(num(r.dayOfMonth, Number(r.startDate.slice(8)))))),
    active: r.active !== false,
    createdAt: num(r.createdAt, Date.now()),
  };
}

export function sanitizeData(raw) {
  const base = createEmptyData();
  if (!isObj(raw)) return base;
  const settings = isObj(raw.settings) ? raw.settings : {};
  const budgets = isObj(raw.budgets) ? raw.budgets : {};
  const game = isObj(raw.game) ? raw.game : {};
  const catLimits = {};
  if (isObj(budgets.categories)) {
    for (const c of EXPENSE_CATEGORIES) {
      const v = num(budgets.categories[c.id]);
      if (v > 0 && v <= LIMITS.maxAmount) catLimits[c.id] = v;
    }
  }
  const list = (arr, fn) => (Array.isArray(arr) ? arr.map(fn).filter(Boolean) : []);
  const strMap = (o) => (isObj(o) ? Object.fromEntries(Object.entries(o).filter(([, v]) => typeof v === 'string')) : {});

  return {
    version: DATA_VERSION,
    settings: {
      currency: CURRENCY_CODES.includes(settings.currency) ? settings.currency : 'UZS',
      startingBalance: Math.max(-LIMITS.maxAmount, Math.min(LIMITS.maxAmount, num(settings.startingBalance))),
      notifyBudget: settings.notifyBudget !== false,
      notifyAchievements: settings.notifyAchievements !== false,
    },
    transactions: list(raw.transactions, cleanTransaction),
    goals: list(raw.goals, cleanGoal),
    budgets: {
      period: budgets.period === 'week' ? 'week' : 'month',
      total: Math.max(0, Math.min(LIMITS.maxAmount, num(budgets.total))),
      categories: catLimits,
      updatedAt: budgets.updatedAt ? num(budgets.updatedAt) : null,
    },
    plans: list(raw.plans, cleanPlan),
    recurring: list(raw.recurring, cleanRule),
    activity: Array.isArray(raw.activity)
      ? raw.activity
          .filter((a) => isObj(a) && typeof a.type === 'string' && Number.isFinite(Number(a.ts)))
          .slice(0, ACTIVITY_LIMIT)
          .map((a) => ({ id: str(a.id, 80) || uid('a_'), ts: Number(a.ts), type: a.type, meta: isObj(a.meta) ? a.meta : {} }))
      : [],
    game: {
      claims: isObj(game.claims)
        ? Object.fromEntries(Object.entries(game.claims).filter(([, v]) => isObj(v) && Number.isFinite(Number(v.xp))))
        : {},
      achievements: isObj(game.achievements)
        ? Object.fromEntries(Object.entries(game.achievements).filter(([, v]) => Number.isFinite(Number(v))))
        : {},
      logDays: Array.isArray(game.logDays) ? [...new Set(game.logDays.filter(isValidISODate))].sort().slice(-800) : [],
      visits: strMap(game.visits),
      stats: { aiQuestions: Math.max(0, num(game.stats?.aiQuestions)) },
    },
    alerts: { shown: isObj(raw.alerts?.shown) ? raw.alerts.shown : {} },
  };
}
