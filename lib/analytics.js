// Moliyaviy hisob-kitoblar. Barcha funksiyalar sof (pure) — faqat foydalanuvchi ma'lumotlaridan hisoblaydi.
import {
  addDays, diffDays, eachDay, monthKey, monthKeyToRange, shiftMonthKey, startOfWeek, startOfMonth,
} from './dates';
import { safeNumber } from './format';
import { upcomingOccurrences } from './recurring';

export const PERIODS = ['week', 'month', 'quarter', 'year'];
const PERIOD_DAYS = { week: 7, month: 30, quarter: 90, year: 365 };

export function inRange(tx, start, end) {
  return tx.date >= start && tx.date <= end;
}

export function filterRange(txs, start, end) {
  return txs.filter((tx) => inRange(tx, start, end));
}

export function sumType(txs, type) {
  let total = 0;
  for (const tx of txs) if (tx.type === type) total += safeNumber(tx.amount);
  return total;
}

export function totals(txs) {
  const income = sumType(txs, 'income');
  const expense = sumType(txs, 'expense');
  return { income, expense, net: income - expense, count: txs.length };
}

export function totalsInRange(txs, start, end) {
  return totals(filterRange(txs, start, end));
}

export function pctChange(current, previous) {
  if (!previous) return current ? null : 0;
  return ((current - previous) / Math.abs(previous)) * 100;
}

// Davr: oxirgi N kun (bugun ham kiradi)
export function getPeriodRange(period, today) {
  const days = PERIOD_DAYS[period] || 30;
  return { start: addDays(today, -(days - 1)), end: today, days };
}

export function previousRange({ start, end }) {
  const len = diffDays(start, end) + 1;
  return { start: addDays(start, -len), end: addDays(start, -1), days: len };
}

export function currentBalance(txs, startingBalance, today) {
  let b = safeNumber(startingBalance);
  for (const tx of txs) {
    if (tx.date > today) continue;
    b += tx.type === 'income' ? safeNumber(tx.amount) : -safeNumber(tx.amount);
  }
  return b;
}

export function balanceBefore(txs, startingBalance, date) {
  let b = safeNumber(startingBalance);
  for (const tx of txs) {
    if (tx.date >= date) continue;
    b += tx.type === 'income' ? safeNumber(tx.amount) : -safeNumber(tx.amount);
  }
  return b;
}

function netByDate(txs) {
  const map = new Map();
  for (const tx of txs) {
    const cur = map.get(tx.date) || { income: 0, expense: 0 };
    if (tx.type === 'income') cur.income += safeNumber(tx.amount);
    else cur.expense += safeNumber(tx.amount);
    map.set(tx.date, cur);
  }
  return map;
}

export function dailySeries(txs, startingBalance, start, end) {
  const byDate = netByDate(filterRange(txs, start, end));
  let balance = balanceBefore(txs, startingBalance, start);
  return eachDay(start, end).map((date) => {
    const d = byDate.get(date) || { income: 0, expense: 0 };
    balance += d.income - d.expense;
    return { key: date, date, income: d.income, expense: d.expense, net: d.income - d.expense, balance };
  });
}

export function monthlySeries(txs, startingBalance, endMonthKey, count) {
  const keys = [];
  for (let i = count - 1; i >= 0; i -= 1) keys.push(shiftMonthKey(endMonthKey, -i));
  let balance = balanceBefore(txs, startingBalance, `${keys[0]}-01`);
  return keys.map((key) => {
    const { start, end } = monthKeyToRange(key);
    const t = totalsInRange(txs, start, end);
    balance += t.net;
    return { key, date: start, start, end, income: t.income, expense: t.expense, net: t.net, balance };
  });
}

// Daromad/xarajat ustunlari uchun guruhlash: kun, hafta yoki oy
export function bucketSeries(txs, start, end, bucket) {
  const inside = filterRange(txs, start, end);
  const buckets = new Map();
  const keyOf = (date) => (bucket === 'month' ? monthKey(date) : bucket === 'week' ? startOfWeek(date) : date);
  // bo'sh oraliqlar ham ko'rinsin
  for (const date of eachDay(start, end)) {
    const k = keyOf(date);
    if (!buckets.has(k)) buckets.set(k, { key: k, date: bucket === 'month' ? `${k}-01` : k, income: 0, expense: 0 });
  }
  for (const tx of inside) {
    const b = buckets.get(keyOf(tx.date));
    if (!b) continue;
    if (tx.type === 'income') b.income += safeNumber(tx.amount);
    else b.expense += safeNumber(tx.amount);
  }
  return [...buckets.values()].map((b) => ({ ...b, net: b.income - b.expense }));
}

export function bucketFor(period) {
  if (period === 'week') return 'day';
  if (period === 'year') return 'month';
  return 'week';
}

