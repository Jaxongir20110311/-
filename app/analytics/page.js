'use client';

import { useMemo, useState } from 'react';
import { TrendingUp, TrendingDown, Scale, CalendarDays, ShoppingBag, Crown, Leaf, ChartPie } from 'lucide-react';
import { useStore, useFormat, useVisit } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { PageHeader, Segmented, StatCard, Delta, EmptyState } from '@/components/ui/primitives';
import { CategoryDot } from '@/components/Icons';
import AreaTrendChart from '@/components/charts/AreaTrendChart';
import IncomeExpenseChart from '@/components/charts/IncomeExpenseChart';
import CategoryDonut from '@/components/charts/CategoryDonut';
import ComparisonBarChart from '@/components/charts/ComparisonBarChart';
import {
  averageDailyExpense, biggestExpense, bucketFor, bucketSeries, compareRangesByCategory, dailySeries,
  daysWithoutExpenses, expensesByCategory, getPeriodRange, monthlySeries, pctChange, previousRange, totalsInRange,
} from '@/lib/analytics';
import { addDays, daysInMonth, endOfMonth, monthKey, parseISODate, shiftMonthKey, startOfMonth } from '@/lib/dates';

export default function AnalyticsPage() {
  const { data, today } = useStore();
  const { t } = usePrefs();
  const f = useFormat();
  const [period, setPeriod] = useState('month');
  const [balanceMode, setBalanceMode] = useState('days');
  useVisit('analytics');

  const a = useMemo(() => {
    const txs = data.transactions;
    const sb = data.settings.startingBalance;
    const range = getPeriodRange(period, today);
    const prev = previousRange(range);
    const cur = totalsInRange(txs, range.start, range.end);
    const prv = totalsInRange(txs, prev.start, prev.end);
    const bucket = bucketFor(period);

    const curMonth = { start: startOfMonth(today), end: today };
    const prevKey = shiftMonthKey(monthKey(today), -1);
    const prevMonthStart = `${prevKey}-01`;
    const pd = parseISODate(prevMonthStart);
    const samePeriodEnd = `${prevKey}-${String(Math.min(Number(today.slice(8)), daysInMonth(pd.getFullYear(), pd.getMonth()))).padStart(2, '0')}`;
    const prevMonthFull = { start: prevMonthStart, end: endOfMonth(prevMonthStart) };

    const cats = expensesByCategory(txs, range.start, range.end);
    return {
      range, cur, prv, bucket, cats,
      bars: bucketSeries(txs, range.start, range.end, bucket),
      daily: dailySeries(txs, sb, range.start, range.end),
      monthly: monthlySeries(txs, sb, monthKey(today), 12),
      biggest: biggestExpense(txs, range.start, range.end),
      avgDaily: averageDailyExpense(txs, range.start, range.end, today),
      avgDailyPrev: averageDailyExpense(txs, prev.start, prev.end, today),
      noSpendDays: daysWithoutExpenses(txs, range.start, range.end, today),
      monthCompare: compareRangesByCategory(txs, curMonth, prevMonthFull),
      curMonthExpense: totalsInRange(txs, curMonth.start, curMonth.end).expense,
      prevMonthExpense: totalsInRange(txs, prevMonthFull.start, prevMonthFull.end).expense,
      prevSamePeriod: totalsInRange(txs, prevMonthStart, samePeriodEnd).expense,
    };
  }, [data, today, period]);

  const hasData = data.transactions.length > 0;
  const xFmt = (k) => (a.bucket === 'month' ? f.monthShort(k) : f.dateShort(k));
  const barLabel = (k) => {
    if (a.bucket === 'month') return f.month(k);
    if (a.bucket === 'week') return `${f.dateShort(k)} – ${f.dateShort(addDays(k, 6))}`;
    return `${f.weekday(k)}, ${f.date(k)}`;
  };
  const top = a.cats[0];

  return (
    <div className="page">
      <PageHeader
        title={t('nav.analytics')}
        subtitle={f.range(a.range.start, a.range.end)}
        actions={
          <Segmented
            value={period}
            onChange={setPeriod}
            ariaLabel={t('tx.period')}
            options={['week', 'month', 'quarter', 'year'].map((p) => ({ value: p, label: t(`period.${p}`) }))}
          />
        }
      />

      {!hasData ? (
        <div className="card">
          <EmptyState icon={ChartPie} title={t('empty.analyticsTitle')} text={t('empty.analyticsText')} />
        </div>
      ) : (
        <>
          <section className="grid grid-4">
            <StatCard label={t('tx.incomePlural')} icon={TrendingUp} tone="income" value={f.money(a.cur.income)} delta={<Delta value={pctChange(a.cur.income, a.prv.income)} />} footer={t('an.vsPrev')} />
            <StatCard label={t('tx.expensePlural')} icon={TrendingDown} tone="expense" value={f.money(a.cur.expense)} delta={<Delta value={pctChange(a.cur.expense, a.prv.expense)} goodWhenUp={false} />} footer={t('an.vsPrev')} />
            <StatCard label={t('tx.difference')} icon={Scale} tone={a.cur.net >= 0 ? 'accent' : 'expense'} value={f.money(a.cur.net, { sign: true })} footer={t('an.netHint')} />
            <StatCard label={t('an.avgDaily')} icon={CalendarDays} tone="info" value={f.money(Math.round(a.avgDaily))} delta={<Delta value={pctChange(a.avgDaily, a.avgDailyPrev)} goodWhenUp={false} />} footer={t('an.vsPrev')} />
          </section>

          <section className="grid grid-3">
            <div className="card highlight-card">
              <span className="highlight-icon tone-expense">
                <ShoppingBag size={20} />
              </span>
              <div>
                <div className="muted small">{t('an.biggest')}</div>
                {a.biggest ? (
                  <>
                    <div className="highlight-value">{f.money(a.biggest.amount)}</div>
                    <div className="small">
                      {a.biggest.title} · {t(`cat.${a.biggest.category}`)} · {f.dateShort(a.biggest.date)}
                    </div>
                  </>
                ) : (
                  <div className="muted">{t('an.noExpenses')}</div>
                )}
              </div>
            </div>
            <div className="card highlight-card">
              <span className="highlight-icon tone-warning">
                <Crown size={20} />
              </span>
              <div>
                <div className="muted small">{t('an.topCategory')}</div>
                {top ? (
                  <>
                    <div className="highlight-value">{t(`cat.${top.category}`)}</div>
                    <div className="small">
                      {f.money(top.amount)} · {t('an.shareOfExpenses', { pct: Math.round(top.share) })}
                    </div>
                  </>
                ) : (
                  <div className="muted">{t('an.noExpenses')}</div>
                )}
              </div>
            </div>
            <div className="card highlight-card">
              <span className="highlight-icon tone-income">
                <Leaf size={20} />
              </span>
              <div>
                <div className="muted small">{t('an.noSpendDays')}</div>
                <div className="highlight-value">{a.noSpendDays}</div>
                <div className="small muted">{t('an.noSpendHint')}</div>
              </div>
            </div>
          </section>

          <section className="grid grid-main-rev">
            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">{t('an.byCategory')}</h2>
                  <p className="card-subtitle">{t(`period.${period}`)}</p>
                </div>
              </div>
              {a.cats.length ? <CategoryDonut items={a.cats} size={190} /> : <EmptyState compact icon={ChartPie} title={t('an.noExpenses')} />}
            </div>
            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">{t('an.incomeVsExpense')}</h2>
                  <p className="card-subtitle">{t(`an.bucket.${a.bucket}`)}</p>
                </div>
              </div>
              <IncomeExpenseChart data={a.bars} xFormatter={xFmt} yFormatter={(v) => f.compactNumber(v)} tooltipLabel={barLabel} tooltipValue={(v) => f.money(v)} />
            </div>
          </section>

          <section className="card">
            <div className="card-header">
              <div>
                <h2 className="card-title">{t('an.balance')}</h2>
                <p className="card-subtitle">{balanceMode === 'days' ? f.range(a.range.start, a.range.end) : t('an.last12m')}</p>
              </div>
              <Segmented
                size="sm"
                value={balanceMode}
                onChange={setBalanceMode}
                options={[
                  { value: 'days', label: t('an.byDays') },
                  { value: 'months', label: t('an.byMonths') },
                ]}
              />
            </div>
            <AreaTrendChart
              data={balanceMode === 'days' ? a.daily : a.monthly}
              series={[{ key: 'balance', name: t('dash.balance'), color: 'var(--accent)' }]}
              xFormatter={(k) => (balanceMode === 'days' ? f.dateShort(k) : f.monthShort(k, true))}
              yFormatter={(v) => f.compactNumber(v)}
              tooltipLabel={(k) => (balanceMode === 'days' ? f.date(k) : f.month(k))}
              tooltipValue={(v) => f.money(v)}
              height={280}
            />
          </section>

          <section className="grid grid-2">
            <div className="card">
              <div className="card-header">
                <div>
                  <h2 className="card-title">{t('an.monthCompare')}</h2>
                  <p className="card-subtitle">{t('an.monthCompareHint')}</p>
                </div>
              </div>
              <div className="compare-totals">
                <div>
                  <span className="muted small">{f.month(today)}</span>
                  <strong>{f.money(a.curMonthExpense)}</strong>
                </div>
                <div>
                  <span className="muted small">{f.month(shiftMonthKey(monthKey(today), -1))}</span>
                  <strong>{f.money(a.prevMonthExpense)}</strong>
                </div>
                <div>
                  <span className="muted small">{t('an.samePeriod')}</span>
                  <strong>{f.money(a.prevSamePeriod)}</strong>
                  <Delta value={pctChange(a.curMonthExpense, a.prevSamePeriod)} goodWhenUp={false} />
                </div>
              </div>
              {a.monthCompare.length ? (
                <ComparisonBarChart
                  data={a.monthCompare.slice(0, 8).map((c) => ({ ...c, label: t(`cat.${c.category}`) }))}
                  a={{ key: 'current', name: t('an.currentMonth'), color: 'var(--series-current)' }}
                  b={{ key: 'previous', name: t('an.previousMonth'), color: 'var(--series-prev)' }}
                  valueFormatter={(v) => f.compactNumber(v)}
                  tooltipValue={(v) => f.money(v)}
                />
              ) : (
                <EmptyState compact icon={ChartPie} title={t('an.noExpenses')} />
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h2 className="card-title">{t('an.categoryTable')}</h2>
              </div>
              {a.cats.length ? (
                <div className="table-wrap">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>{t('tx.category')}</th>
                        <th className="num">{t('tx.amount')}</th>
                        <th className="num">%</th>
                        <th className="num hide-sm">{t('an.count')}</th>
                        <th className="num hide-sm">{t('an.avgCheck')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {a.cats.map((c) => (
                        <tr key={c.category}>
                          <td>
                            <span className="table-cat">
                              <CategoryDot category={c.category} /> {t(`cat.${c.category}`)}
                            </span>
                          </td>
                          <td className="num">{f.money(c.amount)}</td>
                          <td className="num">{f.pct(c.share)}</td>
                          <td className="num hide-sm">{c.count}</td>
                          <td className="num hide-sm">{f.money(Math.round(c.avg))}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <EmptyState compact icon={ChartPie} title={t('an.noExpenses')} />
              )}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
