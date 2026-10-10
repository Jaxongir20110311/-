'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, Download, Upload, RotateCcw, Receipt, Repeat, Pause, Play, Trash2, SearchX, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { useStore, useFormat } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useUI } from '@/lib/ui';
import { useToast } from '@/components/Toast';
import { PageHeader, Segmented, EmptyState, Badge } from '@/components/ui/primitives';
import TransactionList from '@/components/TransactionList';
import CsvImportModal from '@/components/CsvImportModal';
import { CategoryIcon } from '@/components/Icons';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@/lib/categories';
import { addDays, endOfMonth, monthKey, shiftMonthKey, startOfMonth } from '@/lib/dates';
import { totals } from '@/lib/analytics';
import { transactionsToCSV, downloadTextFile } from '@/lib/csv';

const PAGE_SIZE = 60;
const DEFAULT_FILTERS = { q: '', type: 'all', category: 'all', period: 'all', from: '', to: '', sort: 'date_desc' };

function periodRange(period, today, from, to) {
  switch (period) {
    case 'thisMonth':
      return [startOfMonth(today), endOfMonth(today)];
    case 'lastMonth': {
      const key = shiftMonthKey(monthKey(today), -1);
      return [`${key}-01`, endOfMonth(`${key}-01`)];
    }
    case 'last7':
      return [addDays(today, -6), today];
    case 'last30':
      return [addDays(today, -29), today];
    case 'last90':
      return [addDays(today, -89), today];
    case 'thisYear':
      return [`${today.slice(0, 4)}-01-01`, `${today.slice(0, 4)}-12-31`];
    case 'custom':
      return [from || '0000-01-01', to || '9999-12-31'];
    default:
      return null;
  }
}

