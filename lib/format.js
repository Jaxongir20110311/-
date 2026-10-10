// Pul, son va sanalarni formatlash (ru / uz / en)
import { parseISODate } from './dates';

export const CURRENCIES = {
  UZS: { code: 'UZS', decimals: 0, symbol: { ru: 'сум', uz: "so'm", en: 'UZS' }, before: false },
  USD: { code: 'USD', decimals: 2, symbol: '$', before: true },
  EUR: { code: 'EUR', decimals: 2, symbol: '€', before: false },
  RUB: { code: 'RUB', decimals: 2, symbol: '₽', before: false },
  KZT: { code: 'KZT', decimals: 0, symbol: '₸', before: false },
};

export const CURRENCY_CODES = Object.keys(CURRENCIES);

const NUMBER_LOCALE = { ru: 'ru-RU', uz: 'ru-RU', en: 'en-US' };
const COMPACT_SUFFIX = {
  ru: ['тыс.', 'млн', 'млрд', 'трлн'],
  uz: ['ming', 'mln', 'mlrd', 'trln'],
  en: ['K', 'M', 'B', 'T'],
};

const MONTHS = {
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  uz: ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
const MONTHS_GENITIVE_RU = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONTHS_SHORT = {
  ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
  uz: ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
const MONTHS_SHORT_NOM_RU = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
export const WEEKDAYS_SHORT = {
  ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
  uz: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'],
  en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
};
const WEEKDAYS_LONG = {
  ru: ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'],
  uz: ['dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba', 'yakshanba'],
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
};

const lng = (lang) => (MONTHS[lang] ? lang : 'ru');

export function safeNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

export function formatNumber(value, lang = 'ru', decimals = 0) {
  return new Intl.NumberFormat(NUMBER_LOCALE[lng(lang)], {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(safeNumber(value));
}

export function currencySymbol(currency = 'UZS', lang = 'ru') {
  const c = CURRENCIES[currency] || CURRENCIES.UZS;
  return typeof c.symbol === 'string' ? c.symbol : c.symbol[lng(lang)];
}

function withSymbol(text, currency, lang) {
  const c = CURRENCIES[currency] || CURRENCIES.UZS;
  const sym = currencySymbol(currency, lang);
  return c.before ? `${sym}${text}` : `${text} ${sym}`;
}

export function formatMoney(value, currency = 'UZS', lang = 'ru', { sign = false } = {}) {
  const c = CURRENCIES[currency] || CURRENCIES.UZS;
  const n = safeNumber(value);
  const abs = formatNumber(Math.abs(n), lang, c.decimals);
  const prefix = n < 0 ? '−' : sign && n > 0 ? '+' : '';
  return prefix + withSymbol(abs, currency, lang);
}

export function formatCompactNumber(value, lang = 'ru') {
  const n = safeNumber(value);
  const abs = Math.abs(n);
  const suffixes = COMPACT_SUFFIX[lng(lang)];
  const steps = [1e3, 1e6, 1e9, 1e12];
  let idx = -1;
  for (let i = steps.length - 1; i >= 0; i -= 1) {
    if (abs >= steps[i]) {
      idx = i;
      break;
    }
  }
  const sign = n < 0 ? '−' : '';
  if (idx === -1) return sign + formatNumber(abs, lang, abs < 10 ? 1 : 0);
  const scaled = abs / steps[idx];
  const num = formatNumber(scaled, lang, scaled < 10 ? 1 : 0);
  return `${sign}${num}${lang === 'en' ? '' : ' '}${suffixes[idx]}`;
}

export function formatMoneyCompact(value, currency = 'UZS', lang = 'ru') {
  return withSymbol(formatCompactNumber(value, lang), currency, lang);
}

export function formatPercent(value, lang = 'ru', { sign = false, decimals = 0 } = {}) {
  const n = safeNumber(value);
  const text = formatNumber(Math.abs(n), lang, decimals);
  const prefix = n < 0 ? '−' : sign && n > 0 ? '+' : '';
  return `${prefix}${text}%`;
}

// Sanalar
export function formatDate(iso, lang = 'ru', { year = true } = {}) {
  const d = parseISODate(iso);
  if (!d) return '—';
  const l = lng(lang);
  const day = d.getDate();
  const m = d.getMonth();
  const y = d.getFullYear();
  if (l === 'ru') return year ? `${day} ${MONTHS_GENITIVE_RU[m]} ${y}` : `${day} ${MONTHS_GENITIVE_RU[m]}`;
  if (l === 'uz') return year ? `${day}-${MONTHS[l][m].toLowerCase()}, ${y}` : `${day}-${MONTHS[l][m].toLowerCase()}`;
  return year ? `${MONTHS.en[m]} ${day}, ${y}` : `${MONTHS.en[m]} ${day}`;
}

export function formatDateShort(iso, lang = 'ru') {
  const d = parseISODate(iso);
  if (!d) return '—';
  const l = lng(lang);
  const day = d.getDate();
  const m = MONTHS_SHORT[l][d.getMonth()];
  if (l === 'en') return `${m} ${day}`;
  if (l === 'uz') return `${day}-${m}`;
  return `${day} ${m}`;
}

export function formatMonthYear(iso, lang = 'ru') {
  const d = parseISODate(iso.length === 7 ? `${iso}-01` : iso);
  if (!d) return '—';
  return `${MONTHS[lng(lang)][d.getMonth()]} ${d.getFullYear()}`;
}

export function formatMonthShort(iso, lang = 'ru', withYear = false) {
  const d = parseISODate(iso.length === 7 ? `${iso}-01` : iso);
  if (!d) return '—';
  const l = lng(lang);
  const name = l === 'ru' ? MONTHS_SHORT_NOM_RU[d.getMonth()] : MONTHS_SHORT[l][d.getMonth()];
  const cap = name.charAt(0).toUpperCase() + name.slice(1);
  return withYear ? `${cap} ${String(d.getFullYear()).slice(2)}` : cap;
}

export function formatWeekday(iso, lang = 'ru') {
  const d = parseISODate(iso);
  if (!d) return '';
  return WEEKDAYS_LONG[lng(lang)][(d.getDay() + 6) % 7];
}

export function formatRange(start, end, lang = 'ru') {
  if (start.slice(0, 4) === end.slice(0, 4)) {
    return `${formatDateShort(start, lang)} – ${formatDate(end, lang)}`;
  }
  return `${formatDate(start, lang)} – ${formatDate(end, lang)}`;
}

export function formatTime(ts, lang = 'ru') {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'ru-RU', { hour: '2-digit', minute: '2-digit' }).format(d);
}

// Kiritilgan summani tahlil qilish: "1 250 000", "1250000,5" va h.k.
export function parseAmountInput(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
  if (typeof raw !== 'string') return NaN;
  const cleaned = raw.replace(/[\s  ']/g, '').replace(',', '.');
  if (!cleaned) return NaN;
  if (!/^\d+(\.\d{0,2})?$/.test(cleaned)) return NaN;
  return Number(cleaned);
}

export function roundMoney(value, currency = 'UZS') {
  const c = CURRENCIES[currency] || CURRENCIES.UZS;
  const f = 10 ** c.decimals;
  return Math.round(safeNumber(value) * f) / f;
}
