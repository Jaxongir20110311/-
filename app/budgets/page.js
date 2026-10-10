'use client';

import { useMemo, useState } from 'react';
import { Wallet, Settings2, CalendarPlus, CircleCheck, Pencil, Trash2, TriangleAlert, ShieldAlert, CalendarClock, Gauge, Coins, Sparkles } from 'lucide-react';
import { useStore, useFormat, useVisit } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useUI } from '@/lib/ui';
import { useToast } from '@/components/Toast';
import { PageHeader, ProgressBar, ProgressRing, EmptyState } from '@/components/ui/primitives';
import { CategoryIcon } from '@/components/Icons';
import ComparisonBarChart from '@/components/charts/ComparisonBarChart';
import { BudgetModal, PlanModal } from '@/components/BudgetModals';
import { computeBudgetOverview } from '@/lib/budgets';

export default function BudgetsPage() {
  const { data, today, actions } = useStore();
  const { t, tp } = usePrefs();
  const f = useFormat();
  const toast = useToast();
  const { confirm } = useUI();
  const [modal, setModal] = useState(null);
  useVisit('budgets');

  const o = useMemo(() => computeBudgetOverview(data, today), [data, today]);
  const plans = useMemo(() => [...data.plans].sort((a, b) => (a.date < b.date ? -1 : 1)), [data.plans]);
  const plannedInPeriod = plans.filter((p) => p.date >= today && p.date <= o.range.end).reduce((s, p) => s + p.amount, 0);
  const unlimited = Object.entries(o.spentByCat)
    .filter(([cat]) => !data.budgets.categories[cat])
    .sort((a, b) => b[1] - a[1]);

  const deletePlan = async (p) => {
    const ok = await confirm({ title: t('plans.deleteTitle'), message: t('plans.deleteMessage', { title: p.title }), confirmLabel: t('common.delete'), danger: true });
    if (ok && actions.deletePlan(p.id).ok) toast.success(t('toast.planDeleted'));
  };
  const payPlan = async (p) => {
    const ok = await confirm({ title: t('plans.payTitle'), message: t('plans.payMessage', { title: p.title, amount: f.money(p.amount) }), confirmLabel: t('plans.pay') });
    if (ok && actions.payPlan(p.id).ok) toast.success(t('toast.planPaid'));
  };

  const periodLabel = o.period === 'week' ? t('budget.thisWeek') : f.month(today);

  return (
    <div className="page">
      <PageHeader
        title={t('nav.budgets')}
        subtitle={`${periodLabel} · ${f.range(o.range.start, o.range.end)}`}
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setModal({ type: 'plan' })}>
              <CalendarPlus size={16} /> <span className="hide-sm">{t('plans.add')}</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setModal({ type: 'budget' })}>
              <Settings2 size={16} /> {o.hasBudget ? t('budget.edit') : t('budget.setup')}
            </button>
          </>
        }
      />

      {!o.hasBudget ? (
        <div className="card">
          <EmptyState
            icon={Wallet}
            title={t('empty.budgetTitle')}
            text={t('empty.budgetText')}
            action={
              <button type="button" className="btn btn-primary" onClick={() => setModal({ type: 'budget' })}>
                <Settings2 size={16} /> {t('budget.setup')}
              </button>
            }
          />
        </div>
      ) : (
        <>
          {o.alerts.length > 0 && (
            <div className="alerts-stack">
              {o.alerts.map((a) => {
                const name = a.scope === 'total' ? t('budget.overall') : t(`cat.${a.category}`);
                const Icon = a.threshold >= 100 ? ShieldAlert : TriangleAlert;
                return (
                  <div key={a.key} className={`alert ${a.threshold >= 90 ? 'alert-danger' : 'alert-warning'}`}>
                    <Icon size={18} />
                    <span>
                      <strong>{t(a.threshold >= 100 ? 'alert.over' : 'alert.reached', { name, pct: Math.floor(a.pct) })}</strong>{' '}
                      {a.status.remaining >= 0 ? t('notif.remaining', { amount: f.money(a.status.remaining) }) : t('budget.overBy', { amount: f.money(-a.status.remaining) })}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <section className="grid grid-main">
            <div className="card budget-overview">
              {o.overall ? (
                <>
                  <ProgressRing value={o.overall.pct} size={150} stroke={12} level={o.overall.level}>
                    <strong className="ring-value-text">{f.pct(o.overall.pct)}</strong>
                    <span className="muted small">{t('budget.used')}</span>
                  </ProgressRing>
                  <div className="budget-overview-info">
                    <div className="muted small">{t('budget.overall')}</div>
                    <div className="budget-big">
                      {f.money(o.overall.spent)} <span className="muted">/ {f.money(o.overall.limit)}</span>
                    </div>
                    <div className={o.overall.remaining >= 0 ? 'text-income' : 'text-expense'}>
                      {o.overall.remaining >= 0 ? t('budget.left', { amount: f.money(o.overall.remaining) }) : t('budget.overBy', { amount: f.money(-o.overall.remaining) })}
                    </div>
                    <div className="budget-facts">
                      <div>
                        <CalendarClock size={15} />
                        <span>
                          {t('budget.daysLeft')}: <strong>{o.daysLeft} {tp('unit.days', o.daysLeft)}</strong>
                        </span>
                      </div>
                      <div>
                        <Coins size={15} />
                        <span>
                          {t('budget.safeDaily')}: <strong>{f.money(Math.floor(o.safeDaily))}</strong>
                        </span>
                      </div>
                      <div>
                        <Gauge size={15} />
                        <span>
                          {t('budget.forecast')}: <strong className={o.forecast > o.overall.limit ? 'text-expense' : ''}>{f.money(Math.round(o.forecast))}</strong>
                        </span>
                      </div>
                      {plannedInPeriod > 0 && (
                        <div>
                          <CalendarPlus size={15} />
                          <span>
                            {t('budget.plannedLeft')}: <strong>{f.money(o.overall.remaining - plannedInPeriod)}</strong>
                          </span>
                        </div>
                      )}
                    </div>
                    {o.forecast > o.overall.limit && <p className="small muted">{t('budget.forecastWarn')}</p>}
                  </div>
                </>
              ) : (
                <EmptyState compact icon={Wallet} title={t('budget.noTotal')} text={t('budget.noTotalText')} />
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">{t('budget.planVsFact')}</h2>
                  <p className="card-subtitle">{t('budget.planVsFactHint')}</p>
                </div>
              </div>
              {o.categories.length ? (
                <ComparisonBarChart
                  data={o.categories.map((c) => ({ label: t(`cat.${c.category}`), limit: c.limit, spent: c.spent }))}
                  a={{ key: 'limit', name: t('budget.planned'), color: 'var(--series-prev)' }}
                  b={{ key: 'spent', name: t('budget.actual'), color: 'var(--series-current)' }}
                  valueFormatter={(v) => f.compactNumber(v)}
                  tooltipValue={(v) => f.money(v)}
                />
              ) : (
                <EmptyState compact icon={Sparkles} title={t('budget.noCategoryLimits')} />
              )}
            </div>
          </section>

          {o.categories.length > 0 && (
            <section>
              <h2 className="section-title">{t('budget.categoryLimits')}</h2>
              <div className="grid grid-3">
                {o.categories.map((c) => (
                  <div key={c.category} className={`card limit-card level-${c.level}`}>
                    <div className="limit-card-head">
                      <CategoryIcon category={c.category} size={38} />
                      <div>
                        <div className="limit-card-name">{t(`cat.${c.category}`)}</div>
                        <div className="muted small">
                          {f.money(c.spent)} / {f.money(c.limit)}
                        </div>
                      </div>
                      <span className={`limit-pct level-${c.level}`}>{f.pct(c.pct)}</span>
                    </div>
                    <ProgressBar value={c.pct} level={c.level} label={t(`cat.${c.category}`)} />
                    <div className="small">
                      {c.remaining >= 0 ? (
                        <span className="muted">{t('budget.left', { amount: f.money(c.remaining) })}</span>
                      ) : (
                        <span className="text-expense">{t('budget.overBy', { amount: f.money(-c.remaining) })}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {unlimited.length > 0 && (
            <div className="card">
              <div className="card-header">
                <h2 className="card-title">{t('budget.unlimited')}</h2>
              </div>
              <div className="chips-wrap">
                {unlimited.map(([cat, amount]) => (
                  <span key={cat} className="chip static">
                    {t(`cat.${cat}`)} · {f.money(amount)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">{t('plans.title')}</h2>
            <p className="card-subtitle">{t('plans.hint')}</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setModal({ type: 'plan' })}>
            <CalendarPlus size={15} /> {t('plans.add')}
          </button>
        </div>
        {plans.length === 0 ? (
          <EmptyState compact icon={CalendarClock} title={t('plans.empty')} text={t('plans.emptyText')} />
        ) : (
          <div className="plan-list">
            {plans.map((p) => (
              <div key={p.id} className={`plan-row ${p.date < today ? 'overdue' : ''}`}>
                <CategoryIcon category={p.category} size={36} />
                <div className="plan-info">
                  <div className="plan-title">{p.title}</div>
                  <div className="muted small">
                    {p.date === today ? t('common.today') : f.date(p.date)} · {t(`cat.${p.category}`)}
                    {p.date < today && <span className="text-expense"> · {t('plans.overdue')}</span>}
                  </div>
                </div>
                <strong className="plan-amount">{f.money(p.amount)}</strong>
                <div className="row-actions">
                  <button type="button" className="btn-icon success" onClick={() => payPlan(p)} aria-label={t('plans.pay')} title={t('plans.pay')}>
                    <CircleCheck size={17} />
                  </button>
                  <button type="button" className="btn-icon" onClick={() => setModal({ type: 'plan', plan: p })} aria-label={t('common.edit')} title={t('common.edit')}>
                    <Pencil size={16} />
                  </button>
                  <button type="button" className="btn-icon danger" onClick={() => deletePlan(p)} aria-label={t('common.delete')} title={t('common.delete')}>
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}
            <div className="plan-total">
              <span className="muted">{t('plans.total')}</span>
              <strong>{f.money(plans.reduce((s, p) => s + p.amount, 0))}</strong>
            </div>
          </div>
        )}
      </section>

      {modal?.type === 'budget' && <BudgetModal onClose={() => setModal(null)} />}
      {modal?.type === 'plan' && <PlanModal plan={modal.plan} onClose={() => setModal(null)} />}
    </div>
  );
}
