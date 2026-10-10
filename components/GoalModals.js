'use client';

import { useRef, useState } from 'react';
import { Target, ImagePlus, X, HandCoins, ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import Modal from './ui/Modal';
import AmountInput from './ui/AmountInput';
import { Field, Segmented } from './ui/primitives';
import { goalIconComponent } from './Icons';
import { useStore, useFormat } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useToast } from './Toast';
import { GOAL_COLORS, GOAL_ICONS } from '@/lib/goals';
import { LIMITS } from '@/lib/validation';
import { addDays } from '@/lib/dates';

const TEMPLATES = [
  { key: 'phone', icon: 'Smartphone' },
  { key: 'computer', icon: 'Laptop' },
  { key: 'bike', icon: 'Bike' },
  { key: 'travel', icon: 'Plane' },
  { key: 'gift', icon: 'Gift' },
];

// Rasmni kichraytirib data-URL ko'rinishida saqlash (localStorage hajmini tejash uchun)
function resizeImage(file, maxSide = 360) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('image'));
    };
    img.src = url;
  });
}

export function GoalModal({ goal, preset, onClose }) {
  const { actions, today } = useStore();
  const { t } = usePrefs();
  const toast = useToast();
  const fileRef = useRef(null);
  const editing = !!goal;
  const [form, setForm] = useState(() =>
    goal
      ? { name: goal.name, target: String(goal.target), saved: String(goal.saved), deadline: goal.deadline || '', monthlyPlan: goal.monthlyPlan ? String(goal.monthlyPlan) : '', icon: goal.icon, color: goal.color, image: goal.image }
      : { name: preset?.name || '', target: preset?.target ? String(preset.target) : '', saved: '', deadline: '', monthlyPlan: preset?.monthlyPlan ? String(preset.monthlyPlan) : '', icon: preset?.icon || 'Target', color: 'green', image: null },
  );
  const [errors, setErrors] = useState({});

  const set = (k, v) => {
    setForm((p) => ({ ...p, [k]: v }));
    setErrors((p) => ({ ...p, [k]: undefined }));
  };

  const onImage = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error(t('goals.imageType'));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      toast.error(t('goals.imageTooBig'));
      return;
    }
    try {
      set('image', await resizeImage(file));
    } catch {
      toast.error(t('goals.imageError'));
    }
  };

  const submit = (e) => {
    e.preventDefault();
    const res = editing ? actions.updateGoal(goal.id, form) : actions.addGoal(form);
    if (!res.ok) {
      setErrors(res.errors || {});
      toast.error(t('toast.checkForm'));
      return;
    }
    toast.success(t(editing ? 'toast.goalUpdated' : 'toast.goalCreated', { name: res.goal.name }));
    onClose();
  };

  return (
    <Modal
      title={editing ? t('goals.editTitle') : t('goals.createTitle')}
      icon={Target}
      onClose={onClose}
      size="lg"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" form="goal-form" className="btn btn-primary">
            {editing ? t('common.save') : t('goals.create')}
          </button>
        </>
      }
    >
      <form id="goal-form" className="form-grid" onSubmit={submit} noValidate>
        {!editing && (
          <div className="template-chips">
            <span className="muted small">{t('goals.templates')}</span>
            {TEMPLATES.map((tpl) => {
              const Icon = goalIconComponent(tpl.icon);
              return (
                <button
                  key={tpl.key}
                  type="button"
                  className="chip"
                  onClick={() => setForm((p) => ({ ...p, name: t(`goals.tpl.${tpl.key}`), icon: tpl.icon }))}
                >
                  <Icon size={14} /> {t(`goals.tpl.${tpl.key}`)}
                </button>
              );
            })}
          </div>
        )}
        <Field label={t('goals.name')} error={errors.name} htmlFor="goal-name">
          <input id="goal-name" className="input" value={form.name} maxLength={LIMITS.goalNameMax} placeholder={t('goals.namePlaceholder')} onChange={(e) => set('name', e.target.value)} data-autofocus />
        </Field>
        <div className="form-row">
          <Field label={t('goals.target')} error={errors.target} htmlFor="goal-target">
            <AmountInput id="goal-target" value={form.target} onChange={(v) => set('target', v)} invalid={!!errors.target} />
          </Field>
          <Field label={editing ? t('goals.savedNow') : t('goals.savedInitial')} optional={!editing} error={errors.saved} htmlFor="goal-saved">
            <AmountInput id="goal-saved" value={form.saved} onChange={(v) => set('saved', v)} invalid={!!errors.saved} />
          </Field>
        </div>
        <div className="form-row">
          <Field label={t('goals.deadline')} optional error={errors.deadline} htmlFor="goal-deadline">
            <input id="goal-deadline" type="date" className="input" value={form.deadline} min={today} max={addDays(today, 365 * 30)} onChange={(e) => set('deadline', e.target.value)} />
          </Field>
          <Field label={t('goals.monthlyPlan')} optional error={errors.monthlyPlan} hint={t('goals.monthlyPlanHint')} htmlFor="goal-plan">
            <AmountInput id="goal-plan" value={form.monthlyPlan} onChange={(v) => set('monthlyPlan', v)} invalid={!!errors.monthlyPlan} />
          </Field>
        </div>

        <Field label={t('goals.icon')}>
          <div className="icon-picker">
            {GOAL_ICONS.map((name) => {
              const Icon = goalIconComponent(name);
              return (
                <button
                  key={name}
                  type="button"
                  className={`icon-option ${form.icon === name ? 'active' : ''}`}
                  onClick={() => set('icon', name)}
                  aria-label={name}
                  aria-pressed={form.icon === name}
                >
                  <Icon size={18} />
                </button>
              );
            })}
          </div>
        </Field>
        <div className="form-row">
          <Field label={t('goals.color')}>
            <div className="color-picker">
              {GOAL_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`color-option goal-color-${c} ${form.color === c ? 'active' : ''}`}
                  onClick={() => set('color', c)}
                  aria-label={c}
                  aria-pressed={form.color === c}
                />
              ))}
            </div>
          </Field>
          <Field label={t('goals.image')} optional hint={t('goals.imageHint')}>
            <div className="image-picker">
              {form.image ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={form.image} alt="" className="image-preview" />
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => set('image', null)}>
                    <X size={14} /> {t('goals.removeImage')}
                  </button>
                </>
              ) : (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => fileRef.current?.click()}>
                  <ImagePlus size={15} /> {t('goals.addImage')}
                </button>
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  onImage(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </div>
          </Field>
        </div>
      </form>
    </Modal>
  );
}