export function expensesByCategory(txs, start, end) {
  const map = new Map();
  let total = 0;
  for (const tx of txs) {
    if (tx.type !== 'expense' || !inRange(tx, start, end)) continue;
    const cur = map.get(tx.category) || { category: tx.category, amount: 0, count: 0 };
    cur.amount += safeNumber(tx.amount);
    cur.count += 1;
    total += safeNumber(tx.amount);
    map.set(tx.category, cur);
  }
  return [...map.values()]
    .map((c) => ({ ...c, share: total ? (c.amount / total) * 100 : 0, avg: c.count ? c.amount / c.count : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

export function biggestExpense(txs, start, end) {
  let best = null;
  for (const tx of txs) {
    if (tx.type !== 'expense' || !inRange(tx, start, end)) continue;
    if (!best || tx.amount > best.amount) best = tx;
  }
  return best;
}

// O'rtacha kunlik xarajat — faqat o'tgan kunlar hisobga olinadi
export function averageDailyExpense(txs, start, end, today) {
  const effectiveEnd = end > today ? today : end;
  if (effectiveEnd < start) return 0;
  const days = diffDays(start, effectiveEnd) + 1;
  return sumType(filterRange(txs, start, effectiveEnd), 'expense') / Math.max(days, 1);
}

export function monthTotals(txs, key) {
  const { start, end } = monthKeyToRange(key);
  return totalsInRange(txs, start, end);
}

// Ikki davr xarajatlarini kategoriyalar bo'yicha taqqoslash (masalan, joriy va oldingi oy)
export function compareRangesByCategory(txs, current, previous) {
  const a = expensesByCategory(txs, current.start, current.end);
  const b = expensesByCategory(txs, previous.start, previous.end);
  const ids = new Set([...a.map((x) => x.category), ...b.map((x) => x.category)]);
  return [...ids]
    .map((category) => {
      const cur = a.find((x) => x.category === category)?.amount || 0;
      const prev = b.find((x) => x.category === category)?.amount || 0;
      return { category, current: cur, previous: prev, diff: cur - prev, change: pctChange(cur, prev) };
    })
    .sort((x, y) => y.current + y.previous - (x.current + x.previous));
}

export function daysWithoutExpenses(txs, start, end, today) {
  const last = end > today ? today : end;
  const spentDays = new Set(txs.filter((t) => t.type === 'expense' && t.date >= start && t.date <= last).map((t) => t.date));
  return eachDay(start, last).filter((d) => !spentDays.has(d)).length;
}

// Davr oxirigacha xarajat prognozi. Takroriy to'lovlar (kurs, obuna) chiziqli kengaytirilmaydi:
// ular haqiqiy summasi bilan, qolgan rejalashtirilgan takrorlar esa alohida qo'shiladi.
export function projectExpense(txs, rules, start, end, today, category) {
  const last = end < today ? end : today;
  let regular = 0;
  let fixed = 0;
  for (const t of txs) {
    if (t.type !== 'expense' || t.date < start || t.date > last || (category && t.category !== category)) continue;
    if (t.recurringId) fixed += safeNumber(t.amount);
    else regular += safeNumber(t.amount);
  }
  const elapsed = diffDays(start, last) + 1;
  const total = diffDays(start, end) + 1;
  const expenseRules = (rules || []).filter((r) => r.type === 'expense' && (!category || r.category === category));
  const upcoming = last < end ? upcomingOccurrences(expenseRules, addDays(last, 1), end).reduce((s, o) => s + o.rule.amount, 0) : 0;
  return fixed + upcoming + (regular / Math.max(elapsed, 1)) * total;
}

// So'nggi to'liq oylardagi o'rtacha oylik daromad / xarajat / sof jamg'arma
export function averageMonthly(txs, today, months = 3) {
  const currentKey = monthKey(today);
  const result = { income: 0, expense: 0, net: 0, months: 0 };
  for (let i = 1; i <= months; i += 1) {
    const key = shiftMonthKey(currentKey, -i);
    const t = monthTotals(txs, key);
    if (t.count === 0) continue;
    result.income += t.income;
    result.expense += t.expense;
    result.months += 1;
  }
  // To'liq oylar bo'lmasa — joriy oy ma'lumotini kunlar bo'yicha kengaytiramiz
  if (result.months === 0) {
    const start = startOfMonth(today);
    const t = totalsInRange(txs, start, today);
    if (t.count === 0) return result;
    const days = diffDays(start, today) + 1;
    const factor = 30.4375 / Math.max(days, 1);
    return { income: t.income * factor, expense: t.expense * factor, net: t.net * factor, months: 0, estimated: true };
  }
  result.income /= result.months;
  result.expense /= result.months;
  result.net = result.income - result.expense;
  return result;
}

export function categoryAverageMonthly(txs, category, today, months = 3) {
  const currentKey = monthKey(today);
  let sum = 0;
  let counted = 0;
  for (let i = 1; i <= months; i += 1) {
    const key = shiftMonthKey(currentKey, -i);
    const { start, end } = monthKeyToRange(key);
    const monthTx = filterRange(txs, start, end);
    if (!monthTx.length) continue;
    counted += 1;
    sum += monthTx.filter((t) => t.type === 'expense' && t.category === category).reduce((s, t) => s + t.amount, 0);
  }
  return counted ? sum / counted : null;
}
