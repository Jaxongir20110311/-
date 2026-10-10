'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import {
  ArrowDownLeft, ArrowUpRight, Wallet, TrendingUp, TrendingDown, PiggyBank, ChevronRight, Target,
  Flame, Receipt, Sparkles, ChartPie, Plus,
} from 'lucide-react';
import { useStore, useFormat } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useUI } from '@/lib/ui';
import { PageHeader, StatCard, Delta, EmptyState, ProgressBar, Segmented } from '@/components/ui/primitives';
import AreaTrendChart from '@/components/charts/AreaTrendChart';
import CategoryDonut from '@/components/charts/CategoryDonut';
import TransactionList from '@/components/TransactionList';
import { GoalVisual } from '@/components/Icons';
import { addDays, daysInMonth, monthKey, parseISODate, shiftMonthKey, startOfMonth } from '@/lib/dates';
import { currentBalance, dailySeries, expensesByCategory, monthlySeries, pctChange, totalsInRange } from '@/lib/analytics';
import { goalForecast, goalProgress, goalsSummary } from '@/lib/goals';
import { computeBudgetOverview } from '@/lib/budgets';
import { buildGameContext, levelInfo, totalXP } from '@/lib/gamification';

function greetingKey() {
  const h = new Date().getHours();
  if (h < 5) return 'dash.greetingNight';
  if (h < 12) return 'dash.greetingMorning';
  if (h < 18) return 'dash.greetingDay';
  return 'dash.greetingEvening';
}

