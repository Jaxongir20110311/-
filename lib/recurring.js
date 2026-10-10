// Takroriy operatsiyalar: muddati kelganlarini yaratish va kelgusi sanalarni hisoblash
import { addDays, addMonths, parseISODate } from './dates';

export const FREQUENCIES = ['daily', 'weekly', 'monthly'];
const MAX_PER_RUN = 400;

export function nextDate(rule, fromIso) {
  if (rule.frequency === 'daily') return addDays(fromIso, 1);
  if (rule.frequency === 'weekly') return addDays(fromIso, 7);
  return addMonths(fromIso, 1, rule.dayOfMonth || parseISODate(rule.startDate)?.getDate());
}

// Bugungi kungacha muddati kelgan operatsiyalarni yaratadi
export function runRecurring(rules, today, makeId) {
  const created = [];
  const updated = rules.map((rule) => {
    if (!rule.active || !rule.nextDate) return rule;
    let cursor = rule.nextDate;
    let guard = 0;
    while (cursor <= today && guard < MAX_PER_RUN) {
      created.push({
        id: makeId(),
        type: rule.type,
        amount: rule.amount,
        title: rule.title,
        category: rule.category,
        date: cursor,
        method: rule.method,
        note: rule.note || '',
        recurringId: rule.id,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
      cursor = nextDate(rule, cursor);
      guard += 1;
    }
    return cursor === rule.nextDate ? rule : { ...rule, nextDate: cursor };
  });
  return { created, rules: updated };
}

// [start, end] oralig'idagi kelgusi takrorlanishlar (kalendar va kalkulyator uchun)
export function upcomingOccurrences(rules, start, end) {
  const out = [];
  for (const rule of rules) {
    if (!rule.active || !rule.nextDate) continue;
    let cursor = rule.nextDate;
    let guard = 0;
    while (cursor <= end && guard < MAX_PER_RUN) {
      if (cursor >= start) out.push({ rule, date: cursor });
      cursor = nextDate(rule, cursor);
      guard += 1;
    }
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : 1));
}

export function monthlyEquivalent(rule) {
  if (rule.frequency === 'daily') return rule.amount * 30.4375;
  if (rule.frequency === 'weekly') return rule.amount * (30.4375 / 7);
  return rule.amount;
}
