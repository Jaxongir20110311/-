// Kategoriyalar va to'lov usullari. Nomlar i18n lug'atidan olinadi: t(`cat.${id}`)
import {
  UtensilsCrossed, Bus, Shirt, Gamepad2, Clapperboard, GraduationCap, MonitorPlay,
  ShoppingBag, HeartPulse, Ellipsis, Coins, Briefcase, Gift, Hammer, CirclePlus,
  Banknote, CreditCard, Smartphone, Send, Wallet,
} from 'lucide-react';

export const EXPENSE_CATEGORIES = [
  { id: 'food', icon: UtensilsCrossed, color: 'var(--cat-1)' },
  { id: 'transport', icon: Bus, color: 'var(--cat-2)' },
  { id: 'clothes', icon: Shirt, color: 'var(--cat-3)' },
  { id: 'games', icon: Gamepad2, color: 'var(--cat-4)' },
  { id: 'entertainment', icon: Clapperboard, color: 'var(--cat-5)' },
  { id: 'study', icon: GraduationCap, color: 'var(--cat-6)' },
  { id: 'subscriptions', icon: MonitorPlay, color: 'var(--cat-7)' },
  { id: 'shopping', icon: ShoppingBag, color: 'var(--cat-8)' },
  { id: 'health', icon: HeartPulse, color: 'var(--cat-9)' },
  { id: 'other', icon: Ellipsis, color: 'var(--cat-other)' },
];

export const INCOME_CATEGORIES = [
  { id: 'pocket', icon: Coins, color: 'var(--inc-1)' },
  { id: 'salary', icon: Briefcase, color: 'var(--inc-2)' },
  { id: 'gifts', icon: Gift, color: 'var(--inc-3)' },
  { id: 'sidejob', icon: Hammer, color: 'var(--inc-4)' },
  { id: 'other_income', icon: CirclePlus, color: 'var(--cat-other)' },
];

export const PAYMENT_METHODS = [
  { id: 'cash', icon: Banknote },
  { id: 'card', icon: CreditCard },
  { id: 'ewallet', icon: Smartphone },
  { id: 'transfer', icon: Send },
  { id: 'other', icon: Wallet },
];

const ALL = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];
const BY_ID = Object.fromEntries(ALL.map((c) => [c.id, c]));

export function getCategory(id) {
  return BY_ID[id] || BY_ID.other;
}

export function categoriesFor(type) {
  return type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

export function isValidCategory(type, id) {
  return categoriesFor(type).some((c) => c.id === id);
}

export function defaultCategory(type) {
  return type === 'income' ? 'pocket' : 'food';
}

export function fallbackCategory(type) {
  return type === 'income' ? 'other_income' : 'other';
}

export function isValidMethod(id) {
  return PAYMENT_METHODS.some((m) => m.id === id);
}

export function getMethod(id) {
  return PAYMENT_METHODS.find((m) => m.id === id) || PAYMENT_METHODS[PAYMENT_METHODS.length - 1];
}