export default function DashboardPage() {
  const { data, today, profile } = useStore();
  const { t, tp } = usePrefs();
  const f = useFormat();
  const { openTransaction } = useUI();
  const [range, setRange] = useState('30d');

  const s = useMemo(() => {
    const txs = data.transactions;
    const sb = data.settings.startingBalance;
    const curKey = monthKey(today);
    const prevKey = shiftMonthKey(curKey, -1);
    const prevDate = parseISODate(`${prevKey}-01`);
    const dayN = Math.min(Number(today.slice(8)), daysInMonth(prevDate.getFullYear(), prevDate.getMonth()));
    const cur = totalsInRange(txs, startOfMonth(today), today);
    const prev = totalsInRange(txs, `${prevKey}-01`, `${prevKey}-${String(dayN).padStart(2, '0')}`);
    const balance = currentBalance(txs, sb, today);
    const goals = goalsSummary(data.goals);
    const daily = dailySeries(txs, sb, addDays(today, -29), today);
    const monthly = monthlySeries(txs, sb, curKey, 6);
    const balanceMonthAgo = daily.length ? daily[0].balance - daily[0].net : balance;
    return {
      cur, prev, balance, goals, daily, monthly,
      free: balance - goals.saved,
      balanceChange: pctChange(balance, balanceMonthAgo),
      categories: expensesByCategory(txs, startOfMonth(today), today),
      recent: [...txs].filter((x) => x.date <= today).sort((a, b) => (a.date === b.date ? b.createdAt - a.createdAt : a.date < b.date ? 1 : -1)).slice(0, 6),
      activeGoals: data.goals.filter((g) => !goalProgress(g).done).slice(0, 3),
      budget: computeBudgetOverview(data, today),
      game: buildGameContext(data, today),
      level: levelInfo(totalXP(data)),
    };
  }, [data, today]);

  const empty = data.transactions.length === 0;
  const chartData = range === '30d' ? s.daily : s.monthly;

  return (
    <div className="page">
      <PageHeader
        eyebrow={t(greetingKey())}
        title={profile?.name ? t('dash.titleNamed', { name: profile.name }) : t('nav.dashboard')}
        subtitle={t('dash.subtitle')}
        actions={
          <>
            <button type="button" className="btn btn-income" onClick={() => openTransaction({ initial: { type: 'income' } })}>
              <ArrowDownLeft size={17} /> {t('dash.addIncome')}
            </button>
            <button type="button" className="btn btn-expense" onClick={() => openTransaction({ initial: { type: 'expense' } })}>
              <ArrowUpRight size={17} /> {t('dash.addExpense')}
            </button>
          </>
        }
      />

      {empty && (
        <div className="card onboarding">
          <div className="onboarding-text">
            <h2>{t('dash.onboardTitle')}</h2>
            <p className="muted">{t('dash.onboardText')}</p>
          </div>
          <div className="onboarding-steps">
            <button type="button" className="onboard-step" onClick={() => openTransaction({ initial: { type: 'income' } })}>
              <span className="step-num">1</span> {t('dash.onboardStep1')}
            </button>
            <button type="button" className="onboard-step" onClick={() => openTransaction({ initial: { type: 'expense' } })}>
              <span className="step-num">2</span> {t('dash.onboardStep2')}
            </button>
            <Link href="/savings" className="onboard-step">
              <span className="step-num">3</span> {t('dash.onboardStep3')}
            </Link>
            <Link href="/budgets" className="onboard-step">
              <span className="step-num">4</span> {t('dash.onboardStep4')}
            </Link>
          </div>
        </div>
      )}

      <section className="dash-top">
        <div className="card hero-card">
          <div className="hero-head">
            <span className="hero-label">
              <Wallet size={16} /> {t('dash.totalBalance')}
            </span>
            <Delta value={s.balanceChange} suffix={t('dash.vs30days')} />
          </div>
          <div className={`hero-value ${s.balance < 0 ? 'negative' : ''}`}>{f.money(s.balance)}</div>
          <div className="hero-split">
            <div>
              <span className="muted small">{t('dash.inGoals')}</span>
              <strong>{f.money(s.goals.saved)}</strong>
            </div>
            <div>
              <span className="muted small">{t('dash.free')}</span>
              <strong className={s.free < 0 ? 'text-expense' : ''}>{f.money(s.free)}</strong>
            </div>
          </div>
          <div className="hero-spark">
            <AreaTrendChart data={s.daily} series={[{ key: 'balance', name: t('dash.balance'), color: 'var(--accent)' }]} height={70} minimal tooltipLabel={(k) => f.date(k)} tooltipValue={(v) => f.money(v)} />
          </div>
        </div>

        <StatCard
          label={t('dash.monthIncome')}
          icon={TrendingUp}
          tone="income"
          value={f.money(s.cur.income)}
          delta={<Delta value={pctChange(s.cur.income, s.prev.income)} goodWhenUp />}
          footer={t('dash.vsLastMonth')}
        />
        <StatCard
          label={t('dash.monthExpense')}
          icon={TrendingDown}
          tone="expense"
          value={f.money(s.cur.expense)}
          delta={<Delta value={pctChange(s.cur.expense, s.prev.expense)} goodWhenUp={false} />}
          footer={t('dash.vsLastMonth')}
        />
        <StatCard
          label={t('dash.netSavings')}
          icon={PiggyBank}
          tone={s.cur.net >= 0 ? 'accent' : 'expense'}
          value={f.money(s.cur.net, { sign: true })}
          delta={<Delta value={pctChange(s.cur.net, s.prev.net)} goodWhenUp />}
          footer={s.cur.income > 0 ? t('dash.savingsRate', { pct: Math.round((s.cur.net / s.cur.income) * 100) }) : t('dash.vsLastMonth')}
        />
      </section>

      <section className="grid grid-main">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">{t('dash.balanceChart')}</h2>
              <p className="card-subtitle">{range === '30d' ? t('dash.last30') : t('dash.last6m')}</p>
            </div>
            <Segmented
              size="sm"
              value={range}
              onChange={setRange}
              options={[
                { value: '30d', label: t('period.30d') },
                { value: '6m', label: t('period.6m') },
              ]}
            />
          </div>
          {empty ? (
            <EmptyState compact icon={ChartPie} title={t('empty.chartTitle')} text={t('empty.chartText')} />
          ) : (
            <AreaTrendChart
              data={chartData}
              series={[{ key: 'balance', name: t('dash.balance'), color: 'var(--accent)' }]}
              xFormatter={(k) => (range === '30d' ? f.dateShort(k) : f.monthShort(k))}
              yFormatter={(v) => f.compactNumber(v)}
              tooltipLabel={(k) => (range === '30d' ? f.date(k) : f.month(k))}
              tooltipValue={(v) => f.money(v)}
            />
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">{t('dash.categories')}</h2>
              <p className="card-subtitle">{f.month(today)}</p>
            </div>
            <Link href="/analytics" className="link-more">
              {t('common.more')} <ChevronRight size={15} />
            </Link>
          </div>
          {s.categories.length ? (
            <CategoryDonut items={s.categories} size={180} />
          ) : (
            <EmptyState compact icon={ChartPie} title={t('empty.noExpensesTitle')} text={t('empty.noExpensesText')} />
          )}
        </div>
      </section>

      <section className="grid grid-main">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">{t('dash.recent')}</h2>
            <Link href="/transactions" className="link-more">
              {t('dash.allTransactions')} <ChevronRight size={15} />
            </Link>
          </div>
          {s.recent.length ? (
            <TransactionList transactions={s.recent} withActions={false} />
          ) : (
            <EmptyState
              compact
              icon={Receipt}
              title={t('empty.txTitle')}
              text={t('empty.txText')}
              action={
                <button type="button" className="btn btn-primary btn-sm" onClick={() => openTransaction()}>
                  <Plus size={15} /> {t('tx.addShort')}
                </button>
              }
            />
          )}
        </div>

        <div className="stack">
          <div className="card">
            <div className="card-header">
              <h2 className="card-title">{t('dash.activeGoals')}</h2>
              <Link href="/savings" className="link-more">
                {t('common.all')} <ChevronRight size={15} />
              </Link>
            </div>
            {s.activeGoals.length ? (
              <ul className="mini-goals">
                {s.activeGoals.map((g) => {
                  const fc = goalForecast(g, today);
                  return (
                    <li key={g.id}>
                      <Link href="/savings" className="mini-goal">
                        <GoalVisual goal={g} size={40} />
                        <div className="mini-goal-body">
                          <div className="mini-goal-top">
                            <span className="mini-goal-name">{g.name}</span>
                            <span className="mini-goal-pct">{f.pct(fc.pct)}</span>
                          </div>
                          <ProgressBar value={fc.pct} size="sm" label={g.name} />
                          <div className="muted small">
                            {f.money(fc.saved)} / {f.money(fc.target)}
                          </div>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState
                compact
                icon={Target}
                title={t('empty.goalsTitle')}
                action={
                  <Link href="/savings" className="btn btn-ghost btn-sm">
                    <Plus size={15} /> {t('goals.create')}
                  </Link>
                }
              />
            )}
          </div>

          <div className="card dash-widgets">
            <Link href="/budgets" className="widget">
              <span className="widget-icon tone-accent">
                <Wallet size={18} />
              </span>
              <span className="widget-body">
                <span className="widget-label">{t('dash.budget')}</span>
                {s.budget.overall ? (
                  <>
                    <span className="widget-value">
                      {f.pct(s.budget.overall.pct)} · {t('budget.leftShort', { amount: f.compact(s.budget.overall.remaining) })}
                    </span>
                    <ProgressBar value={s.budget.overall.pct} level={s.budget.overall.level} size="sm" label={t('dash.budget')} />
                  </>
                ) : (
                  <span className="widget-value muted">{t('dash.noBudget')}</span>
                )}
              </span>
            </Link>
            <Link href="/achievements" className="widget">
              <span className="widget-icon tone-warning">
                <Flame size={18} />
              </span>
              <span className="widget-body">
                <span className="widget-label">{t('game.streak')}</span>
                <span className="widget-value">
                  {s.game.streak} {tp('unit.days', s.game.streak)}
                </span>
                <span className="muted small">{t('game.levelLine', { level: s.level.level, xp: s.level.into, need: s.level.need })}</span>
              </span>
            </Link>
            <Link href="/assistant" className="widget">
              <span className="widget-icon tone-info">
                <Sparkles size={18} />
              </span>
              <span className="widget-body">
                <span className="widget-label">MoneyFlow AI</span>
                <span className="widget-value muted">{t('dash.aiTeaser')}</span>
              </span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
