// MoneyFlow AI — lokal yordamchi. Neyrotarmoq EMAS: javoblar oldindan yozilgan qoidalar va
// foydalanuvchining haqiqiy ma'lumotlari asosida hisoblanadi. Hech qanday ma'lumot tashqariga yuborilmaydi.
import { addDays, daysInMonth, diffDays, endOfMonth, monthKey, parseISODate, shiftMonthKey, startOfMonth, monthKeyToRange } from './dates';
import {
  averageMonthly, biggestExpense, categoryAverageMonthly, currentBalance, expensesByCategory, filterRange, projectExpense, totalsInRange,
} from './analytics';
import { computeBudgetOverview } from './budgets';
import { goalForecast, goalProgress, goalsSummary } from './goals';
import { monthlyEquivalent } from './recurring';

const DAYS_IN_MONTH = 30.4375;

// Kategoriyalar uchun kalit so'zlar (uch tilda, o'zak ko'rinishida)
const CATEGORY_WORDS = {
  food: ['еда', 'еду', 'еды', 'продукт', 'кафе', 'обед', 'кофе', 'food', 'grocer', 'cafe', 'lunch', 'coffee', 'ovqat', 'oziq', 'kafe', 'tushlik', 'kofe'],
  transport: ['транспорт', 'такси', 'метро', 'автобус', 'transport', 'taxi', 'metro', 'bus', 'taksi'],
  clothes: ['одежд', 'обув', 'clothes', 'clothing', 'shoes', 'kiyim', 'poyabzal'],
  games: ['игр', 'game', "o'yin", 'oyin'],
  entertainment: ['развлеч', 'кино', 'entertainment', 'cinema', 'movie', "ko'ngil", 'kino'],
  study: ['учёб', 'учеб', 'курс', 'книг', 'study', 'course', 'education', 'book', "o'qish", 'kurs', 'kitob', "ta'lim"],
  subscriptions: ['подписк', 'subscription', 'obuna'],
  shopping: ['шопинг', 'покупки', 'shopping', 'xarid'],
  health: ['здоров', 'аптек', 'спортзал', 'health', 'pharmacy', 'gym', "sog'liq", 'dorixona'],
};

const INTENT_WORDS = {
  help: ['помощ', 'что ты умеешь', 'что умеешь', 'help', 'what can you', 'nima qila', 'yordam'],
  overview: ['итог', 'обзор', 'сводк', 'как мои', 'как дела', 'состояни', 'overview', 'summary', 'how am i', 'how are my', 'umumiy', 'holat', 'qanday'],
  overspend: ['перерасход', 'больше всего', 'больше обычного', 'повышен', 'много трачу', 'где трачу', 'overspend', 'spend the most', 'more than usual', 'ortiqcha', "eng ko'p", "ko'p sarf"],
  save: ['эконом', 'сэконом', 'сократ', 'меньше тратить', 'save money', 'saving tip', 'cut ', 'spend less', 'tejash', 'tejab', 'kamroq'],
  plan: ['план', 'откладыв', 'копить', 'накоплен', 'saving plan', 'plan', 'put aside', 'reja', "jamg'ar"],
  eta: ['когда', 'за сколько', 'сколько времени', 'срок', 'when', 'how long', 'qachon', 'qancha vaqt', 'necha oy'],
  daily: ['в день', 'на день', 'ежеднев', 'per day', 'a day', 'daily', 'kuniga', 'kunlik', 'bir kunda'],
  budget: ['бюджет', 'лимит', 'budget', 'limit', 'byudjet', 'cheklov'],
  income: ['доход', 'заработ', 'зарплат', 'income', 'earn', 'salary', 'daromad', 'maosh'],
  biggest: ['дорог', 'крупн', 'самая большая', 'biggest', 'largest', 'most expensive', 'eng qimmat', 'eng katta'],
  balance: ['баланс', 'сколько у меня', 'сколько денег', 'balance', 'how much money', 'balans', 'qancha pul'],
};
const INTENT_ORDER = ['eta', 'daily', 'budget', 'overspend', 'save', 'plan', 'biggest', 'income', 'balance', 'overview', 'help'];

// Kategoriyaga xos tejash ulushi va maslahat kaliti
const SAVING_RATE = { food: 0.15, transport: 0.15, clothes: 0.2, games: 0.25, entertainment: 0.2, study: 0.05, subscriptions: 0.3, shopping: 0.25, health: 0.05, other: 0.1 };

