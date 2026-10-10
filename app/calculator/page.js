'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Calculator, ShoppingCart, Clock, PiggyBank, RefreshCw, CircleCheck, TriangleAlert, CircleX, Target, Info } from 'lucide-react';
import { useStore, useFormat, useVisit } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useToast } from '@/components/Toast';
import { PageHeader, Field } from '@/components/ui/primitives';
import AmountInput from '@/components/ui/AmountInput';
import { addDays, addMonths } from '@/lib/dates';
import { averageDailyExpense, averageMonthly, currentBalance } from '@/lib/analytics';
import { goalForecast, goalProgress, goalsSummary } from '@/lib/goals';
import { upcomingOccurrences } from '@/lib/recurring';

const DAYS_IN_MONTH = 30.4375;
const num = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

export default function CalculatorPage() {
  const { data, today, actions } = useStore();
  const { t, tp } = usePrefs();
  const f = useFormat();
  const toast = useToast();
  useVisit('calculator');

  // Foydalanuvchi ma'lumotlaridan olingan boshlang'ich qiymatlar
  const defaults = useMemo(() => {
    const balance = currentBalance(data.transactions, data.settings.startingBalance, today);
    const free = Math.max(0, balance - goalsSummary(data.goals).saved);
    const horizon = addDays(today, 30);
    const plans = data.plans.filter((p) => p.date >= today && p.date <= horizon);
    const recurring = upcomingOccurrences(data.recurring.filter((r) => r.type === 'expense'), addDays(today, 1), horizon);
    const incomes = upcomingOccurrences(data.recurring.filter((r) => r.type === 'income'), addDays(today, 1), horizon);
    const avg = averageMonthly(data.transactions, today, 3);
    return {
      free: Math.round(free),
      plansSum: plans.reduce((s, p) => s + p.amount, 0),
      recurringSum: recurring.reduce((s, o) => s + o.rule.amount, 0),
      plansCount: plans.length,
      recurringCount: recurring.length,
      incomeSum: incomes.reduce((s, o) => s + o.rule.amount, 0),
      incomeCount: incomes.length,
      capacity: Math.max(0, Math.round(avg.net)),
      avgDaily: averageDailyExpense(data.transactions, addDays(today, -29), today, today),
    };
  }, [data, today]);

  const activeGoals = data.goals.filter((g) => !goalProgress(g).done);
  const goalMonthly = (g) => {
    const fc = goalForecast(g, today);
    return g.monthlyPlan || (fc.requiredMonthly ? Math.ceil(fc.requiredMonthly) : 0);
  };

  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [available, setAvailable] = useState(String(defaults.free));
  const [mandatory, setMandatory] = useState(String(defaults.plansSum + defaults.recurringSum));
  const [income, setIncome] = useState(String(defaults.incomeSum));
  const [capacity, setCapacity] = useState(String(defaults.capacity));
  const [protectedGoals, setProtectedGoals] = useState(() => activeGoals.filter((g) => goalMonthly(g) > 0).map((g) => g.id));
  const [created, setCreated] = useState(false);

  const r = useMemo(() => {
    const p = num(price);
    const avail = num(available);
    const mand = num(mandatory);
    const inc = num(income);
    const cap = num(capacity);
    const reserve = activeGoals.filter((g) => protectedGoals.includes(g.id)).reduce((s, g) => s + goalMonthly(g), 0);
    // 30 kunlik oqim: mavjud balans + kutilayotgan tushumlar − majburiy xarajatlar − maqsadlar uchun ajratma
    const base = avail + inc - mand;
    const freeBefore = base - reserve;
    const freeAfter = freeBefore - p;
    const afterPurchase = avail - p;
    const eatsReserve = freeAfter < 0 && base - p >= 0 ? Math.min(reserve, -freeAfter) : freeAfter < 0 ? reserve : 0;
    const shortfall = base - p < 0 ? -(base - p) : 0;
    const delayDays = reserve > 0 && eatsReserve > 0 ? Math.ceil((eatsReserve / reserve) * DAYS_IN_MONTH) : 0;
    let status = 'none';
    if (p > 0) {
      if (shortfall > 0) status = 'short';
      else if (freeAfter < 0) status = 'goals';
      else if (freeAfter < Math.max(freeBefore * 0.15, defaults.avgDaily * 5)) status = 'tight';
      else status = 'ok';
    }
    // Kutish varianti: bir oy kutilsa, o'rtacha oylik qoldiq qo'shiladi
    const months = cap > 0 && p > 0 ? Math.ceil(p / cap) : null;
    return {
      p, avail, inc, mand, reserve, base, freeBefore, freeAfter, afterPurchase, eatsReserve, shortfall, delayDays, status,
      waitFree: freeAfter + cap, waitDate: addMonths(today, 1),
      months, saveDate: months ? addDays(today, Math.ceil(months * DAYS_IN_MONTH)) : null,
      weekly: cap > 0 ? cap / (DAYS_IN_MONTH / 7) : 0,
      shareOfFree: freeBefore > 0 ? (p / freeBefore) * 100 : null,
      daysOfSpending: defaults.avgDaily > 0 ? p / defaults.avgDaily : null,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [price, available, income, mandatory, capacity, protectedGoals, defaults, today]);

  const resetDefaults = () => {
    setAvailable(String(defaults.free));
    setMandatory(String(defaults.plansSum + defaults.recurringSum));
    setIncome(String(defaults.incomeSum));
    setCapacity(String(defaults.capacity));
    toast.info(t('calc.refilled'));
  };

  const createGoal = () => {
    const res = actions.addGoal({ name: name.trim() || t('calc.defaultGoalName'), target: r.p, saved: '', deadline: r.saveDate || '', monthlyPlan: num(capacity) || '', icon: 'Target', color: 'teal' });
    if (res.ok) {
      setCreated(true);
      toast.success(t('toast.goalCreated', { name: res.goal.name }));
    } else toast.error(t('toast.checkForm'));
  };

  const STATUS = {
    ok: { icon: CircleCheck, tone: 'success', key: 'calc.statusOk' },
    tight: { icon: TriangleAlert, tone: 'warning', key: 'calc.statusTight' },
    goals: { icon: TriangleAlert, tone: 'warning', key: 'calc.statusGoals' },
    short: { icon: CircleX, tone: 'danger', key: 'calc.statusShort' },
  };
  const st = STATUS[r.status];
  const total = Math.max(r.avail + r.inc, r.mand + r.reserve + r.p, 1);
  const seg = (v) => `${Math.max(0, (v / total) * 100)}%`;

  return (
    <div className="page">
      <PageHeader title={t('nav.calculator')} subtitle={t('calc.subtitle')} />

      <section className="grid grid-calc">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <ShoppingCart size={18} /> {t('calc.inputs')}
            </h2>
            <button type="button" className="btn btn-ghost btn-sm" onClick={resetDefaults}>
              <RefreshCw size={14} /> {t('calc.fromData')}
            </button>
          </div>
          <div className="form-grid">
            <Field label={t('calc.name')} optional htmlFor="calc-name">
              <input id="calc-name" className="input" value={name} maxLength={60} placeholder={t('calc.namePlaceholder')} onChange={(e) => setName(e.target.value)} />
            </Field>
            <Field label={t('calc.price')} htmlFor="calc-price">
              <AmountInput id="calc-price" value={price} onChange={(v) => { setPrice(v); setCreated(false); }} />
            </Field>
            <Field label={t('calc.available')} hint={t('calc.availableHint')} htmlFor="calc-available">
              <AmountInput id="calc-available" value={available} onChange={setAvailable} />
            </Field>
            <Field label={t('calc.income')} hint={t('calc.incomeHint', { count: defaults.incomeCount })} htmlFor="calc-income">
              <AmountInput id="calc-income" value={income} onChange={setIncome} />
            </Field>
            <Field
              label={t('calc.mandatory')}
              hint={t('calc.mandatoryHint', { plans: defaults.plansCount, recurring: defaults.recurringCount })}
              htmlFor="calc-mandatory"
            >
              <AmountInput id="calc-mandatory" value={mandatory} onChange={setMandatory} />
            </Field>
            <Field label={t('calc.capacity')} hint={t('calc.capacityHint')} htmlFor="calc-capacity">
              <AmountInput id="calc-capacity" value={capacity} onChange={setCapacity} />
            </Field>
            <div className="field">
              <span className="field-label">{t('calc.protectGoals')}</span>
              {activeGoals.length === 0 ? (
                <span className="muted small">
                  {t('calc.noGoals')} <Link href="/savings">{t('goals.create')}</Link>
                </span>
              ) : (
                <div className="check-list">
                  {activeGoals.map((g) => (
                    <label key={g.id} className="check-item">
                      <input
                        type="checkbox"
                        checked={protectedGoals.includes(g.id)}
                        onChange={(e) => setProtectedGoals((list) => (e.target.checked ? [...list, g.id] : list.filter((x) => x !== g.id)))}
                      />
                      <span>{g.name}</span>
                      <span className="muted small ml-auto">{goalMonthly(g) ? `${f.money(goalMonthly(g))} ${t('ai.perMonth')}` : t('calc.noPlan')}</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="stack">
          {r.p <= 0 ? (
            <div className="card calc-placeholder">
              <Calculator size={32} />
              <h3>{t('calc.placeholderTitle')}</h3>
              <p className="muted">{t('calc.placeholderText')}</p>
            </div>
          ) : (
            <>
              <div className={`card calc-result tone-${st.tone}`}>
                <div className="calc-status">
                  <st.icon size={20} />
                  <strong>{t(st.key, { amount: f.money(r.status === 'short' ? r.shortfall : r.eatsReserve) })}</strong>
                </div>
                <div className="calc-bar" aria-hidden="true">
                  <span className="seg seg-mandatory" style={{ width: seg(Math.min(r.mand, r.avail + r.inc)) }} />
                  <span className="seg seg-goals" style={{ width: seg(Math.min(r.reserve, Math.max(0, r.base))) }} />
                  <span className="seg seg-purchase" style={{ width: seg(r.p) }} />
                  <span className="seg seg-free" style={{ width: seg(Math.max(0, r.freeAfter)) }} />
                </div>
                <div className="calc-legend">
                  <span><i className="seg-mandatory" /> {t('calc.legendMandatory')}</span>
                  <span><i className="seg-goals" /> {t('calc.legendGoals')}</span>
                  <span><i className="seg-purchase" /> {t('calc.legendPurchase')}</span>
                  <span><i className="seg-free" /> {t('calc.legendFree')}</span>
                </div>
                <ul className="answer-list">
                  <li>
                    <span>{t('calc.balanceAfter')}</span>
                    <strong className={r.afterPurchase < 0 ? 'text-expense' : ''}>{f.money(r.afterPurchase)}</strong>
                  </li>
                  <li>
                    <span>{t('calc.freeBefore')}</span>
                    <strong>{f.money(r.freeBefore)}</strong>
                  </li>
                  <li>
                    <span>{t('calc.freeAfter')}</span>
                    <strong className={r.freeAfter < 0 ? 'text-expense' : 'text-income'}>{f.money(r.freeAfter)}</strong>
                  </li>
                  {r.shareOfFree !== null && (
                    <li>
                      <span>{t('calc.shareOfFree')}</span>
                      <strong>{r.shareOfFree > 300 ? '> 300%' : f.pct(r.shareOfFree)}</strong>
                    </li>
                  )}
                  {r.daysOfSpending !== null && (
                    <li>
                      <span>{t('calc.daysOfSpending')}</span>
                      <strong>
                        ≈ {Math.round(r.daysOfSpending)} {tp('unit.days', Math.round(r.daysOfSpending))}
                      </strong>
                    </li>
                  )}
                </ul>
                {r.delayDays > 0 && (
                  <div className="answer-tip">
                    <Target size={16} />
                    <span>{t('calc.goalDelay', { days: r.delayDays, amount: f.money(r.eatsReserve) })}</span>
                  </div>
                )}
              </div>

              <div className="calc-options">
                <div className="card calc-option">
                  <div className="calc-option-head">
                    <ShoppingCart size={18} />
                    <strong>{t('calc.optNow')}</strong>
                  </div>
                  <p className="muted small">{t('calc.optNowText', { free: f.money(r.freeAfter) })}</p>
                </div>
                <div className="card calc-option">
                  <div className="calc-option-head">
                    <Clock size={18} />
                    <strong>{t('calc.optWait')}</strong>
                  </div>
                  <p className="muted small">
                    {t('calc.optWaitText', {
                      date: f.date(r.waitDate),
                      income: f.money(num(capacity)),
                      free: f.money(Math.round(r.waitFree)),
                    })}
                  </p>
                </div>
                <div className="card calc-option">
                  <div className="calc-option-head">
                    <PiggyBank size={18} />
                    <strong>{t('calc.optSave')}</strong>
                  </div>
                  {r.months ? (
                    <>
                      <p className="muted small">
                        {t('calc.optSaveText', { amount: f.money(num(capacity)), weekly: f.money(Math.ceil(r.weekly)), months: r.months, date: f.date(r.saveDate) })}
                      </p>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={createGoal} disabled={created}>
                        <Target size={15} /> {created ? t('calc.goalCreated') : t('calc.createGoal')}
                      </button>
                    </>
                  ) : (
                    <p className="muted small">{t('calc.optSaveNoCapacity')}</p>
                  )}
                </div>
              </div>
              <p className="muted small calc-note">
                <Info size={14} /> {t('calc.disclaimer')}
              </p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
