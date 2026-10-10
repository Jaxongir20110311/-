'use client';

import { useMemo, useState } from 'react';
import { Wallet, Wand2, CalendarPlus } from 'lucide-react';
import Modal from './ui/Modal';
import AmountInput from './ui/AmountInput';
import { Field, Segmented } from './ui/primitives';
import { CategoryIcon } from './Icons';
import { useStore, useFormat } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useToast } from './Toast';
import { EXPENSE_CATEGORIES } from '@/lib/categories';
import { categoryAverageMonthly } from '@/lib/analytics';
import { addDays } from '@/lib/dates';
import { LIMITS } from '@/lib/validation';

const WEEKS_IN_MONTH = 30.4375 / 7;

export function BudgetModal({ onClose }) {
  const { data, today, actions } = useStore();
  const { t } = usePrefs();
  const f = useFormat();
  const toast = useToast();
  const b = data.budgets;
  const [period, setPeriod] = useState(b.period);
  const [total, setTotal] = useState(b.total ? String(b.total) : '');
  const [limits, setLimits] = useState(() => Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c.id, b.categories[c.id] ? String(b.categories[c.id]) : ''])));
  const [errors, setErrors] = useState({});

  const step = ['UZS', 'KZT'].includes(f.currency) ? 10000 : 10;
  const averages = useMemo(
    () => Object.fromEntries(EXPENSE_CATEGORIES.map((c) => [c.id, categoryAverageMonthly(data.transactions, c.id, today, 3)])),
    [data.transactions, today],
  );
  const hasHistory = Object.values(averages).some((v) => v && v > 0);
  const catSum = Object.values(limits).reduce((s, v) => s + (Number(v) || 0), 0);
  const totalNum = Number(total) || 0;

  const suggest = () => {
    const next = {};
    let sum = 0;
    for (const c of EXPENSE_CATEGORIES) {
      const avg = averages[c.id];
      if (!avg) {
        next[c.id] = '';
        continue;
      }
      const v = Math.ceil((period === 'week' ? avg / WEEKS_IN_MONTH : avg) / step) * step;
      next[c.id] = String(v);
      sum += v;
    }
    setLimits(next);
    setTotal(String(Math.ceil(sum / step) * step));
    toast.info(t('budget.suggested'));
  };

  const submit = (e) => {
    e.preventDefault();
    const res = actions.setBudgets({ period, total, categories: limits });
    if (!res.ok) {
      setErrors(res.errors);
      toast.error(t('toast.checkForm'));
      return;
    }
    toast.success(t('toast.budgetSaved'));
    onClose();
  };

  return (
    <Modal
      title={t('budget.editTitle')}
      icon={Wallet}
      onClose={onClose}
      size="lg"
      footer={
        <>
          {hasHistory && (
            <button type="button" className="btn btn-ghost mr-auto" onClick={suggest}>
              <Wand2 size={16} /> {t('budget.suggest')}
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" form="budget-form" className="btn btn-primary">
            {t('common.save')}
          </button>
        </>
      }
    >
      <form id="budget-form" className="form-grid" onSubmit={submit} noValidate>
        <Field label={t('budget.period')}>
          <Segmented
            full
            value={period}
            onChange={setPeriod}
            options={[
              { value: 'week', label: t('budget.week') },
              { value: 'month', label: t('budget.month') },
            ]}
          />
        </Field>
        <Field label={t('budget.totalLimit')} error={errors.total} hint={t('budget.totalHint')} htmlFor="budget-total">
          <AmountInput id="budget-total" value={total} onChange={setTotal} invalid={!!errors.total} />
        </Field>
        <div className="field-label">{t('budget.categoryLimits')}</div>
        <div className="limits-grid">
          {EXPENSE_CATEGORIES.map((c) => (
            <div key={c.id} className={`limit-row ${errors[c.id] ? 'has-error' : ''}`}>
              <CategoryIcon category={c.id} size={34} />
              <div className="limit-info">
                <span>{t(`cat.${c.id}`)}</span>
                {averages[c.id] ? <span className="muted small">{t('budget.avgMonth', { amount: f.compact(averages[c.id]) })}</span> : null}
              </div>
              <AmountInput value={limits[c.id]} onChange={(v) => setLimits((p) => ({ ...p, [c.id]: v }))} aria-label={t(`cat.${c.id}`)} invalid={!!errors[c.id]} />
            </div>
          ))}
        </div>
        <div className={`alert ${totalNum && catSum > totalNum ? 'alert-warning' : 'alert-info'}`}>
          {t('budget.sumLimits', { sum: f.money(catSum) })}
          {totalNum > 0 && catSum > totalNum ? ` ${t('budget.sumExceeds')}` : ''}
        </div>
      </form>
    </Modal>
  );
}

export function PlanModal({ plan, onClose }) {
  const { today, actions } = useStore();
  const { t } = usePrefs();
  const toast = useToast();
  const [form, setForm] = useState(() =>
    plan ? { title: plan.title, amount: String(plan.amount), date: plan.date, category: plan.category } : { title: '', amount: '', date: addDays(today, 3), category: 'other' },
  );
  const [errors, setErrors] = useState({});
  const set = (k, v) => {
    setForm((p) => ({ ...p, [k]: v }));
    setErrors((p) => ({ ...p, [k]: undefined }));
  };

  const submit = (e) => {
    e.preventDefault();
    const res = actions.savePlan(plan?.id, form);
    if (!res.ok) {
      setErrors(res.errors);
      return;
    }
    toast.success(t(plan ? 'toast.planUpdated' : 'toast.planAdded'));
    onClose();
  };

  return (
    <Modal
      title={plan ? t('plans.editTitle') : t('plans.addTitle')}
      subtitle={t('plans.subtitle')}
      icon={CalendarPlus}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" form="plan-form" className="btn btn-primary">
            {plan ? t('common.save') : t('common.add')}
          </button>
        </>
      }
    >
      <form id="plan-form" className="form-grid" onSubmit={submit} noValidate>
        <Field label={t('tx.title')} error={errors.title} htmlFor="plan-title">
          <input id="plan-title" className="input" value={form.title} maxLength={LIMITS.titleMax} placeholder={t('plans.titlePlaceholder')} onChange={(e) => set('title', e.target.value)} data-autofocus />
        </Field>
        <Field label={t('tx.amount')} error={errors.amount} htmlFor="plan-amount">
          <AmountInput id="plan-amount" value={form.amount} onChange={(v) => set('amount', v)} invalid={!!errors.amount} />
        </Field>
        <div className="form-row">
          <Field label={t('tx.date')} error={errors.date} htmlFor="plan-date">
            <input id="plan-date" type="date" className="input" value={form.date} max={addDays(today, LIMITS.futureDays)} onChange={(e) => set('date', e.target.value)} />
          </Field>
          <Field label={t('tx.category')} error={errors.category} htmlFor="plan-category">
            <select id="plan-category" className="input select" value={form.category} onChange={(e) => set('category', e.target.value)}>
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.id} value={c.id}>
                  {t(`cat.${c.id}`)}
                </option>
              ))}
            </select>
          </Field>
        </div>
      </form>
    </Modal>
  );
}
