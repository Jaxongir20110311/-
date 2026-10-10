// CSV eksport va import (tekshiruv bilan)
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS, fallbackCategory } from './categories';
import { validateTransaction } from './validation';
import { isValidISODate } from './dates';

const COLUMNS = ['id', 'type', 'amount', 'title', 'category', 'date', 'method', 'note'];
export const MAX_IMPORT_ROWS = 5000;

const HEADER_ALIASES = {
  id: ['id'],
  type: ['type', 'тип', 'tur', 'turi'],
  amount: ['amount', 'сумма', 'summa', 'sum'],
  title: ['title', 'name', 'название', 'наименование', 'nomi', 'nom'],
  category: ['category', 'категория', 'kategoriya'],
  date: ['date', 'дата', 'sana'],
  method: ['method', 'payment', 'способ', 'способ оплаты', 'источник', 'usul', "to'lov usuli"],
  note: ['note', 'comment', 'комментарий', 'izoh'],
};

const TYPE_ALIASES = {
  income: ['income', 'доход', 'daromad', 'kirim', '+'],
  expense: ['expense', 'расход', 'xarajat', 'chiqim', '-'],
};

function escapeCell(value) {
  const s = value == null ? '' : String(value);
  // Elektron jadvallarda formula sifatida bajarilmasligi uchun
  const safe = /^[=+\-@]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
  return /[",;\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function transactionsToCSV(transactions) {
  const lines = [COLUMNS.join(',')];
  for (const tx of transactions) lines.push(COLUMNS.map((c) => escapeCell(tx[c])).join(','));
  return lines.join('\r\n');
}

export function downloadTextFile(filename, content, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob(['﻿', content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function detectDelimiter(firstLine) {
  const counts = { ',': 0, ';': 0, '\t': 0 };
  let inQuotes = false;
  for (const ch of firstLine) {
    if (ch === '"') inQuotes = !inQuotes;
    else if (!inQuotes && ch in counts) counts[ch] += 1;
  }
  const [best, count] = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return count > 0 ? best : ',';
}

export function parseCSV(text) {
  const src = String(text || '').replace(/^﻿/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] || '';
  const delimiter = detectDelimiter(firstLine);
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else inQuotes = false;
      } else cell += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function normalizeHeader(h) {
  const v = h.trim().toLowerCase().replace(/^'/, '');
  return Object.keys(HEADER_ALIASES).find((key) => HEADER_ALIASES[key].includes(v)) || null;
}

function normalizeType(v) {
  const s = String(v || '').trim().toLowerCase();
  return Object.keys(TYPE_ALIASES).find((k) => TYPE_ALIASES[k].includes(s)) || null;
}

function normalizeDate(v) {
  const s = String(v || '').trim();
  if (isValidISODate(s)) return s;
  const m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  if (m) {
    const iso = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    if (isValidISODate(iso)) return iso;
  }
  return s;
}

// Kategoriyani id yoki istalgan tildagi nomi orqali aniqlash
function normalizeCategory(type, value, labelLookup) {
  const s = String(value || '').trim().toLowerCase();
  const list = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
  const byId = list.find((c) => c.id === s);
  if (byId) return { id: byId.id, fallback: false };
  const byLabel = list.find((c) => labelLookup(c.id).some((l) => l.toLowerCase() === s));
  if (byLabel) return { id: byLabel.id, fallback: false };
  return { id: fallbackCategory(type), fallback: s !== '' };
}

function normalizeMethod(value, labelLookup) {
  const s = String(value || '').trim().toLowerCase();
  if (!s) return 'other';
  const m = PAYMENT_METHODS.find((x) => x.id === s || labelLookup(`method:${x.id}`).some((l) => l.toLowerCase() === s));
  return m ? m.id : 'other';
}

// labelLookup(id) => barcha tillardagi nomlar ro'yxati
export function validateImport(text, { today, currency, existingIds, labelLookup, makeId }) {
  const rows = parseCSV(text);
  if (rows.length < 2) return { fatal: 'csv.errEmpty', valid: [], errors: [], warnings: 0, duplicates: 0 };
  const header = rows[0].map(normalizeHeader);
  const required = ['type', 'amount', 'title', 'date'];
  const missing = required.filter((r) => !header.includes(r));
  if (missing.length) return { fatal: 'csv.errHeader', missingColumns: missing, valid: [], errors: [], warnings: 0, duplicates: 0 };
  if (rows.length - 1 > MAX_IMPORT_ROWS) return { fatal: 'csv.errTooMany', valid: [], errors: [], warnings: 0, duplicates: 0 };

  const valid = [];
  const errors = [];
  let warnings = 0;
  let duplicates = 0;
  const seen = new Set(existingIds);

  rows.slice(1).forEach((cells, idx) => {
    const line = idx + 2;
    const rec = {};
    header.forEach((key, i) => {
      if (key) rec[key] = (cells[i] ?? '').trim();
    });
    const type = normalizeType(rec.type);
    if (!type) {
      errors.push({ line, field: 'type', message: 'err.typeInvalid', value: rec.type });
      return;
    }
    const cat = normalizeCategory(type, rec.category, labelLookup);
    if (cat.fallback) warnings += 1;
    const input = {
      type,
      amount: String(rec.amount || '').replace(/^'/, ''),
      title: (rec.title || '').replace(/^'/, ''),
      category: cat.id,
      date: normalizeDate(rec.date),
      method: normalizeMethod(rec.method, labelLookup),
      note: (rec.note || '').replace(/^'/, ''),
    };
    const res = validateTransaction(input, today, currency);
    if (!res.ok) {
      const [field, message] = Object.entries(res.errors)[0];
      errors.push({ line, field, message, value: rec[field] ?? '' });
      return;
    }
    if (rec.id && seen.has(rec.id)) {
      duplicates += 1;
      return;
    }
    const id = rec.id && /^[\w-]{1,64}$/.test(rec.id) ? rec.id : makeId();
    seen.add(id);
    valid.push({ ...res.value, id, createdAt: Date.now(), updatedAt: Date.now() });
  });

  return { valid, errors, warnings, duplicates, total: rows.length - 1 };
}