export function ContributionModal({ goal, initialKind = 'deposit', onClose }) {
  const { actions, today } = useStore();
  const { t } = usePrefs();
  const f = useFormat();
  const toast = useToast();
  const [kind, setKind] = useState(initialKind);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(today);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});

  const value = Number(String(amount).replace(',', '.')) || 0;
  const after = Math.max(0, goal.saved + (kind === 'withdraw' ? -value : value));

  const submit = (e) => {
    e.preventDefault();
    const res = actions.contributeGoal(goal.id, { kind, amount, date, note });
    if (!res.ok) {
      setErrors(res.errors || {});
      return;
    }
    if (res.reached) toast.achievement(t('toast.goalReached', { name: goal.name }), { title: t('goals.reachedTitle') });
    else toast.success(t(kind === 'withdraw' ? 'toast.withdrawn' : 'toast.deposited', { amount: f.money(value), name: goal.name }));
    onClose();
  };

  return (
    <Modal
      title={goal.name}
      subtitle={`${f.money(goal.saved)} / ${f.money(goal.target)}`}
      icon={HandCoins}
      onClose={onClose}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" form="contrib-form" className="btn btn-primary">
            {kind === 'withdraw' ? t('goals.withdraw') : t('goals.deposit')}
          </button>
        </>
      }
    >
      <form id="contrib-form" className="form-grid" onSubmit={submit} noValidate>
        <Segmented
          full
          value={kind}
          onChange={(v) => {
            setKind(v);
            setErrors({});
          }}
          options={[
            { value: 'deposit', label: t('goals.deposit'), icon: ArrowDownToLine, tone: 'income' },
            { value: 'withdraw', label: t('goals.withdraw'), icon: ArrowUpFromLine, tone: 'expense' },
          ]}
        />
        <Field label={t('tx.amount')} error={errors.amount} htmlFor="contrib-amount">
          <AmountInput id="contrib-amount" value={amount} onChange={(v) => { setAmount(v); setErrors((p) => ({ ...p, amount: undefined })); }} invalid={!!errors.amount} data-autofocus />
        </Field>
        <div className="quick-amounts">
          {[0.05, 0.1, 0.25].map((share) => {
            const step = ['UZS', 'KZT'].includes(f.currency) ? 1000 : 1;
            const v = Math.max(step, Math.round((goal.target * share) / step) * step);
            return (
              <button key={share} type="button" className="chip" onClick={() => setAmount(String(kind === 'withdraw' ? Math.min(v, goal.saved) : v))}>
                {f.compact(kind === 'withdraw' ? Math.min(v, goal.saved) : v)}
              </button>
            );
          })}
        </div>
        <div className="form-row">
          <Field label={t('tx.date')} error={errors.date} htmlFor="contrib-date">
            <input id="contrib-date" type="date" className="input" value={date} max={today} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label={t('tx.note')} optional htmlFor="contrib-note">
            <input id="contrib-note" className="input" value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        <div className="contrib-preview">
          <span className="muted">{t('goals.afterOperation')}</span>
          <strong>{f.money(after)}</strong>
          <span className="muted small">{f.pct(goal.target ? Math.min(100, (after / goal.target) * 100) : 0)}</span>
        </div>
      </form>
    </Modal>
  );
}
