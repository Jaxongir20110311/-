// Sanalar bilan ishlash. Barcha sanalar mahalliy vaqt bo'yicha 'YYYY-MM-DD' satr ko'rinishida saqlanadi.

const pad = (n) => String(n).padStart(2, '0');
const DAY_MS = 86400000;

export function toISODate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayISO() {
  return toISODate(new Date());
}

export function parseISODate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [y, m, d] = value.split('-').map(Number);
  // Kun o'rtasi — yozgi/qishki vaqt o'tishida sana siljimasligi uchun
  const date = new Date(y, m - 1, d, 12);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return date;
}

export function isValidISODate(value) {
  return parseISODate(value) !== null;
}

export function isoFromTimestamp(ts) {
  return toISODate(new Date(ts));
}

export function addDays(iso, n) {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}

export function daysInMonth(year, month0) {
  return new Date(year, month0 + 1, 0).getDate();
}

export function addMonths(iso, n, dayOfMonth) {
  const d = parseISODate(iso);
  const day = dayOfMonth ?? d.getDate();
  const target = new Date(d.getFullYear(), d.getMonth() + n, 1, 12);
  target.setDate(Math.min(day, daysInMonth(target.getFullYear(), target.getMonth())));
  return toISODate(target);
}

export function diffDays(fromIso, toIso) {
  return Math.round((parseISODate(toIso) - parseISODate(fromIso)) / DAY_MS);
}

export function startOfMonth(iso) {
  return `${iso.slice(0, 7)}-01`;
}

export function endOfMonth(iso) {
  const d = parseISODate(iso);
  return toISODate(new Date(d.getFullYear(), d.getMonth() + 1, 0, 12));
}

// Hafta dushanbadan boshlanadi
export function startOfWeek(iso) {
  const d = parseISODate(iso);
  const dow = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - dow);
  return toISODate(d);
}

export function endOfWeek(iso) {
  return addDays(startOfWeek(iso), 6);
}

export function monthKey(iso) {
  return iso.slice(0, 7);
}

export function monthKeyToRange(key) {
  const start = `${key}-01`;
  return { start, end: endOfMonth(start) };
}

export function shiftMonthKey(key, n) {
  return monthKey(addMonths(`${key}-01`, n, 1));
}

export function eachDay(start, end) {
  const out = [];
  if (!isValidISODate(start) || !isValidISODate(end) || start > end) return out;
  let cur = start;
  let guard = 0;
  while (cur <= end && guard < 4000) {
    out.push(cur);
    cur = addDays(cur, 1);
    guard += 1;
  }
  return out;
}

export function dayOfWeekIndex(iso) {
  return (parseISODate(iso).getDay() + 6) % 7;
}

export function clampDate(iso, min, max) {
  if (iso < min) return min;
  if (iso > max) return max;
  return iso;
}
