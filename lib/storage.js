// localStorage ustidan xavfsiz qobiq. Brauzerdan tashqarida (SSR) jim ishlaydi.
const PREFIX = 'moneyflow:';

function available() {
  try {
    return typeof window !== 'undefined' && !!window.localStorage;
  } catch {
    return false;
  }
}

export function readJSON(key, fallback = null) {
  return readJSONDetailed(key, fallback).value;
}

// { value, corrupted } — buzilgan JSON aniqlansa, xom matn zaxira nusxaga ko'chiriladi
export function readJSONDetailed(key, fallback = null) {
  if (!available()) return { value: fallback, corrupted: false };
  let raw = null;
  try {
    raw = window.localStorage.getItem(PREFIX + key);
    if (raw == null) return { value: fallback, corrupted: false };
    return { value: JSON.parse(raw), corrupted: false };
  } catch {
    try {
      if (raw != null) window.localStorage.setItem(`${PREFIX}backup:${key}:${Date.now()}`, raw);
    } catch {
      /* zaxira uchun joy yo'q */
    }
    return { value: fallback, corrupted: true };
  }
}

export function writeJSON(key, value) {
  if (!available()) return { ok: false, error: 'unavailable' };
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value));
    return { ok: true };
  } catch (e) {
    const quota = e && (e.name === 'QuotaExceededError' || e.code === 22 || e.code === 1014);
    return { ok: false, error: quota ? 'quota' : 'unknown' };
  }
}

export function removeKey(key) {
  if (!available()) return;
  try {
    window.localStorage.removeItem(PREFIX + key);
  } catch {
    /* e'tiborsiz */
  }
}

export function storageUsageBytes() {
  if (!available()) return 0;
  let total = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(PREFIX)) total += (k.length + (window.localStorage.getItem(k) || '').length) * 2;
    }
  } catch {
    return 0;
  }
  return total;
}

export function uid(prefix = '') {
  const rand =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `${prefix}${Date.now().toString(36)}${rand}`;
}
