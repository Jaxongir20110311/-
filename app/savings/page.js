'use client';

import { useMemo, useState } from 'react';
import { Plus, Target, Pencil, Trash2, ArrowDownToLine, ArrowUpFromLine, CalendarClock, History, PartyPopper, TriangleAlert, ChevronDown, Info } from 'lucide-react';
import { useStore, useFormat, useVisit } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useUI } from '@/lib/ui';
import { useToast } from '@/components/Toast';
import { PageHeader, ProgressBar, ProgressRing, EmptyState, Badge } from '@/components/ui/primitives';
import { GoalVisual, goalIconComponent } from '@/components/Icons';
import { GoalModal, ContributionModal } from '@/components/GoalModals';
import { goalForecast, goalsSummary } from '@/lib/goals';

const SUGGESTED = [
  { key: 'phone', icon: 'Smartphone' },
  { key: 'computer', icon: 'Laptop' },
  { key: 'bike', icon: 'Bike' },
  { key: 'travel', icon: 'Plane' },
  { key: 'gift', icon: 'Gift' },
];

function GoalCard({ goal, onEdit, onDelete, onContribute }) {
  const { today } = useStore();
  const { t, tp } = usePrefs();
  const f = useFormat();
  const [showHistory, setShowHistory] = useState(false);
  const fc = goalForecast(goal, today);

  let forecast = null;
  if (fc.done) forecast = <span className="text-income">{t('goals.doneText')}</span>;
  else if (fc.overdue) forecast = <span className="text-expense">{t('goals.overdue', { days: Math.abs(fc.daysToDeadline) })}</span>;
  else if (fc.etaDate) forecast = <span>{t(fc.basis === 'plan' ? 'goals.etaPlan' : 'goals.etaHistory', { date: f.date(fc.etaDate) })}</span>;
  else forecast = <span className="muted">{t('goals.noForecast')}</span>;

  return (
    <article className={`card goal-card ${fc.done ? 'is-done' : ''}`}>
      <div className="goal-head">
        <GoalVisual goal={goal} size={56} />
        <div className="goal-titles">
          <h3 className="goal-name">{goal.name}</h3>
          <div className="goal-badges">
            {fc.done ? (
              <Badge tone="success" icon={PartyPopper}>
                {t('goals.statusDone')}
              </Badge>
            ) : fc.overdue ? (
              <Badge tone="danger">{t('goals.statusOverdue')}</Badge>
            ) : fc.onTrack === false ? (
              <Badge tone="warning" icon={TriangleAlert}>
                {t('goals.statusBehind')}
              </Badge>
            ) : (
              <Badge tone="info">{t('goals.statusActive')}</Badge>
            )}
            {goal.deadline && (
              <span className="muted small">
                <CalendarClock size={13} /> {f.date(goal.deadline)}
              </span>
            )}
          </div>
        </div>
        <div className="row-actions">
          <button type="button" className="btn-icon" onClick={() => onEdit(goal)} aria-label={t('common.edit')} title={t('common.edit')}>
            <Pencil size={16} />
          </button>
          <button type="button" className="btn-icon danger" onClick={() => onDelete(goal)} aria-label={t('common.delete')} title={t('common.delete')}>
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      <div className="goal-amounts">
        <strong>{f.money(fc.saved)}</strong>
        <span className="muted">/ {f.money(fc.target)}</span>
        <span className="goal-pct">{f.pct(fc.pct)}</span>
      </div>
      <ProgressBar value={fc.pct} size="lg" color={`var(--goal-${goal.color})`} label={goal.name} />

      <dl className="goal-facts">
        <div>
          <dt>{t('goals.remaining')}</dt>
          <dd>{f.money(fc.remaining)}</dd>
        </div>
        {fc.requiredMonthly !== null && !fc.done && (
          <div>
            <dt>{t('goals.needMonthly')}</dt>
            <dd>{f.money(Math.ceil(fc.requiredMonthly))}</dd>
          </div>
        )}
        {fc.requiredWeekly !== null && !fc.done && (
          <div>
            <dt>{t('goals.needWeekly')}</dt>
            <dd>{f.money(Math.ceil(fc.requiredWeekly))}</dd>
          </div>
        )}
        {goal.monthlyPlan > 0 && !fc.done && (
          <div>
            <dt>{t('goals.planLabel')}</dt>
            <dd>{f.money(goal.monthlyPlan)}</dd>
          </div>
        )}
        {fc.daysToDeadline !== null && fc.daysToDeadline >= 0 && !fc.done && (
          <div>
            <dt>{t('goals.timeLeft')}</dt>
            <dd>
              {fc.daysToDeadline} {tp('unit.days', fc.daysToDeadline)}
            </dd>
          </div>
        )}
      </dl>
      <div className="goal-forecast">
        <Info size={14} /> {forecast}
      </div>

      <div className="goal-actions">
        {!fc.done && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onContribute(goal, 'deposit')}>
            <ArrowDownToLine size={15} /> {t('goals.deposit')}
          </button>
        )}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onContribute(goal, 'withdraw')} disabled={goal.saved <= 0}>
          <ArrowUpFromLine size={15} /> {t('goals.withdraw')}
        </button>
        <button type="button" className="btn btn-ghost btn-sm ml-auto" onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory}>
          <History size={15} /> {t('goals.history')} <ChevronDown size={14} className={showHistory ? 'rotate' : ''} />
        </button>
      </div>
      {showHistory && (
        <ul className="goal-history">
          {goal.history.length === 0 && <li className="muted small">{t('goals.historyEmpty')}</li>}
          {[...goal.history]
            .reverse()
            .slice(0, 8)
            .map((h) => (
              <li key={h.id}>
                <span>{f.date(h.date)}</span>
                <span className="muted small">{t(`goals.kind.${h.kind}`)}</span>
                <strong className={h.kind === 'withdraw' ? 'text-expense' : 'text-income'}>
                  {h.kind === 'withdraw' ? '−' : '+'}
                  {f.money(h.amount)}
                </strong>
              </li>
            ))}
        </ul>
      )}
    </article>
  );
}

