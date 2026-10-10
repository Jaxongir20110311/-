'use client';

import { useMemo, useState } from 'react';
import { ChartSpline, Target, Flag, Sigma, Info } from 'lucide-react';
import { useStore, useFormat, useVisit } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useToast } from '@/components/Toast';
import { PageHeader, Field, Segmented, ProgressBar } from '@/components/ui/primitives';
import AmountInput from '@/components/ui/AmountInput';
import AreaTrendChart from '@/components/charts/AreaTrendChart';
import { addDays, addMonths, diffDays } from '@/lib/dates';
import { averageMonthly } from '@/lib/analytics';
import { goalProgress } from '@/lib/goals';

const MAX_MONTHS = 120;
const num = (v) => {
  const n = Number(String(v ?? '').replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

// N-chi to'ldirish sanasi (birinchisi — bir davrdan keyin)
function contributionDate(today, frequency, n) {
  if (frequency === 'weekly') return addDays(today, 7 * n);
  if (frequency === 'biweekly') return addDays(today, 14 * n);
  return addMonths(today, n);
}

function contributionsBy(today, frequency, date) {
  const days = diffDays(today, date);
  if (days <= 0) return 0;
  if (frequency === 'weekly') return Math.floor(days / 7);
  if (frequency === 'biweekly') return Math.floor(days / 14);
  let n = 0;
  while (n < MAX_MONTHS * 2 && contributionDate(today, frequency, n + 1) <= date) n += 1;
  return n;
}

export default function SimulatorPage() {
  const { data, today, actions } = useStore();
  const { t, tp } = usePrefs();
  const f = useFormat();
  const toast = useToast();
  useVisit('simulator');

  const firstGoal = data.goals.find((g) => !goalProgress(g).done);
  const avg = useMemo(() => averageMonthly(data.transactions, today, 3), [data.transactions, today]);
  const fallback = f.currency === 'UZS' ? 500000 : 50;
  const [current, setCurrent] = useState(String(firstGoal ? firstGoal.saved : 0));
  const [amount, setAmount] = useState(String(Math.max(Math.round(avg.net * 0.5), 0) || fallback));
  const [frequency, setFrequency] = useState('monthly');
  const [target, setTarget] = useState(firstGoal ? String(firstGoal.target) : String(fallback * 20));
  const [term, setTerm] = useState(12);
  const [goalId, setGoalId] = useState(firstGoal?.id || '');

  const sim = useMemo(() => {
    const c = num(current);
    const a = num(amount);
    const tg = num(target);
    const valueAt = (date) => c + a * contributionsBy(today, frequency, date);
    const checkpoints = [1, 3, 6, 12].map((m) => {
      const date = addMonths(today, m);
      return { months: m, date, value: valueAt(date), count: contributionsBy(today, frequency, date) };
    });
    const termDate = addMonths(today, term);
    const termCount = contributionsBy(today, frequency, termDate);
    const series = [];
    for (let m = 0; m <= term; m += 1) {
      const date = addMonths(today, m);
      series.push({ key: date, value: valueAt(date), contributed: a * contributionsBy(today, frequency, date) });
    }
    let reach = null;
    if (tg > 0) {
      if (c >= tg) reach = { date: today, count: 0 };
      else if (a > 0) {
        const n = Math.ceil((tg - c) / a);
        reach = n <= 2000 ? { date: contributionDate(today, frequency, n), count: n } : null;
      }
    }
    const required = tg > c && termCount > 0 ? (tg - c) / termCount : 0;
    return { c, a, tg, checkpoints, termDate, termCount, termValue: valueAt(termDate), series, reach, required };
  }, [current, amount, frequency, target, term, today]);

  const pickGoal = (id) => {
    setGoalId(id);
    const g = data.goals.find((x) => x.id === id);
    if (g) {
      setCurrent(String(g.saved));
      setTarget(String(g.target));
      if (g.monthlyPlan) {
        setAmount(String(g.monthlyPlan));
        setFrequency('monthly');
      }
    }
  };

  const createGoal = () => {
    const res = actions.addGoal({
      name: t('sim.goalName'),
      target: sim.tg,
      saved: String(sim.c),
      deadline: sim.reach && sim.reach.date > today ? sim.reach.date : '',
      monthlyPlan: frequency === 'monthly' ? String(sim.a) : String(Math.round(sim.a * (frequency === 'weekly' ? 30.4375 / 7 : 30.4375 / 14))),
      icon: 'PiggyBank',
      color: 'blue',
    });
    if (res.ok) toast.success(t('toast.goalCreated', { name: res.goal.name }));
    else toast.error(t('toast.checkForm'));
  };

  return (
    <div className="page">
      <PageHeader title={t('nav.simulator')} subtitle={t('sim.subtitle')} />

      <section className="grid grid-calc">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">
              <ChartSpline size={18} /> {t('sim.params')}
            </h2>
          </div>
          <div className="form-grid">
            {data.goals.length > 0 && (
              <Field label={t('sim.fromGoal')} htmlFor="sim-goal">
                <select id="sim-goal" className="input select" value={goalId} onChange={(e) => pickGoal(e.target.value)}>
                  <option value="">{t('sim.noGoal')}</option>
                  {data.goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <Field label={t('sim.current')} htmlFor="sim-current">
              <AmountInput id="sim-current" value={current} onChange={setCurrent} />
            </Field>
            <Field label={t('sim.amount')} htmlFor="sim-amount">
              <AmountInput id="sim-amount" value={amount} onChange={setAmount} />
            </Field>
            <Field label={t('sim.frequency')}>
              <Segmented
                full
                value={frequency}
                onChange={setFrequency}
                options={[
                  { value: 'weekly', label: t('sim.weekly') },
                  { value: 'biweekly', label: t('sim.biweekly') },
                  { value: 'monthly', label: t('sim.monthly') },
                ]}
              />
            </Field>
            <Field label={t('sim.target')} htmlFor="sim-target">
              <AmountInput id="sim-target" value={target} onChange={setTarget} />
            </Field>
            <Field label={`${t('sim.term')}: ${term} ${tp('unit.months', term)}`} htmlFor="sim-term">
              <input id="sim-term" type="range" className="range" min={1} max={60} value={term} onChange={(e) => setTerm(Number(e.target.value))} />
              <div className="range-labels">
                <span>1</span>
                <span>12</span>
                <span>24</span>
                <span>36</span>
                <span>60</span>
              </div>
            </Field>
          </div>
        </div>

        <div className="stack">
          <div className="grid grid-4 sim-checkpoints">
            {sim.checkpoints.map((cp) => (
              <div key={cp.months} className="card sim-checkpoint">
                <span className="muted small">{t('sim.after', { count: cp.months, unit: tp('unit.months', cp.months) })}</span>
                <strong>{f.money(cp.value)}</strong>
                {sim.tg > 0 && <ProgressBar value={(cp.value / sim.tg) * 100} size="sm" label={t('sim.target')} />}
              </div>
            ))}
          </div>

          <div className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">{t('sim.chart')}</h2>
                <p className="card-subtitle">{f.range(today, sim.termDate)}</p>
              </div>
            </div>
            <AreaTrendChart
              data={sim.series}
              series={[{ key: 'value', name: t('sim.savings'), color: 'var(--series-current)' }]}
              xFormatter={(k) => f.monthShort(k, true)}
              yFormatter={(v) => f.compactNumber(v)}
              tooltipLabel={(k) => f.date(k)}
              tooltipValue={(v) => f.money(v)}
              reference={sim.tg > 0 ? { value: sim.tg, label: t('sim.target'), color: 'var(--warning)' } : null}
              height={280}
            />
          </div>

          <div className="grid grid-2">
            <div className="card sim-result">
              <div className="calc-option-head">
                <Flag size={18} />
                <strong>{t('sim.reachTitle')}</strong>
              </div>
              {sim.tg <= 0 ? (
                <p className="muted">{t('sim.noTarget')}</p>
              ) : sim.reach ? (
                <>
                  <div className="highlight-value">{sim.reach.count === 0 ? t('sim.alreadyReached') : f.date(sim.reach.date)}</div>
                  {sim.reach.count > 0 && <p className="muted small">{t('sim.reachText', { count: sim.reach.count })}</p>}
                  <p className={`small ${sim.reach.date <= sim.termDate ? 'text-income' : 'text-expense'}`}>
                    {sim.reach.date <= sim.termDate ? t('sim.inTerm') : t('sim.outOfTerm')}
                  </p>
                </>
              ) : (
                <p className="muted">{t('sim.never')}</p>
              )}
              {sim.tg > sim.c && sim.termCount > 0 && (
                <p className="small">{t('sim.required', { amount: f.money(Math.ceil(sim.required)), freq: t(`sim.per.${frequency}`), months: term })}</p>
              )}
              {sim.tg > 0 && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={createGoal}>
                  <Target size={15} /> {t('sim.createGoal')}
                </button>
              )}
            </div>
            <div className="card sim-result">
              <div className="calc-option-head">
                <Sigma size={18} />
                <strong>{t('sim.formula')}</strong>
              </div>
              <code className="formula">
                {t('sim.formulaText', { current: f.money(sim.c), amount: f.money(sim.a), count: sim.termCount })}
              </code>
              <div className="highlight-value">{f.money(sim.termValue)}</div>
              <p className="muted small">{t('sim.contributed', { amount: f.money(sim.a * sim.termCount) })}</p>
              <p className="muted small">
                <Info size={13} /> {t('sim.noInterest')}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