export function parseAmountFromText(text) {
  const re = /(\d{1,3}(?:[\s ]\d{3})+|\d+(?:[.,]\d+)?)\s*(млн|миллион\w*|mln|million|m\b|тыс\w*|k\b|к\b|ming|thousand)?/gi;
  let best = null;
  let m;
  while ((m = re.exec(text)) !== null) {
    let n = Number(m[1].replace(/[\s ]/g, '').replace(',', '.'));
    const unit = (m[2] || '').toLowerCase();
    if (/^(млн|миллион|mln|million|m)/.test(unit)) n *= 1e6;
    else if (/^(тыс|k|к|ming|thousand)/.test(unit)) n *= 1e3;
    if (Number.isFinite(n) && n > 0 && (!best || n > best)) best = n;
  }
  return best;
}

function normalize(text) {
  return ` ${String(text || '').toLowerCase().replace(/[‘’ʻʼ`]/g, "'").replace(/ё/g, 'е')} `;
}

function hits(q, words) {
  return words.reduce((n, w) => n + (q.includes(w.replace(/ё/g, 'е')) ? 1 : 0), 0);
}

export function detectIntent(question, goals) {
  const q = normalize(question);
  const amount = parseAmountFromText(q);
  const goal = goals.find((g) => {
    const name = g.name.toLowerCase();
    return name.length >= 3 && (q.includes(name) || name.split(/\s+/).some((w) => w.length >= 4 && q.includes(w)));
  });
  const scores = Object.fromEntries(Object.entries(INTENT_WORDS).map(([k, words]) => [k, hits(q, words)]));
  const category = Object.keys(CATEGORY_WORDS).find((c) => hits(q, CATEGORY_WORDS[c]) > 0);

  if (goal && (scores.eta || scores.plan || hits(q, ['накоп', 'save', "yig'", 'jamg']))) return { intent: 'eta', goal, amount };
  if (scores.eta && (amount || goal)) return { intent: 'eta', goal, amount };
  if (amount && hits(q, ['накоп', 'save up', "yig'", 'jamg', 'копить'])) return { intent: 'eta', amount };
  if (category && !scores.budget) return { intent: 'category', category, save: scores.save > 0 };
  let best = null;
  for (const k of INTENT_ORDER) if (scores[k] > 0 && (!best || scores[k] > scores[best])) best = k;
  if (best === 'eta' && !goal && !amount) return { intent: 'eta' };
  return { intent: best || 'unknown', goal, amount };
}

export function createAssistant({ data, today, t, f }) {
  const txs = data.transactions;
  const monthStart = startOfMonth(today);
  const d = parseISODate(today);
  const dim = daysInMonth(d.getFullYear(), d.getMonth());
  const elapsed = diffDays(monthStart, today) + 1;
  const daysLeft = dim - elapsed + 1;
  const cur = totalsInRange(txs, monthStart, today);
  const avg = averageMonthly(txs, today, 3);
  const balance = currentBalance(txs, data.settings.startingBalance, today);
  const goals = goalsSummary(data.goals);
  const free = balance - goals.saved;
  const curCats = expensesByCategory(txs, monthStart, today);
  const last30 = expensesByCategory(txs, addDays(today, -29), today);
  const budget = computeBudgetOverview(data, today);
  const plannedLeft = data.plans.filter((p) => p.date >= today && p.date <= endOfMonth(today)).reduce((s, p) => s + p.amount, 0);
  const cat = (id) => t(`cat.${id}`);

  // Joriy oy prognozi o'rtacha oyga nisbatan oshgan kategoriyalar
  const increased = curCats
    .map((c) => {
      const usual = categoryAverageMonthly(txs, c.category, today, 3);
      // 1–2 ta yirik xarid kengaytirilmaydi — haqiqiy summa bilan solishtiriladi
      const projected = c.count <= 2 ? c.amount : projectExpense(txs, data.recurring, monthStart, endOfMonth(today), today, c.category);
      return { ...c, usual, projected, change: usual ? ((projected - usual) / usual) * 100 : null };
    })
    .filter((c) => c.usual && elapsed >= 5 && c.change > 15 && c.projected - c.usual > Math.max(avg.expense * 0.02, 1))
    .sort((a, b) => b.projected - b.usual - (a.projected - a.usual));

  const monthlyNet = avg.net;
  const subscriptionRules = data.recurring.filter((r) => r.active && r.type === 'expense' && r.category === 'subscriptions');

  // ---------- Avtomatik tahlil kartalari ----------
  function insights() {
    const list = [];
    if (!txs.length) return list;
    if (increased.length) {
      const c = increased[0];
      list.push({
        id: 'increase', tone: 'warning', icon: 'TrendingUp',
        title: t('ai.ins.increaseTitle', { category: cat(c.category), pct: Math.round(c.change) }),
        text: t('ai.ins.increaseText', { projected: f.money(Math.round(c.projected)), usual: f.money(Math.round(c.usual)) }),
      });
    }
    if (cur.income > 0) {
      const rate = Math.round((cur.net / cur.income) * 100);
      list.push(
        rate >= 0
          ? { id: 'rate', tone: rate >= 10 ? 'success' : 'info', icon: 'PiggyBank', title: t('ai.ins.rateTitle', { pct: rate }), text: t(rate >= 10 ? 'ai.ins.rateGood' : 'ai.ins.rateLow') }
          : { id: 'rate', tone: 'danger', icon: 'TriangleAlert', title: t('ai.ins.negativeTitle', { amount: f.money(-cur.net) }), text: t('ai.ins.negativeText') },
      );
    }
    const subTotal = subscriptionRules.reduce((s, r) => s + monthlyEquivalent(r), 0);
    if (subTotal > 0) {
      list.push({ id: 'subs', tone: 'info', icon: 'MonitorPlay', title: t('ai.ins.subsTitle', { amount: f.money(Math.round(subTotal)), count: subscriptionRules.length }), text: t('ai.ins.subsText', { year: f.money(Math.round(subTotal * 12)) }) });
    }
    const required = data.goals.reduce((s, g) => {
      const fc = goalForecast(g, today);
      return s + (fc.requiredMonthly && !fc.done ? fc.requiredMonthly : 0);
    }, 0);
    if (required > 0) {
      const ok = monthlyNet >= required;
      list.push({
        id: 'goals', tone: ok ? 'success' : 'warning', icon: 'Target',
        title: t('ai.ins.goalsTitle', { amount: f.money(Math.ceil(required)) }),
        text: t(ok ? 'ai.ins.goalsOk' : 'ai.ins.goalsShort', { net: f.money(Math.round(Math.max(monthlyNet, 0))) }),
      });
    }
    if (budget.overall) {
      list.push({ id: 'daily', tone: budget.overall.level === 'ok' ? 'info' : 'warning', icon: 'Coins', title: t('ai.ins.dailyTitle', { amount: f.money(Math.floor(budget.safeDaily)) }), text: t('ai.ins.dailyText', { days: budget.daysLeft }) });
    }
    return list.slice(0, 4);
  }

  // ---------- Javoblar ----------
  const text = (s) => ({ type: 'text', text: s });
  const tip = (s) => ({ type: 'tip', text: s });
  const listBlock = (items) => ({ type: 'list', items });

  function overview() {
    if (!txs.length) return [text(t('ai.noData'))];
    const blocks = [
      text(t('ai.overview.intro', { month: f.month(today) })),
      listBlock([
        { label: t('tx.incomePlural'), value: f.money(cur.income), tone: 'income' },
        { label: t('tx.expensePlural'), value: f.money(cur.expense), tone: 'expense' },
        { label: t('tx.difference'), value: f.money(cur.net, { sign: true }), tone: cur.net >= 0 ? 'income' : 'expense' },
        { label: t('dash.totalBalance'), value: f.money(balance) },
        { label: t('dash.free'), value: f.money(free) },
      ]),
    ];
    if (avg.expense > 0) {
      const projected = projectExpense(txs, data.recurring, monthStart, endOfMonth(today), today);
      const diff = ((projected - avg.expense) / avg.expense) * 100;
      blocks.push(text(t(diff > 5 ? 'ai.overview.above' : diff < -5 ? 'ai.overview.below' : 'ai.overview.same', { projected: f.money(Math.round(projected)), pct: Math.abs(Math.round(diff)), avg: f.money(Math.round(avg.expense)) })));
    }
    if (curCats[0]) blocks.push(text(t('ai.overview.top', { category: cat(curCats[0].category), amount: f.money(curCats[0].amount), pct: Math.round(curCats[0].share) })));
    return blocks;
  }

  function overspend() {
    if (!txs.length) return [text(t('ai.noData'))];
    if (elapsed < 5 || !increased.length) {
      const top = curCats.slice(0, 3);
      return [
        text(t(elapsed < 5 ? 'ai.overspend.early' : 'ai.overspend.none')),
        ...(top.length ? [listBlock(top.map((c) => ({ label: cat(c.category), value: `${f.money(c.amount)} · ${f.pct(c.share)}` })))] : []),
      ];
    }
    return [
      text(t('ai.overspend.intro')),
      listBlock(increased.slice(0, 4).map((c) => ({ label: cat(c.category), value: t('ai.overspend.item', { projected: f.compact(c.projected), usual: f.compact(c.usual), pct: Math.round(c.change) }), tone: 'expense' }))),
      tip(t('ai.overspend.tip')),
    ];
  }

  function savingTips(onlyCategory) {
    const base = (last30.length ? last30 : curCats).filter((c) => !onlyCategory || c.category === onlyCategory);
    if (!base.length) return [text(t('ai.noData'))];
    const items = base.slice(0, onlyCategory ? 1 : 3).map((c) => {
      const rate = SAVING_RATE[c.category] ?? 0.1;
      return { category: c.category, amount: c.amount, saving: c.amount * rate, rate };
    });
    const total = items.reduce((s, i) => s + i.saving, 0);
    const blocks = [text(t(onlyCategory ? 'ai.save.introCategory' : 'ai.save.intro'))];
    for (const i of items) {
      blocks.push({
        type: 'card',
        title: `${cat(i.category)} · ${f.money(i.amount)} ${t('ai.per30')}`,
        text: t(`ai.tip.${i.category}`),
        meta: t('ai.save.potential', { amount: f.money(Math.round(i.saving)), pct: Math.round(i.rate * 100) }),
      });
    }
    if (!onlyCategory && subscriptionRules.length) blocks.push(tip(t('ai.save.subs', { count: subscriptionRules.length })));
    if (!onlyCategory) blocks.push(text(t('ai.save.total', { amount: f.money(Math.round(total)), year: f.money(Math.round(total * 12)) })));
    blocks.push({ type: 'note', text: t('ai.optional') });
    return blocks;
  }

  function savingsPlan() {
    if (!txs.length) return [text(t('ai.noData'))];
    const blocks = [];
    const income = avg.income || cur.income;
    if (income > 0) {
      blocks.push(text(t('ai.plan.intro', { income: f.money(Math.round(income)), net: f.money(Math.round(monthlyNet)) })));
      blocks.push(
        listBlock([
          { label: t('ai.plan.save10'), value: f.money(Math.round(income * 0.1)) },
          { label: t('ai.plan.save20'), value: f.money(Math.round(income * 0.2)) },
          { label: t('ai.plan.currentNet'), value: f.money(Math.round(monthlyNet)), tone: monthlyNet >= 0 ? 'income' : 'expense' },
        ]),
      );
    }
    const active = data.goals.filter((g) => !goalProgress(g).done);
    if (active.length) {
      const rows = active.map((g) => {
        const fc = goalForecast(g, today);
        const value = fc.requiredMonthly
          ? t('ai.plan.goalNeed', { amount: f.money(Math.ceil(fc.requiredMonthly)), date: f.date(g.deadline) })
          : monthlyNet > 0
            ? t('ai.plan.goalEta', { months: Math.ceil(fc.remaining / monthlyNet) })
            : t('ai.plan.goalLeft', { amount: f.money(fc.remaining) });
        return { label: g.name, value };
      });
      blocks.push(text(t('ai.plan.goals')));
      blocks.push(listBlock(rows));
      const required = active.reduce((s, g) => s + (goalForecast(g, today).requiredMonthly || 0), 0);
      if (required > 0) blocks.push(tip(t(monthlyNet >= required ? 'ai.plan.enough' : 'ai.plan.notEnough', { required: f.money(Math.ceil(required)), net: f.money(Math.round(Math.max(0, monthlyNet))) })));
    } else {
      blocks.push(tip(t('ai.plan.noGoals')));
    }
    blocks.push({ type: 'note', text: t('ai.optional') });
    return blocks;
  }

  function eta({ goal, amount }) {
    if (goal) {
      const fc = goalForecast(goal, today);
      if (fc.done) return [text(t('ai.eta.done', { name: goal.name }))];
      const blocks = [text(t('ai.eta.goalIntro', { name: goal.name, remaining: f.money(fc.remaining), pct: Math.round(fc.pct) }))];
      const rows = [];
      if (fc.etaDate) rows.push({ label: t(fc.basis === 'plan' ? 'ai.eta.byPlan' : 'ai.eta.byHistory'), value: f.date(fc.etaDate) });
      if (monthlyNet > 0) rows.push({ label: t('ai.eta.byNet', { net: f.compact(monthlyNet) }), value: f.date(addDays(today, Math.ceil((fc.remaining / monthlyNet) * DAYS_IN_MONTH))) });
      if (fc.requiredMonthly) rows.push({ label: t('ai.eta.toDeadline', { date: f.date(goal.deadline) }), value: `${f.money(Math.ceil(fc.requiredMonthly))} ${t('ai.perMonth')}` });
      if (rows.length) blocks.push(listBlock(rows));
      else blocks.push(text(t('ai.eta.noRate')));
      return blocks;
    }
    if (amount) {
      const rows = [];
      if (monthlyNet > 0) rows.push({ label: t('ai.eta.byNet', { net: f.compact(monthlyNet) }), value: t('ai.eta.months', { months: Math.ceil(amount / monthlyNet), date: f.date(addDays(today, Math.ceil((amount / monthlyNet) * DAYS_IN_MONTH))) }) });
      const income = avg.income || cur.income;
      if (income > 0) {
        rows.push({ label: t('ai.eta.with10', { amount: f.compact(income * 0.1) }), value: t('ai.eta.monthsShort', { months: Math.ceil(amount / (income * 0.1)) }) });
        rows.push({ label: t('ai.eta.with20', { amount: f.compact(income * 0.2) }), value: t('ai.eta.monthsShort', { months: Math.ceil(amount / (income * 0.2)) }) });
      }
      if (!rows.length) return [text(t('ai.eta.amountNoData', { amount: f.money(amount) }))];
      return [text(t('ai.eta.amountIntro', { amount: f.money(amount) })), listBlock(rows), { type: 'note', text: t('ai.eta.note') }];
    }
    return [text(t('ai.eta.ask'))];
  }

  function daily() {
    if (budget.overall) {
      return [
        text(t('ai.daily.budget', { remaining: f.money(budget.overall.remaining), days: budget.daysLeft })),
        listBlock([
          { label: t('budget.safeDaily'), value: f.money(Math.floor(budget.safeDaily)), tone: 'income' },
          { label: t('budget.forecast'), value: f.money(Math.round(budget.forecast)), tone: budget.forecast > budget.overall.limit ? 'expense' : undefined },
        ]),
        ...(plannedLeft ? [tip(t('ai.daily.planned', { amount: f.money(plannedLeft) }))] : []),
      ];
    }
    const expectedIncome = Math.max(cur.income, avg.income);
    const available = expectedIncome - cur.expense - plannedLeft;
    if (expectedIncome <= 0) return [text(t('ai.daily.noIncome', { free: f.money(free) }))];
    return [
      text(t('ai.daily.noBudget')),
      listBlock([
        { label: t('ai.daily.expected'), value: f.money(Math.round(expectedIncome)) },
        { label: t('ai.daily.spent'), value: f.money(cur.expense), tone: 'expense' },
        ...(plannedLeft ? [{ label: t('ai.daily.plannedLabel'), value: f.money(plannedLeft) }] : []),
        { label: t('budget.safeDaily'), value: f.money(Math.max(0, Math.floor(available / Math.max(daysLeft, 1)))), tone: 'income' },
      ]),
      tip(t('ai.daily.setBudget')),
    ];
  }

  function budgetStatus() {
    if (!budget.hasBudget) {
      return [text(t('ai.budget.none')), ...(avg.expense > 0 ? [tip(t('ai.budget.suggest', { amount: f.money(Math.round(avg.expense)) }))] : [])];
    }
    const items = [];
    if (budget.overall) items.push({ label: t('budget.overall'), value: `${f.pct(budget.overall.pct)} · ${t('budget.leftShort', { amount: f.compact(budget.overall.remaining) })}`, tone: budget.overall.level === 'ok' ? undefined : 'expense' });
    for (const c of budget.categories.slice(0, 5)) items.push({ label: cat(c.category), value: `${f.pct(c.pct)} · ${f.compact(c.spent)} / ${f.compact(c.limit)}`, tone: c.level === 'ok' ? undefined : 'expense' });
    const blocks = [text(t('ai.budget.intro', { days: budget.daysLeft })), listBlock(items)];
    const hot = budget.categories.filter((c) => c.level !== 'ok');
    if (hot.length) blocks.push(tip(t('ai.budget.hot', { list: hot.map((c) => cat(c.category)).join(', ') })));
    return blocks;
  }

  function categoryAnswer(category, wantsSaving) {
    const c = curCats.find((x) => x.category === category);
    const prevKey = shiftMonthKey(monthKey(today), -1);
    const pr = monthKeyToRange(prevKey);
    const prevAmount = filterRange(txs, pr.start, pr.end).filter((x) => x.type === 'expense' && x.category === category).reduce((s, x) => s + x.amount, 0);
    const usual = categoryAverageMonthly(txs, category, today, 3);
    const blocks = [
      text(t('ai.category.intro', { category: cat(category) })),
      listBlock([
        { label: f.month(today), value: c ? t('ai.category.value', { amount: f.money(c.amount), count: c.count }) : f.money(0) },
        { label: f.month(prevKey), value: f.money(prevAmount) },
        ...(usual !== null ? [{ label: t('ai.category.avg'), value: f.money(Math.round(usual)) }] : []),
        ...(c ? [{ label: t('ai.category.share'), value: f.pct(c.share) }] : []),
      ]),
    ];
    const limit = data.budgets.categories[category];
    if (limit) {
      const st = budget.categories.find((x) => x.category === category);
      if (st) blocks.push(text(t('ai.category.limit', { pct: Math.round(st.pct), limit: f.money(limit) })));
    }
    const projected = c ? projectExpense(txs, data.recurring, monthStart, endOfMonth(today), today, category) : 0;
    if (wantsSaving || (usual && projected > usual * 1.15)) blocks.push(...savingTips(category).slice(1));
    return blocks;
  }

  function income() {
    const range = { start: addDays(today, -89), end: today };
    const list = filterRange(txs, range.start, range.end).filter((x) => x.type === 'income');
    if (!list.length) return [text(t('ai.income.none'))];
    const by = {};
    for (const x of list) by[x.category] = (by[x.category] || 0) + x.amount;
    return [
      text(t('ai.income.intro', { month: f.money(cur.income), avg: f.money(Math.round(avg.income)) })),
      listBlock(Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: cat(k), value: f.money(v), tone: 'income' }))),
      { type: 'note', text: t('ai.income.note') },
    ];
  }

  function biggest() {
    const m = biggestExpense(txs, monthStart, today);
    const q = biggestExpense(txs, addDays(today, -89), today);
    if (!m && !q) return [text(t('ai.noData'))];
    const rows = [];
    if (m) rows.push({ label: f.month(today), value: `${m.title} · ${f.money(m.amount)} · ${f.dateShort(m.date)}` });
    if (q && q.id !== m?.id) rows.push({ label: t('ai.biggest.quarter'), value: `${q.title} · ${f.money(q.amount)} · ${f.dateShort(q.date)}` });
    return [text(t('ai.biggest.intro')), listBlock(rows)];
  }

  function balanceAnswer() {
    return [
      listBlock([
        { label: t('dash.totalBalance'), value: f.money(balance) },
        { label: t('dash.inGoals'), value: f.money(goals.saved) },
        { label: t('dash.free'), value: f.money(free), tone: free >= 0 ? 'income' : 'expense' },
        ...(plannedLeft ? [{ label: t('ai.daily.plannedLabel'), value: f.money(plannedLeft) }] : []),
      ]),
      ...(free < 0 ? [{ type: 'note', text: t('ai.balance.negative') }] : []),
    ];
  }

  function help() {
    return [text(t('ai.help.intro')), listBlock(['overview', 'overspend', 'save', 'plan', 'eta', 'daily', 'budget', 'category'].map((k) => ({ label: t(`ai.help.${k}`), value: '' })))];
  }

  function answer(question) {
    const det = detectIntent(question, data.goals);
    let blocks;
    switch (det.intent) {
      case 'overview': blocks = overview(); break;
      case 'overspend': blocks = overspend(); break;
      case 'save': blocks = savingTips(); break;
      case 'plan': blocks = savingsPlan(); break;
      case 'eta': blocks = eta(det); break;
      case 'daily': blocks = daily(); break;
      case 'budget': blocks = budgetStatus(); break;
      case 'category': blocks = categoryAnswer(det.category, det.save); break;
      case 'income': blocks = income(); break;
      case 'biggest': blocks = biggest(); break;
      case 'balance': blocks = balanceAnswer(); break;
      case 'help': blocks = help(); break;
      default: blocks = [text(t('ai.unknown')), ...help().slice(1)];
    }
    return { intent: det.intent, blocks };
  }

  return { insights, answer };
}

export const SUGGESTIONS = ['overview', 'overspend', 'save', 'plan', 'daily', 'budget', 'goal'];