export default function SavingsPage() {
  const { data, actions } = useStore();
  const { t } = usePrefs();
  const f = useFormat();
  const toast = useToast();
  const { confirm } = useUI();
  const [modal, setModal] = useState(null);
  useVisit('savings');

  const summary = useMemo(() => goalsSummary(data.goals), [data.goals]);
  const active = data.goals.filter((g) => g.saved < g.target);
  const completed = data.goals.filter((g) => g.saved >= g.target);

  const handleDelete = async (goal) => {
    const ok = await confirm({ title: t('goals.deleteTitle'), message: t('goals.deleteMessage', { name: goal.name }), confirmLabel: t('common.delete'), danger: true });
    if (ok && actions.deleteGoal(goal.id).ok) toast.success(t('toast.goalDeleted', { name: goal.name }));
  };

  const cardProps = {
    onEdit: (goal) => setModal({ type: 'goal', goal }),
    onDelete: handleDelete,
    onContribute: (goal, kind) => setModal({ type: 'contrib', goal, kind }),
  };

  return (
    <div className="page">
      <PageHeader
        title={t('nav.savings')}
        subtitle={t('goals.subtitle')}
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setModal({ type: 'goal' })}>
            <Plus size={17} /> {t('goals.create')}
          </button>
        }
      />

      {data.goals.length === 0 ? (
        <div className="card">
          <EmptyState icon={Target} title={t('empty.goalsTitle')} text={t('empty.goalsText')} />
          <div className="suggested-goals">
            {SUGGESTED.map((s) => {
              const Icon = goalIconComponent(s.icon);
              return (
                <button key={s.key} type="button" className="suggested-goal" onClick={() => setModal({ type: 'goal', preset: { name: t(`goals.tpl.${s.key}`), icon: s.icon } })}>
                  <span className="suggested-icon">
                    <Icon size={22} />
                  </span>
                  {t(`goals.tpl.${s.key}`)}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <>
          <div className="card savings-summary">
            <ProgressRing value={summary.pct} size={112} stroke={10}>
              <strong>{f.pct(summary.pct)}</strong>
              <span className="muted small">{t('goals.overall')}</span>
            </ProgressRing>
            <div className="savings-stats">
              <div>
                <span className="muted small">{t('goals.totalSaved')}</span>
                <strong className="big">{f.money(summary.saved)}</strong>
              </div>
              <div>
                <span className="muted small">{t('goals.totalTarget')}</span>
                <strong>{f.money(summary.target)}</strong>
              </div>
              <div>
                <span className="muted small">{t('goals.activeCount')}</span>
                <strong>{summary.active}</strong>
              </div>
              <div>
                <span className="muted small">{t('goals.completedCount')}</span>
                <strong>{summary.completed}</strong>
              </div>
            </div>
          </div>

          {active.length > 0 && (
            <section>
              <h2 className="section-title">{t('goals.activeSection')}</h2>
              <div className="goal-grid">
                {active.map((g) => (
                  <GoalCard key={g.id} goal={g} {...cardProps} />
                ))}
              </div>
            </section>
          )}
          {completed.length > 0 && (
            <section>
              <h2 className="section-title">{t('goals.completedSection')}</h2>
              <div className="goal-grid">
                {completed.map((g) => (
                  <GoalCard key={g.id} goal={g} {...cardProps} />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {modal?.type === 'goal' && <GoalModal goal={modal.goal} preset={modal.preset} onClose={() => setModal(null)} />}
      {modal?.type === 'contrib' && (
        <ContributionModal goal={data.goals.find((g) => g.id === modal.goal.id) || modal.goal} initialKind={modal.kind} onClose={() => setModal(null)} />
      )}
    </div>
  );
}
