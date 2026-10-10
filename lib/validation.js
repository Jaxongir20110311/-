// Kiritilgan ma'lumotlarni tekshirish. Xatolar i18n kalitlari ko'rinishida qaytariladi.
import { addDays, isValidISODate } from './dates';
import { isValidCategory, isValidMethod } from './categories';
import { parseAmountInput, roundMoney } from './format';

export const LIMITS = {
  maxAmount: 1e12,
  titleMax: 80,
  noteMax: 300,
  goalNameMax: 60,
  minDate: '2000-01-01',
  futureDays: 366,
};

export function validateAmount(raw, { allowZero = false, currency = 'UZS', max = LIMITS.maxAmount } = {}) {
  if (raw === '' || raw === null || raw === undefined) return { error: 'err.amountRequired' };
  const n = typeof raw === 'number' ? raw : parseAmountInput(String(raw));
  if (!Number.isFinite(n)) return { error: 'err.amountInvalid' };
  if (n < 0 || (!allowZero && n === 0)) return { error: 'err.amountPositive' };
  if (n > max) return { error: 'err.amountTooLarge' };
  const value = roundMoney(n, currency);
  if (!allowZero && value <= 0) return { error: 'err.amountPositive' };
  return { value };
}

export function validateDate(value, today, { allowFuture = true, futureDays = LIMITS.futureDays } = {}) {
  if (!value) return { error: 'err.dateRequired' };
  if (!isValidISODate(value)) return { error: 'err.dateInvalid' };
  if (value < LIMITS.minDate) return { error: 'err.dateTooOld' };
  if (!allowFuture && value > today) return { error: 'err.dateFuture' };
  if (value > addDays(today, futureDays)) return { error: 'err.dateTooFar' };
  return { value };
}

export function validateTransaction(input, today, currency = 'UZS') {
  const errors = {};
  const type = input.type === 'income' ? 'income' : input.type === 'expense' ? 'expense' : null;
  if (!type) errors.type = 'err.typeInvalid';

  const amount = validateAmount(input.amount, { currency });
  if (amount.error) errors.amount = amount.error;

  const title = String(input.title ?? '').trim();
  if (!title) errors.title = 'err.titleRequired';
  else if (title.length > LIMITS.titleMax) errors.title = 'err.titleTooLong';

  if (type && !isValidCategory(type, input.category)) errors.category = 'err.categoryInvalid';

  const date = validateDate(input.date, today);
  if (date.error) errors.date = date.error;

  if (!isValidMethod(input.method)) errors.method = 'err.methodInvalid';

  const note = String(input.note ?? '').trim();
  if (note.length > LIMITS.noteMax) errors.note = 'err.noteTooLong';

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: { type, amount: amount.value, title, category: input.category, date: date.value, method: input.method, note },
  };
}

export function validateGoal(input, today, currency = 'UZS') {
  const errors = {};
  const name = String(input.name ?? '').trim();
  if (!name) errors.name = 'err.nameRequired';
  else if (name.length > LIMITS.goalNameMax) errors.name = 'err.titleTooLong';

  const target = validateAmount(input.target, { currency });
  if (target.error) errors.target = target.error;

  const saved = validateAmount(input.saved === '' || input.saved == null ? 0 : input.saved, { allowZero: true, currency });
  if (saved.error) errors.saved = saved.error;

  let deadline = null;
  if (input.deadline) {
    if (!isValidISODate(input.deadline)) errors.deadline = 'err.dateInvalid';
    else if (input.deadline < today && !input.allowPastDeadline) errors.deadline = 'err.deadlinePast';
    else if (input.deadline > addDays(today, 365 * 30)) errors.deadline = 'err.dateTooFar';
    else deadline = input.deadline;
  }

  let monthlyPlan = 0;
  if (input.monthlyPlan !== '' && input.monthlyPlan != null) {
    const mp = validateAmount(input.monthlyPlan, { allowZero: true, currency });
    if (mp.error) errors.monthlyPlan = mp.error;
    else monthlyPlan = mp.value;
  }

  if (Object.keys(errors).length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      name,
      target: target.value,
      saved: saved.value,
      deadline,
      monthlyPlan,
      icon: input.icon || 'Target',
      color: input.color || 'green',
      image: typeof input.image === 'string' && input.image.startsWith('data:image/') ? input.image : null,
    },
  };
}

export function validateEmail(email) {
  const v = String(email || '').trim();
  if (!v) return { error: 'err.emailRequired' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || v.length > 120) return { error: 'err.emailInvalid' };
  return { value: v.toLowerCase() };
}

export function validateName(name) {
  const v = String(name || '').trim();
  if (v.length < 2) return { error: 'err.nameShort' };
  if (v.length > 40) return { error: 'err.nameLong' };
  return { value: v };
}
