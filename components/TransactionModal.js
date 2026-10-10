'use client';

import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Repeat, Trash2, Plus, Pencil } from 'lucide-react';
import Modal from './ui/Modal';
import AmountInput from './ui/AmountInput';
import { Field, Segmented } from './ui/primitives';
import { useStore, useFormat } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useToast } from './Toast';
import { useUI } from '@/lib/ui';
import { categoriesFor, defaultCategory, isValidCategory, PAYMENT_METHODS } from '@/lib/categories';
import { addDays } from '@/lib/dates';
import { LIMITS } from '@/lib/validation';

export default function TransactionModal({ tx, initial = {}, onClose }) {
  const { actions, data, today } = useStore();
  const { t } = usePrefs();
  const f = useFormat();
  const toast = useToast();
  const { confirm } = useUI();
  const editing = !!tx;

  const [form, setForm] = useState(() =>
    tx
      ? { type: tx.type, amount: String(tx.amount), title: tx.title, category: tx.category, date: tx.date, method: tx.method, note: tx.note || '' }
      : {
          type: initial.type || 'expense',
          amount: initial.amount ? String(initial.amount) : '',
          title: initial.title || '',
          category: initial.category || defaultCategory(initial.type || 'expense'),
          date: initial.date || today,
          method: initial.method || 'card',
          note: '',
        },
  );
  const [repeat, setRepeat] = useState('none');
  const [errors, setErrors] = useState({});
  const [categoryTouched, setCategoryTouched] = useState(editing || !!initial.category);

  // Avval kiritilgan nomlar — tez to'ldirish uchun
  const suggestions = useMemo(() => {
    const map = new Map();
    for (const item of data.transactions) {
      if (item.type !== form.type || map.has(item.title)) continue;
      map.set(item.title, item);
      if (map.size >= 40) break;
    }
    return map;
  }, [data.transactions, form.type]);

  const set = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const changeType = (type) => {
    setForm((prev) => ({ ...prev, type, category: isValidCategory(type, prev.category) ? prev.category : defaultCategory(type) }));
    setErrors({});
  };

  const changeTitle = (value) => {
    set('title', value);
    const match = suggestions.get(value);
    if (match && !categoryTouched) setForm((prev) => ({ ...prev, title: value, category: match.category, method: match.method }));
  };

  const submit = (e) => {
    e.preventDefault();
    const res = editing ? actions.updateTransaction(tx.id, form) : actions.addTransaction(form, { repeat });
    if (!res.ok) {
      setErrors(res.errors || {});
      toast.error(t('toast.checkForm'));
      return;
    }
    if (editing) toast.success(t('toast.txUpdated'));
    else if (res.recurring) toast.success(t('toast.recurringCreated', { count: res.count }));
    else toast.success(t(form.type === 'income' ? 'toast.incomeAdded' : 'toast.expenseAdded', { amount: f.money(res.tx.amount) }));
    onClose();
  };

  const remove = async () => {
    const ok = await confirm({
      title: t('tx.deleteTitle'),
      message: t('tx.deleteMessage', { title: tx.title, amount: f.money(tx.amount) }),
      confirmLabel: t('common.delete'),
      danger: true,
    });
    if (!ok) return;
    const res = actions.deleteTransaction(tx.id);
    if (res.ok) {
      toast.success(t('toast.txDeleted'), { action: { label: t('common.undo'), onClick: () => actions.restoreTransaction(res.tx) } });
      onClose();
    }
  };

  const cats = categoriesFor(form.type);

  return (
    <Modal
      title={editing ? t('tx.editTitle') : t('tx.addTitle')}
      subtitle={editing && tx.recurringId ? t('tx.fromRecurring') : undefined}
      icon={editing ? Pencil : Plus}
      onClose={onClose}
      footer={
        <>
          {editing && (
            <button type="button" className="btn btn-ghost btn-danger-text mr-auto" onClick={remove}>
              <Trash2 size={16} /> {t('common.delete')}
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" form="tx-form" className="btn btn-primary">
            {editing ? t('common.save') : t('common.add')}
          </button>
        </>
      }
    >
      <form id="tx-form" onSubmit={submit} className="form-grid" noValidate>
        <Segmented
          full
          value={form.type}
          onChange={changeType}
          ariaLabel={t('tx.type')}
          options={[
            { value: 'expense', label: t('tx.expense'), icon: ArrowUpRight, tone: 'expense' },
            { value: 'income', label: t('tx.income'), icon: ArrowDownLeft, tone: 'income' },
          ]}
        />

        <Field label={t('tx.amount')} error={errors.amount} htmlFor="tx-amount">
          <AmountInput id="tx-amount" value={form.amount} onChange={(v) => set('amount', v)} invalid={!!errors.amount} data-autofocus />
        </Field>

        <Field label={t('tx.title')} error={errors.title} htmlFor="tx-title">
          <input
            id="tx-title"
            className="input"
            value={form.title}
            maxLength={LIMITS.titleMax}
            list="tx-title-suggestions"
            placeholder={t(form.type === 'income' ? 'tx.titlePlaceholderIncome' : 'tx.titlePlaceholderExpense')}
            onChange={(e) => changeTitle(e.target.value)}
            aria-invalid={!!errors.title || undefined}
          />
          <datalist id="tx-title-suggestions">
            {[...suggestions.keys()].map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        </Field>

        <Field label={t('tx.category')} error={errors.category}>
          <div className="category-picker" role="radiogroup" aria-label={t('tx.category')}>
            {cats.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={form.category === c.id}
                className={`category-option ${form.category === c.id ? 'active' : ''}`}
                style={{ '--c': c.color }}
                onClick={() => {
                  setCategoryTouched(true);
                  set('category', c.id);
                }}
              >
                <c.icon size={18} />
                <span>{t(`cat.${c.id}`)}</span>
              </button>
            ))}
          </div>
        </Field>

        <div className="form-row">
          <Field label={t('tx.date')} error={errors.date} htmlFor="tx-date">
            <input
              id="tx-date"
              type="date"
              className="input"
              value={form.date}
              min={LIMITS.minDate}
              max={addDays(today, LIMITS.futureDays)}
              onChange={(e) => set('date', e.target.value)}
              aria-invalid={!!errors.date || undefined}
            />
          </Field>
          <Field label={t(form.type === 'income' ? 'tx.source' : 'tx.method')} error={errors.method} htmlFor="tx-method">
            <select id="tx-method" className="input select" value={form.method} onChange={(e) => set('method', e.target.value)}>
              {PAYMENT_METHODS.map((m) => (
                <option key={m.id} value={m.id}>
                  {t(`method.${m.id}`)}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {!editing && (
          <Field label={t('tx.repeat')} htmlFor="tx-repeat" hint={repeat !== 'none' ? t('tx.repeatHint') : undefined}>
            <div className="input-with-icon">
              <Repeat size={16} />
              <select id="tx-repeat" className="input select" value={repeat} onChange={(e) => setRepeat(e.target.value)}>
                <option value="none">{t('freq.none')}</option>
                <option value="daily">{t('freq.daily')}</option>
                <option value="weekly">{t('freq.weekly')}</option>
                <option value="monthly">{t('freq.monthly')}</option>
              </select>
            </div>
          </Field>
        )}

        <Field label={t('tx.note')} optional error={errors.note} htmlFor="tx-note">
          <textarea
            id="tx-note"
            className="input textarea"
            rows={2}
            maxLength={LIMITS.noteMax}
            value={form.note}
            placeholder={t('tx.notePlaceholder')}
            onChange={(e) => set('note', e.target.value)}
          />
        </Field>
        {form.date > today && <div className="alert alert-info">{t('tx.futureHint')}</div>}
      </form>
    </Modal>
  );
}
