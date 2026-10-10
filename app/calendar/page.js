'use client';

import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, CalendarDays, Repeat, CalendarClock, CalendarCheck2 } from 'lucide-react';
import { useStore, useFormat } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useUI } from '@/lib/ui';
import { PageHeader, EmptyState } from '@/components/ui/primitives';
import TransactionList from '@/components/TransactionList';
import { CategoryIcon } from '@/components/Icons';
import { addDays, endOfMonth, endOfWeek, monthKey, shiftMonthKey, startOfWeek } from '@/lib/dates';
import { WEEKDAYS_SHORT } from '@/lib/format';
import { upcomingOccurrences } from '@/lib/recurring';
import { totalsInRange } from '@/lib/analytics';

export default function CalendarPage() {
  const { data, today } = useStore();
  const { t, lang } = usePrefs();
  const f = useFormat();
  const { openTransaction } = useUI();
  const [month, setMonth] = useState(monthKey(today));
  const [selected, setSelected] = useState(today);

  const cal = useMemo(() => {
    const first = `${month}-01`;
    const last = endOfMonth(first);
    const gridStart = startOfWeek(first);
    const gridEnd = endOfWeek(last);
    const byDay = new Map();
    for (const tx of data.transactions) {
      if (tx.date < gridStart || tx.date > gridEnd) continue;
      const d = byDay.get(tx.date) || { income: 0, expense: 0, items: [] };
      if (tx.type === 'income') d.income += tx.amount;
      else d.expense += tx.amount;
      d.items.push(tx);
      byDay.set(tx.date, d);
    }
    const upcoming = upcomingOccurrences(data.recurring, addDays(today, 1), gridEnd).filter((o) => o.date >= gridStart);
    const plansByDay = new Map();
    for (const p of data.plans) if (p.date >= gridStart && p.date <= gridEnd) plansByDay.set(p.date, [...(plansByDay.get(p.date) || []), p]);
    const recByDay = new Map();
    for (const o of upcoming) recByDay.set(o.date, [...(recByDay.get(o.date) || []), o]);
    let maxExpense = 0;
    for (const [date, d] of byDay) if (date.startsWith(month)) maxExpense = Math.max(maxExpense, d.expense);
    const cells = [];
    for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) cells.push(d);
    return { first, last, cells, byDay, plansByDay, recByDay, maxExpense, totals: totalsInRange(data.transactions, first, last) };
  }, [data, month, today]);

  const day = cal.byDay.get(selected);
  const dayItems = day ? [...day.items].sort((a, b) => b.createdAt - a.createdAt) : [];
  const dayPlans = cal.plansByDay.get(selected) || [];
  const dayRec = cal.recByDay.get(selected) || [];

  const goMonth = (n) => {
    const next = shiftMonthKey(month, n);
    setMonth(next);
    setSelected(next === monthKey(today) ? today : `${next}-01`);
  };

  return (
    <div className="page">
      <PageHeader
        title={t('nav.calendar')}
        subtitle={t('cal.subtitle')}
        actions={
          <button type="button" className="btn btn-primary" onClick={() => openTransaction({ initial: { date: selected } })}>
            <Plus size={17} /> {t('cal.addOnDate')}
          </button>
        }
      />

      <section className="grid grid-calendar">
        <div className="card calendar-card">
          <div className="calendar-head">
            <div className="calendar-nav">
              <button type="button" className="btn-icon" onClick={() => goMonth(-1)} aria-label={t('cal.prev')}>
                <ChevronLeft size={18} />
              </button>
              <h2 className="card-title">{f.month(month)}</h2>
              <button type="button" className="btn-icon" onClick={() => goMonth(1)} aria-label={t('cal.next')}>
                <ChevronRight size={18} />
              </button>
              {month !== monthKey(today) && (
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={() => {
                    setMonth(monthKey(today));
                    setSelected(today);
                  }}
                >
                  {t('common.today')}
                </button>
              )}
            </div>
            <div className="calendar-totals">
              <span className="text-income">+{f.compact(cal.totals.income)}</span>
              <span className="text-expense">−{f.compact(cal.totals.expense)}</span>
            </div>
          </div>

          <div className="calendar-grid" role="grid" aria-label={f.month(month)}>
            {WEEKDAYS_SHORT[lang].map((w) => (
              <div key={w} className="calendar-weekday" role="columnheader">
                {w}
              </div>
            ))}
            {cal.cells.map((date) => {
              const d = cal.byDay.get(date);
              const outside = !date.startsWith(month);
              const intensity = d && cal.maxExpense ? d.expense / cal.maxExpense : 0;
              const hasPlan = cal.plansByDay.has(date);
              const hasRec = cal.recByDay.has(date);
              return (
                <button
                  key={date}
                  type="button"
                  role="gridcell"
                  className={`calendar-cell ${outside ? 'outside' : ''} ${date === today ? 'today' : ''} ${date === selected ? 'selected' : ''}`}
                  style={intensity ? { '--heat': (0.08 + intensity * 0.32).toFixed(2) } : undefined}
                  onClick={() => setSelected(date)}
                  aria-label={f.date(date)}
                  aria-selected={date === selected}
                >
                  <span className="calendar-day">{Number(date.slice(8))}</span>
                  {d?.income > 0 && <span className="calendar-amt text-income">+{f.compactNumber(d.income)}</span>}
                  {d?.expense > 0 && <span className="calendar-amt text-expense">−{f.compactNumber(d.expense)}</span>}
                  {(hasPlan || hasRec) && (
                    <span className="calendar-markers">
                      {hasPlan && <span className="marker marker-plan" />}
                      {hasRec && <span className="marker marker-rec" />}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="calendar-legend">
            <span>
              <span className="marker marker-plan" /> {t('cal.legendPlan')}
            </span>
            <span>
              <span className="marker marker-rec" /> {t('cal.legendRecurring')}
            </span>
            <span>
              <span className="heat-swatch" /> {t('cal.legendHeat')}
            </span>
          </div>
        </div>

        <div className="card day-panel">
          <div className="card-header">
            <div>
              <h2 className="card-title">{selected === today ? t('common.today') : f.date(selected)}</h2>
              <p className="card-subtitle">{f.weekday(selected)}</p>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => openTransaction({ initial: { date: selected } })}>
              <Plus size={15} /> {t('common.add')}
            </button>
          </div>
          {day && (
            <div className="day-totals">
              <span className="text-income">+{f.money(day.income)}</span>
              <span className="text-expense">−{f.money(day.expense)}</span>
            </div>
          )}
          {dayItems.length > 0 && <TransactionList transactions={dayItems} />}
          {dayPlans.length > 0 && (
            <div className="day-section">
              <div className="day-section-title">
                <CalendarClock size={15} /> {t('plans.title')}
              </div>
              {dayPlans.map((p) => (
                <div key={p.id} className="mini-row">
                  <CategoryIcon category={p.category} size={32} />
                  <span>{p.title}</span>
                  <strong className="ml-auto">{f.money(p.amount)}</strong>
                </div>
              ))}
            </div>
          )}
          {dayRec.length > 0 && (
            <div className="day-section">
              <div className="day-section-title">
                <Repeat size={15} /> {t('cal.upcomingRecurring')}
              </div>
              {dayRec.map((o) => (
                <div key={`${o.rule.id}-${o.date}`} className="mini-row">
                  <CategoryIcon category={o.rule.category} size={32} />
                  <span>{o.rule.title}</span>
                  <strong className={`ml-auto ${o.rule.type === 'income' ? 'text-income' : 'text-expense'}`}>
                    {o.rule.type === 'income' ? '+' : '−'}
                    {f.money(o.rule.amount)}
                  </strong>
                </div>
              ))}
            </div>
          )}
          {!dayItems.length && !dayPlans.length && !dayRec.length && (
            <EmptyState compact icon={selected > today ? CalendarDays : CalendarCheck2} title={t('cal.emptyDay')} text={selected > today ? t('cal.emptyFuture') : t('cal.emptyPast')} />
          )}
        </div>
      </section>
    </div>
  );
}
