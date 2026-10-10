'use client';

// Markaziy holat boshqaruvi: barcha sahifalar (Dashboard, Analytics, Transactions...) shu yerdan o'qiydi.
// Ma'lumotlar profil bo'yicha localStorage'da saqlanadi va har o'zgarishda avtomatik yoziladi.
import { createContext, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { usePrefs } from './prefs';
import { useToast } from '@/components/Toast';
import { todayISO } from './dates';
import { createEmptyData, sanitizeData, ACTIVITY_LIMIT } from './dataModel';
import { createDemoData } from './demoData';
import { validateAmount, validateDate, validateGoal, validateTransaction } from './validation';
import { isValidCategory } from './categories';
import { nextDate, runRecurring } from './recurring';
import { computeBudgetOverview, THRESHOLDS } from './budgets';
import { buildGameContext, pendingAchievements } from './gamification';
import {
  createProfile, deleteProfile, findProfileByEmail, getProfile, getSessionProfileId, endSession,
  loadProfileData, saveProfileData, startSession, updateProfile, DEMO_PROFILE_ID,
} from './auth';
import { uid } from './storage';
import {
  currencySymbol, formatCompactNumber, formatDate, formatDateShort, formatMoney, formatMoneyCompact,
  formatMonthShort, formatMonthYear, formatNumber, formatPercent, formatRange, formatTime, formatWeekday,
} from './format';

const StoreContext = createContext(null);

const activity = (type, meta = {}) => ({ id: uid('a_'), ts: Date.now(), type, meta });

function addLogDay(game, day) {
  if (!day || game.logDays.includes(day)) return game;
  return { ...game, logDays: [...game.logDays, day].sort().slice(-800) };
}

function withActivity(state, entries) {
  const list = Array.isArray(entries) ? entries : [entries];
  return { ...state, activity: [...list, ...state.activity].slice(0, ACTIVITY_LIMIT) };
}

function applyAction(s, a) {
  switch (a.type) {
    case 'tx/add':
      return { ...s, transactions: [a.tx, ...s.transactions], game: addLogDay(s.game, a.logDay) };
    case 'tx/update':
      return { ...s, transactions: s.transactions.map((t) => (t.id === a.tx.id ? a.tx : t)) };
    case 'tx/delete':
      return { ...s, transactions: s.transactions.filter((t) => t.id !== a.id) };
    case 'tx/import':
      return { ...s, transactions: [...a.txs, ...s.transactions], game: addLogDay(s.game, a.logDay) };
    case 'goal/add':
      return { ...s, goals: [...s.goals, a.goal] };
    case 'goal/update':
      return { ...s, goals: s.goals.map((g) => (g.id === a.goal.id ? a.goal : g)) };
    case 'goal/delete':
      return { ...s, goals: s.goals.filter((g) => g.id !== a.id) };
    case 'budget/set':
      return { ...s, budgets: a.budgets };
    case 'plan/add':
      return { ...s, plans: [...s.plans, a.plan] };
    case 'plan/update':
      return { ...s, plans: s.plans.map((p) => (p.id === a.plan.id ? a.plan : p)) };
    case 'plan/delete':
      return { ...s, plans: s.plans.filter((p) => p.id !== a.id) };
    case 'plan/pay':
      return {
        ...s,
        plans: s.plans.filter((p) => p.id !== a.id),
        transactions: [a.tx, ...s.transactions],
        game: addLogDay(s.game, a.logDay),
      };
    case 'recurring/add':
      return {
        ...s,
        recurring: [...s.recurring, a.rule],
        transactions: [...a.created, ...s.transactions],
        game: addLogDay(s.game, a.logDay),
      };
    case 'recurring/update':
      return { ...s, recurring: s.recurring.map((r) => (r.id === a.rule.id ? a.rule : r)) };
    case 'recurring/delete':
      return {
        ...s,
        recurring: s.recurring.filter((r) => r.id !== a.id),
        transactions: a.withTransactions ? s.transactions.filter((t) => t.recurringId !== a.id) : s.transactions,
      };
    case 'recurring/run':
      return { ...s, recurring: a.rules, transactions: [...a.created, ...s.transactions] };
    case 'settings/update':
      return { ...s, settings: { ...s.settings, ...a.patch } };
    case 'game/visit':
      return { ...s, game: { ...s.game, visits: { ...s.game.visits, [a.page]: a.date } } };
    case 'game/claim':
      if (s.game.claims[a.key]) return s;
      return { ...s, game: { ...s.game, claims: { ...s.game.claims, [a.key]: { xp: a.xp, ts: a.ts } } } };
    case 'game/unlock': {
      const achievements = { ...s.game.achievements };
      for (const id of a.ids) if (!achievements[id]) achievements[id] = a.ts;
      return { ...s, game: { ...s.game, achievements } };
    }
    case 'game/checkin':
      return { ...s, game: addLogDay(s.game, a.date) };
    case 'game/ai':
      return {
        ...s,
        game: {
          ...s.game,
          visits: { ...s.game.visits, assistantQuestion: a.date },
          stats: { ...s.game.stats, aiQuestions: (s.game.stats.aiQuestions || 0) + 1 },
        },
      };
    case 'alerts/mark':
      return { ...s, alerts: { shown: a.shown } };
    case 'activity/clear':
      return { ...s, activity: [] };
    default:
      return s;
  }
}

function reducer(state, action) {
  if (action.type === 'load') return action.data;
  if (!state) return state;
  const next = applyAction(state, action);
  return action.activity ? withActivity(next, action.activity) : next;
}

function prepareData(raw, today) {
  let data = sanitizeData(raw);
  const run = runRecurring(data.recurring, today, () => uid('t_'));
  if (run.created.length) {
    data = withActivity(
      { ...data, recurring: run.rules, transactions: [...run.created, ...data.transactions] },
      activity('recurring_run', { count: run.created.length }),
    );
  }
  return data;
}

export function StoreProvider({ children }) {
  const { t, lang } = usePrefs();
  const toast = useToast();
  const [data, dispatch] = useReducer(reducer, null);
  const [session, setSession] = useState({ status: 'loading', profile: null });
  const [today, setToday] = useState(() => todayISO());
  const dataRef = useRef(data);
  const tRef = useRef(t);
  const langRef = useRef(lang);
  const storageWarned = useRef(false);
  dataRef.current = data;
  tRef.current = t;
  langRef.current = lang;

  // Sessiyani tiklash
  useEffect(() => {
    const pid = getSessionProfileId();
    const profile = pid ? getProfile(pid) : null;
    if (!profile) {
      setSession({ status: 'ready', profile: null });
      return;
    }
    const { value, corrupted } = loadProfileData(profile.id);
    const day = todayISO();
    const raw = value ?? (profile.isDemo ? createDemoData({ today: day, lang: langRef.current }) : createEmptyData());
    dispatch({ type: 'load', data: prepareData(raw, day) });
    setSession({ status: 'ready', profile });
    if (corrupted) toast.error(tRef.current('toast.dataCorrupted'));
  }, [toast]);

  // Sana o'zgarishini kuzatish (yarim tunda takroriy operatsiyalar yaratiladi)
  useEffect(() => {
    const tick = () => setToday((prev) => (prev === todayISO() ? prev : todayISO()));
    const timer = setInterval(tick, 60000);
    window.addEventListener('focus', tick);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', tick);
    };
  }, []);

  useEffect(() => {
    const d = dataRef.current;
    if (!d) return;
    const run = runRecurring(d.recurring, today, () => uid('t_'));
    if (run.created.length) {
      dispatch({ type: 'recurring/run', rules: run.rules, created: run.created, activity: activity('recurring_run', { count: run.created.length }) });
    }
  }, [today, session.profile]);

  // Saqlash
  useEffect(() => {
    if (!data || !session.profile) return;
    const res = saveProfileData(session.profile.id, data);
    if (!res.ok && !storageWarned.current) {
      storageWarned.current = true;
      toast.error(tRef.current(res.error === 'quota' ? 'toast.storageFull' : 'toast.storageError'));
    } else if (res.ok) storageWarned.current = false;
  }, [data, session.profile, toast]);

  // Yutuqlarni kuzatish
  useEffect(() => {
    if (!data) return;
    const ctx = buildGameContext(data, today);
    const pending = pendingAchievements(data, ctx);
    if (!pending.length) return;
    dispatch({
      type: 'game/unlock',
      ids: pending,
      ts: Date.now(),
      activity: pending.map((id) => activity('achievement', { id })),
    });
    if (data.settings.notifyAchievements) {
      pending.slice(0, 2).forEach((id) =>
        toast.achievement(tRef.current(`ach.${id}.title`), { title: tRef.current('toast.achievementTitle') }),
      );
      if (pending.length > 2) toast.info(tRef.current('toast.moreAchievements', { count: pending.length - 2 }));
    }
  }, [data, today, toast]);

  // Byudjet ogohlantirishlari (70% / 90% / 100%) — bloklamaydigan bildirishnomalar
  useEffect(() => {
    if (!data) return;
    const overview = computeBudgetOverview(data, today);
    const shown = data.alerts.shown || {};
    const fresh = overview.alerts.filter((a) => !shown[a.key]);
    if (!fresh.length) return;
    const next = {};
    for (const [k, v] of Object.entries(shown)) if (k.startsWith(overview.key)) next[k] = v;
    for (const a of fresh) {
      const scope = a.scope === 'total' ? 'total' : a.category;
      for (const th of THRESHOLDS) if (th <= a.threshold) next[`${overview.key}:${scope}:${th}`] = Date.now();
    }
    dispatch({ type: 'alerts/mark', shown: next });
    if (!data.settings.notifyBudget) return;
    const tt = tRef.current;
    fresh.slice(0, 2).forEach((a) => {
      const name = a.scope === 'total' ? tt('budget.overall') : tt(`cat.${a.category}`);
      const msg = tt(a.threshold >= 100 ? 'alert.over' : 'alert.reached', { name, pct: Math.floor(a.pct) });
      toast.warning(msg, { title: tt('alert.title') });
    });
  }, [data, today, toast]);

  const actions = useMemo(() => {
    const current = () => dataRef.current;
    const cur = () => current()?.settings.currency || 'UZS';
    const now = () => Date.now();
    const txMeta = (tx) => ({ title: tx.title, amount: tx.amount, txType: tx.type });

    function loadProfile(profile, rawData) {
      const day = todayISO();
      startSession(profile.id);
      dispatch({ type: 'load', data: prepareData(rawData, day) });
      setSession({ status: 'ready', profile });
    }

    return {
      // --- Operatsiyalar ---
      addTransaction(input, { repeat = 'none' } = {}) {
        const day = todayISO();
        const res = validateTransaction(input, day, cur());
        if (!res.ok) return res;
        if (repeat !== 'none') {
          const rule = {
            id: uid('r_'), ...res.value, frequency: repeat, startDate: res.value.date, nextDate: res.value.date,
            dayOfMonth: Number(res.value.date.slice(8)), active: true, createdAt: now(),
          };
          const run = runRecurring([rule], day, () => uid('t_'));
          dispatch({
            type: 'recurring/add', rule: run.rules[0], created: run.created, logDay: day,
            activity: activity('recurring_add', { ...txMeta(rule), frequency: repeat }),
          });
          return { ok: true, recurring: true, count: run.created.length };
        }
        const tx = { id: uid('t_'), ...res.value, createdAt: now(), updatedAt: now() };
        dispatch({ type: 'tx/add', tx, logDay: day, activity: activity('tx_add', txMeta(tx)) });
        return { ok: true, tx };
      },
      updateTransaction(id, input) {
        const existing = current().transactions.find((t) => t.id === id);
        if (!existing) return { ok: false, errors: { form: 'err.notFound' } };
        const res = validateTransaction(input, todayISO(), cur());
        if (!res.ok) return res;
        const tx = { ...existing, ...res.value, updatedAt: now() };
        dispatch({ type: 'tx/update', tx, activity: activity('tx_update', txMeta(tx)) });
        return { ok: true, tx };
      },
      deleteTransaction(id) {
        const tx = current().transactions.find((t) => t.id === id);
        if (!tx) return { ok: false };
        dispatch({ type: 'tx/delete', id, activity: activity('tx_delete', txMeta(tx)) });
        return { ok: true, tx };
      },
      restoreTransaction(tx) {
        if (current().transactions.some((t) => t.id === tx.id)) return;
        dispatch({ type: 'tx/add', tx, activity: activity('tx_restore', txMeta(tx)) });
      },
      importTransactions(txs) {
        if (!txs.length) return { ok: false };
        dispatch({ type: 'tx/import', txs, logDay: todayISO(), activity: activity('tx_import', { count: txs.length }) });
        return { ok: true, count: txs.length };
      },
      logExport(count) {
        dispatch({ type: 'activity/log', activity: activity('export', { count }) });
      },

      // --- Maqsadlar ---
      addGoal(input) {
        const day = todayISO();
        const res = validateGoal(input, day, cur());
        if (!res.ok) return res;
        const goal = {
          id: uid('g_'), ...res.value, createdAt: now(),
          history: res.value.saved > 0 ? [{ id: uid('h_'), kind: 'initial', amount: res.value.saved, date: day, note: '' }] : [],
        };
        dispatch({ type: 'goal/add', goal, activity: activity('goal_add', { name: goal.name, amount: goal.target }) });
        return { ok: true, goal };
      },
      updateGoal(id, input) {
        const existing = current().goals.find((g) => g.id === id);
        if (!existing) return { ok: false, errors: { form: 'err.notFound' } };
        const res = validateGoal({ ...input, allowPastDeadline: input.deadline === existing.deadline }, todayISO(), cur());
        if (!res.ok) return res;
        const diff = res.value.saved - existing.saved;
        const history = diff
          ? [...existing.history, { id: uid('h_'), kind: diff > 0 ? 'deposit' : 'withdraw', amount: Math.abs(diff), date: todayISO(), note: 'edit' }]
          : existing.history;
        const goal = { ...existing, ...res.value, history };
        dispatch({ type: 'goal/update', goal, activity: activity('goal_update', { name: goal.name }) });
        return { ok: true, goal };
      },
      deleteGoal(id) {
        const goal = current().goals.find((g) => g.id === id);
        if (!goal) return { ok: false };
        dispatch({ type: 'goal/delete', id, activity: activity('goal_delete', { name: goal.name }) });
        return { ok: true, goal };
      },
      contributeGoal(id, { kind, amount, date, note = '' }) {
        const goal = current().goals.find((g) => g.id === id);
        if (!goal) return { ok: false, errors: { form: 'err.notFound' } };
        const errors = {};
        const a = validateAmount(amount, { currency: cur() });
        if (a.error) errors.amount = a.error;
        else if (kind === 'withdraw' && a.value > goal.saved) errors.amount = 'err.withdrawExceeds';
        const d = validateDate(date, todayISO(), { allowFuture: false });
        if (d.error) errors.date = d.error;
        if (Object.keys(errors).length) return { ok: false, errors };
        const saved = Math.max(0, goal.saved + (kind === 'withdraw' ? -a.value : a.value));
        const updated = {
          ...goal, saved,
          history: [...goal.history, { id: uid('h_'), kind, amount: a.value, date: d.value, note: String(note).slice(0, 120) }],
        };
        dispatch({
          type: 'goal/update', goal: updated,
          activity: activity(kind === 'withdraw' ? 'goal_withdraw' : 'goal_deposit', { name: goal.name, amount: a.value }),
        });
        const reached = saved >= goal.target && goal.saved < goal.target;
        return { ok: true, goal: updated, reached };
      },

      // --- Byudjet va rejalar ---
      setBudgets({ period, total, categories }) {
        const c = cur();
        const errors = {};
        const tot = total === '' || total == null ? { value: 0 } : validateAmount(total, { allowZero: true, currency: c });
        if (tot.error) errors.total = tot.error;
        const cats = {};
        for (const [cat, raw] of Object.entries(categories || {})) {
          if (raw === '' || raw == null) continue;
          if (!isValidCategory('expense', cat)) continue;
          const v = validateAmount(raw, { allowZero: true, currency: c });
          if (v.error) errors[cat] = v.error;
          else if (v.value > 0) cats[cat] = v.value;
        }
        if (Object.keys(errors).length) return { ok: false, errors };
        const budgets = { period: period === 'week' ? 'week' : 'month', total: tot.value, categories: cats, updatedAt: now() };
        dispatch({ type: 'budget/set', budgets, activity: activity('budget_update', { period: budgets.period, amount: budgets.total }) });
        return { ok: true };
      },
      savePlan(id, input) {
        const c = cur();
        const day = todayISO();
        const errors = {};
        const title = String(input.title || '').trim();
        if (!title) errors.title = 'err.titleRequired';
        else if (title.length > 80) errors.title = 'err.titleTooLong';
        const a = validateAmount(input.amount, { currency: c });
        if (a.error) errors.amount = a.error;
        const d = validateDate(input.date, day);
        if (d.error) errors.date = d.error;
        if (!isValidCategory('expense', input.category)) errors.category = 'err.categoryInvalid';
        if (Object.keys(errors).length) return { ok: false, errors };
        if (id) {
          const existing = current().plans.find((p) => p.id === id);
          if (!existing) return { ok: false, errors: { form: 'err.notFound' } };
          const plan = { ...existing, title, amount: a.value, date: d.value, category: input.category };
          dispatch({ type: 'plan/update', plan, activity: activity('plan_update', { title, amount: a.value }) });
          return { ok: true, plan };
        }
        const plan = { id: uid('pl_'), title, amount: a.value, date: d.value, category: input.category, createdAt: now() };
        dispatch({ type: 'plan/add', plan, activity: activity('plan_add', { title, amount: a.value }) });
        return { ok: true, plan };
      },
      deletePlan(id) {
        const plan = current().plans.find((p) => p.id === id);
        if (!plan) return { ok: false };
        dispatch({ type: 'plan/delete', id, activity: activity('plan_delete', { title: plan.title, amount: plan.amount }) });
        return { ok: true };
      },
      payPlan(id, method = 'card') {
        const plan = current().plans.find((p) => p.id === id);
        if (!plan) return { ok: false };
        const day = todayISO();
        const tx = {
          id: uid('t_'), type: 'expense', amount: plan.amount, title: plan.title, category: plan.category,
          date: plan.date <= day ? plan.date : day, method, note: '', createdAt: now(), updatedAt: now(),
        };
        dispatch({ type: 'plan/pay', id, tx, logDay: day, activity: activity('plan_paid', { title: plan.title, amount: plan.amount }) });
        return { ok: true, tx };
      },

      // --- Takroriy operatsiyalar ---
      toggleRecurring(id) {
        const rule = current().recurring.find((r) => r.id === id);
        if (!rule) return { ok: false };
        let next = { ...rule, active: !rule.active };
        // Qayta yoqilganda o'tib ketgan sanalar uchun operatsiyalar yaratilmaydi
        const day = todayISO();
        let guard = 0;
        while (next.active && next.nextDate < day && guard < 2000) {
          next = { ...next, nextDate: nextDate(next, next.nextDate) };
          guard += 1;
        }
        dispatch({ type: 'recurring/update', rule: next, activity: activity(next.active ? 'recurring_resume' : 'recurring_pause', { title: rule.title }) });
        return { ok: true, active: next.active };
      },
      deleteRecurring(id, withTransactions = false) {
        const rule = current().recurring.find((r) => r.id === id);
        if (!rule) return { ok: false };
        dispatch({ type: 'recurring/delete', id, withTransactions, activity: activity('recurring_delete', { title: rule.title }) });
        return { ok: true };
      },

      // --- Sozlamalar ---
      updateSettings(patch) {
        const c = cur();
        const clean = { ...patch };
        if ('startingBalance' in clean) {
          const raw = String(clean.startingBalance ?? '').trim();
          const negative = raw.startsWith('-') || raw.startsWith('−');
          const v = validateAmount(raw.replace(/^[-−]/, '') || '0', { allowZero: true, currency: c });
          if (v.error) return { ok: false, errors: { startingBalance: v.error } };
          clean.startingBalance = negative ? -v.value : v.value;
        }
        dispatch({ type: 'settings/update', patch: clean, activity: activity('settings', {}) });
        return { ok: true };
      },

      // --- O'yin tizimi ---
      recordVisit(page) {
        const d = current();
        const day = todayISO();
        if (!d || d.game.visits[page] === day) return;
        dispatch({ type: 'game/visit', page, date: day });
      },
      claimQuest(quest) {
        if (!quest.done || quest.claimed) return { ok: false };
        dispatch({ type: 'game/claim', key: quest.key, xp: quest.xp, ts: now(), activity: activity('quest_claim', { id: quest.id, scope: quest.scope, xp: quest.xp }) });
        return { ok: true };
      },
      checkIn() {
        const day = todayISO();
        if (current().game.logDays.includes(day)) return { ok: false };
        dispatch({ type: 'game/checkin', date: day, activity: activity('checkin', {}) });
        return { ok: true };
      },
      recordAiQuestion() {
        dispatch({ type: 'game/ai', date: todayISO() });
      },
      clearActivity() {
        dispatch({ type: 'activity/clear' });
      },

      // --- Ma'lumotlarni tiklash ---
      resetToDemo() {
        const d = current();
        const fresh = createDemoData({ today: todayISO(), lang: langRef.current, currency: d.settings.currency });
        dispatch({ type: 'load', data: prepareData(fresh, todayISO()) });
        return { ok: true };
      },
      clearAllData() {
        const d = current();
        const empty = createEmptyData({ currency: d.settings.currency, startingBalance: 0 });
        dispatch({ type: 'load', data: withActivity(empty, activity('data_cleared', {})) });
        return { ok: true };
      },

      // --- Profil (lokal demo-rejim) ---
      signInDemo() {
        let profile = getProfile(DEMO_PROFILE_ID);
        if (!profile) {
          const res = createProfile({ id: DEMO_PROFILE_ID, name: tRef.current('auth.demoName'), isDemo: true });
          if (!res.ok) return res;
          profile = res.profile;
        }
        const { value } = loadProfileData(profile.id);
        loadProfile(profile, value ?? createDemoData({ today: todayISO(), lang: langRef.current }));
        return { ok: true, profile };
      },
      signUp({ name, email, currency, startingBalance, withDemo }) {
        if (findProfileByEmail(email)) return { ok: false, errors: { email: 'err.emailTaken' } };
        const res = createProfile({ name, email });
        if (!res.ok) return { ok: false, errors: { form: 'toast.storageError' } };
        const day = todayISO();
        const raw = withDemo
          ? createDemoData({ today: day, lang: langRef.current, currency })
          : createEmptyData({ currency, startingBalance });
        loadProfile(res.profile, withActivity(raw, activity('profile_created', {})));
        return { ok: true, profile: res.profile };
      },
      signIn(email) {
        const profile = findProfileByEmail(email);
        if (!profile) return { ok: false, errors: { email: 'err.profileNotFound' } };
        const { value } = loadProfileData(profile.id);
        loadProfile(profile, value ?? createEmptyData());
        return { ok: true, profile };
      },
      signInProfile(id) {
        const profile = getProfile(id);
        if (!profile) return { ok: false };
        const { value } = loadProfileData(profile.id);
        loadProfile(profile, value ?? (profile.isDemo ? createDemoData({ today: todayISO(), lang: langRef.current }) : createEmptyData()));
        return { ok: true, profile };
      },
      signOut() {
        endSession();
        dispatch({ type: 'load', data: null });
        setSession({ status: 'ready', profile: null });
      },
      updateProfileInfo(id, patch) {
        const res = updateProfile(id, patch);
        if (res.ok) setSession((s) => ({ ...s, profile: res.profile }));
        return res;
      },
      deleteCurrentProfile(id) {
        deleteProfile(id);
        dispatch({ type: 'load', data: null });
        setSession({ status: 'ready', profile: null });
      },
    };
  }, []);

  const value = useMemo(
    () => ({ data, today, status: session.status, profile: session.profile, actions }),
    [data, today, session, actions],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore StoreProvider ichida ishlatilishi kerak');
  return ctx;
}

// Joriy valyuta va tilga bog'langan formatlash funksiyalari
export function useFormat() {
  const { lang } = usePrefs();
  const { data } = useStore();
  const currency = data?.settings.currency || 'UZS';
  return useMemo(
    () => ({
      currency,
      lang,
      symbol: currencySymbol(currency, lang),
      money: (v, o) => formatMoney(v, currency, lang, o),
      compact: (v) => formatMoneyCompact(v, currency, lang),
      compactNumber: (v) => formatCompactNumber(v, lang),
      number: (v, d) => formatNumber(v, lang, d),
      date: (iso, o) => formatDate(iso, lang, o),
      dateShort: (iso) => formatDateShort(iso, lang),
      month: (iso) => formatMonthYear(iso, lang),
      monthShort: (iso, y) => formatMonthShort(iso, lang, y),
      pct: (v, o) => formatPercent(v, lang, o),
      range: (a, b) => formatRange(a, b, lang),
      weekday: (iso) => formatWeekday(iso, lang),
      time: (ts) => formatTime(ts, lang),
    }),
    [currency, lang],
  );
}

// Sahifaga kirishni qayd etish (kunlik vazifalar uchun)
export function useVisit(page) {
  const { actions, data } = useStore();
  const ready = !!data;
  useEffect(() => {
    if (ready) actions.recordVisit(page);
  }, [ready, page, actions]);
}