function RecurringList() {
  const { data, actions } = useStore();
  const { t } = usePrefs();
  const f = useFormat();
  const toast = useToast();
  const { confirm, openTransaction } = useUI();

  if (!data.recurring.length) {
    return (
      <div className="card">
        <EmptyState
          icon={Repeat}
          title={t('recurring.emptyTitle')}
          text={t('recurring.emptyText')}
          action={
            <button type="button" className="btn btn-primary" onClick={() => openTransaction()}>
              <Plus size={16} /> {t('tx.addShort')}
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="card">
      <div className="recurring-list">
        {data.recurring.map((r) => {
          const count = data.transactions.filter((x) => x.recurringId === r.id).length;
          return (
            <div key={r.id} className={`recurring-row ${r.active ? '' : 'paused'}`}>
              <CategoryIcon category={r.category} />
              <div className="recurring-info">
                <div className="recurring-title">
                  {r.title} {!r.active && <Badge tone="warning">{t('recurring.paused')}</Badge>}
                </div>
                <div className="muted small">
                  {t(`freq.${r.frequency}`)} · {t('recurring.next', { date: f.date(r.nextDate) })} · {t('recurring.created', { count })}
                </div>
              </div>
              <div className={`recurring-amount ${r.type === 'income' ? 'text-income' : 'text-expense'}`}>
                {r.type === 'income' ? '+' : '−'}
                {f.money(r.amount)}
              </div>
              <div className="row-actions">
                <button
                  type="button"
                  className="btn-icon"
                  onClick={() => {
                    const res = actions.toggleRecurring(r.id);
                    if (res.ok) toast.success(t(res.active ? 'toast.recurringResumed' : 'toast.recurringPaused'));
                  }}
                  aria-label={r.active ? t('recurring.pause') : t('recurring.resume')}
                  title={r.active ? t('recurring.pause') : t('recurring.resume')}
                >
                  {r.active ? <Pause size={16} /> : <Play size={16} />}
                </button>
                <button
                  type="button"
                  className="btn-icon danger"
                  aria-label={t('common.delete')}
                  title={t('common.delete')}
                  onClick={async () => {
                    const ok = await confirm({ title: t('recurring.deleteTitle'), message: t('recurring.deleteMessage', { title: r.title }), confirmLabel: t('common.delete'), danger: true });
                    if (ok && actions.deleteRecurring(r.id).ok) toast.success(t('toast.recurringDeleted'));
                  }}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <p className="muted small card-note">{t('recurring.note')}</p>
    </div>
  );
}

export default function TransactionsPage() {
  const { data, today, actions } = useStore();
  const { t } = usePrefs();
  const f = useFormat();
  const toast = useToast();
  const { openTransaction } = useUI();
  const [tab, setTab] = useState('list');
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('tab') === 'recurring') setTab('recurring');
    const type = params.get('type');
    if (type === 'income' || type === 'expense') setFilters((p) => ({ ...p, type }));
  }, []);

  const set = (key, value) => {
    setFilters((prev) => {
      const next = { ...prev, [key]: value };
      if (key === 'type') next.category = 'all';
      return next;
    });
    setLimit(PAGE_SIZE);
  };

  const filtered = useMemo(() => {
    const q = filters.q.trim().toLowerCase();
    const range = periodRange(filters.period, today, filters.from, filters.to);
    const list = data.transactions.filter((tx) => {
      if (filters.type !== 'all' && tx.type !== filters.type) return false;
      if (filters.category !== 'all' && tx.category !== filters.category) return false;
      if (range && (tx.date < range[0] || tx.date > range[1])) return false;
      if (q && !tx.title.toLowerCase().includes(q) && !(tx.note || '').toLowerCase().includes(q)) return false;
      return true;
    });
    const [field, dir] = filters.sort.split('_');
    const k = dir === 'asc' ? 1 : -1;
    return list.sort((a, b) => {
      if (field === 'amount') return (a.amount - b.amount) * k || (a.date < b.date ? 1 : -1);
      if (a.date !== b.date) return (a.date < b.date ? -1 : 1) * k;
      return (a.createdAt - b.createdAt) * k;
    });
  }, [data.transactions, filters, today]);

  const summary = useMemo(() => totals(filtered), [filtered]);
  const active = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);
  const categories = filters.type === 'income' ? INCOME_CATEGORIES : filters.type === 'expense' ? EXPENSE_CATEGORIES : [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES];

  const exportCsv = () => {
    const list = active ? filtered : data.transactions;
    if (!list.length) {
      toast.info(t('toast.nothingToExport'));
      return;
    }
    downloadTextFile(`moneyflow-${today}.csv`, transactionsToCSV([...list].sort((a, b) => (a.date < b.date ? -1 : 1))));
    actions.logExport(list.length);
    toast.success(t('toast.exported', { count: list.length }));
  };

  return (
    <div className="page">
      <PageHeader
        title={t('nav.transactions')}
        subtitle={t('tx.subtitle')}
        actions={
          <>
            <button type="button" className="btn btn-ghost" onClick={() => setImportOpen(true)}>
              <Upload size={16} /> <span className="hide-sm">{t('csv.import')}</span>
            </button>
            <button type="button" className="btn btn-ghost" onClick={exportCsv}>
              <Download size={16} /> <span className="hide-sm">{active ? t('csv.exportFiltered') : t('csv.export')}</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={() => openTransaction()}>
              <Plus size={17} /> {t('tx.addShort')}
            </button>
          </>
        }
      />

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'list', label: t('tx.tabAll'), icon: Receipt },
          { value: 'recurring', label: t('tx.tabRecurring'), icon: Repeat },
        ]}
      />

      {tab === 'recurring' ? (
        <RecurringList />
      ) : (
        <>
          <div className="card filters">
            <div className="search-input">
              <Search size={17} />
              <input
                className="input"
                type="search"
                placeholder={t('tx.searchPlaceholder')}
                value={filters.q}
                onChange={(e) => set('q', e.target.value)}
                aria-label={t('tx.search')}
              />
            </div>
            <div className="filters-row">
              <Segmented
                size="sm"
                value={filters.type}
                onChange={(v) => set('type', v)}
                ariaLabel={t('tx.type')}
                options={[
                  { value: 'all', label: t('common.all') },
                  { value: 'income', label: t('tx.incomePlural'), icon: ArrowDownLeft },
                  { value: 'expense', label: t('tx.expensePlural'), icon: ArrowUpRight },
                ]}
              />
              <select className="input select select-sm" value={filters.category} onChange={(e) => set('category', e.target.value)} aria-label={t('tx.category')}>
                <option value="all">{t('tx.allCategories')}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {t(`cat.${c.id}`)}
                  </option>
                ))}
              </select>
              <select className="input select select-sm" value={filters.period} onChange={(e) => set('period', e.target.value)} aria-label={t('tx.period')}>
                {['all', 'thisMonth', 'lastMonth', 'last7', 'last30', 'last90', 'thisYear', 'custom'].map((p) => (
                  <option key={p} value={p}>
                    {t(`filter.${p}`)}
                  </option>
                ))}
              </select>
              <select className="input select select-sm" value={filters.sort} onChange={(e) => set('sort', e.target.value)} aria-label={t('tx.sort')}>
                {['date_desc', 'date_asc', 'amount_desc', 'amount_asc'].map((s) => (
                  <option key={s} value={s}>
                    {t(`sort.${s}`)}
                  </option>
                ))}
              </select>
              {active && (
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setFilters(DEFAULT_FILTERS)}>
                  <RotateCcw size={14} /> {t('common.reset')}
                </button>
              )}
            </div>
            {filters.period === 'custom' && (
              <div className="filters-row">
                <label className="inline-field">
                  <span>{t('common.from')}</span>
                  <input type="date" className="input select-sm" value={filters.from} onChange={(e) => set('from', e.target.value)} />
                </label>
                <label className="inline-field">
                  <span>{t('common.to')}</span>
                  <input type="date" className="input select-sm" value={filters.to} min={filters.from || undefined} onChange={(e) => set('to', e.target.value)} />
                </label>
              </div>
            )}
          </div>

          <div className="summary-strip">
            <div>
              <span className="muted small">{t('tx.found')}</span>
              <strong>{f.number(summary.count)}</strong>
            </div>
            <div>
              <span className="muted small">{t('tx.incomePlural')}</span>
              <strong className="text-income">{f.money(summary.income)}</strong>
            </div>
            <div>
              <span className="muted small">{t('tx.expensePlural')}</span>
              <strong className="text-expense">{f.money(summary.expense)}</strong>
            </div>
            <div>
              <span className="muted small">{t('tx.difference')}</span>
              <strong className={summary.net >= 0 ? 'text-income' : 'text-expense'}>{f.money(summary.net, { sign: true })}</strong>
            </div>
          </div>

          <div className="card card-flush">
            {data.transactions.length === 0 ? (
              <EmptyState
                icon={Receipt}
                title={t('empty.txTitle')}
                text={t('empty.txText')}
                action={
                  <div className="btn-row">
                    <button type="button" className="btn btn-primary" onClick={() => openTransaction()}>
                      <Plus size={16} /> {t('tx.addShort')}
                    </button>
                    <button type="button" className="btn btn-ghost" onClick={() => setImportOpen(true)}>
                      <Upload size={16} /> {t('csv.import')}
                    </button>
                  </div>
                }
              />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={SearchX}
                title={t('empty.filterTitle')}
                text={t('empty.filterText')}
                action={
                  <button type="button" className="btn btn-ghost" onClick={() => setFilters(DEFAULT_FILTERS)}>
                    <RotateCcw size={16} /> {t('common.resetFilters')}
                  </button>
                }
              />
            ) : (
              <>
                <TransactionList transactions={filtered.slice(0, limit)} grouped={filters.sort.startsWith('date')} />
                {filtered.length > limit && (
                  <div className="load-more">
                    <button type="button" className="btn btn-ghost" onClick={() => setLimit((l) => l + PAGE_SIZE)}>
                      {t('common.showMore', { count: Math.min(PAGE_SIZE, filtered.length - limit) })}
                    </button>
                    <span className="muted small">{t('common.shownOf', { shown: limit, total: filtered.length })}</span>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      )}

      {importOpen && <CsvImportModal onClose={() => setImportOpen(false)} />}
    </div>
  );
}
