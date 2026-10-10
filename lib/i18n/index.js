import ru from './ru';
import uz from './uz';
import en from './en';

export const LANGUAGES = [
  { id: 'ru', label: 'Русский', short: 'RU' },
  { id: 'uz', label: "O'zbekcha", short: 'UZ' },
  { id: 'en', label: 'English', short: 'EN' },
];

export const DICTIONARIES = { ru, uz, en };

export function translate(lang, key, vars) {
  const dict = DICTIONARIES[lang] || ru;
  let s = dict[key] ?? ru[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : m));
  return s;
}

// Ko'plik shakllari: lug'atda "день|дня|дней" ko'rinishida saqlanadi
export function pluralIndex(lang, n) {
  const abs = Math.abs(Math.floor(n));
  if (lang === 'ru') {
    if (abs % 10 === 1 && abs % 100 !== 11) return 0;
    if (abs % 10 >= 2 && abs % 10 <= 4 && (abs % 100 < 12 || abs % 100 > 14)) return 1;
    return 2;
  }
  if (lang === 'en') return abs === 1 ? 0 : 1;
  return 0;
}

export function translatePlural(lang, key, n) {
  const forms = translate(lang, key).split('|');
  return forms[Math.min(pluralIndex(lang, n), forms.length - 1)];
}

// Barcha tillardagi qiymatlar (CSV importida kategoriya nomini tanish uchun)
export function allTranslations(key) {
  return Object.values(DICTIONARIES)
    .map((d) => d[key])
    .filter(Boolean);
}
