'use client';

import { Pencil, Trash2, Repeat, Clock } from 'lucide-react';
import { CategoryIcon } from './Icons';
import { useFormat, useStore } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useUI } from '@/lib/ui';
import { useToast } from './Toast';

export function TransactionRow({ tx, showDate = true, onEdit, onDelete }) {
  const { t } = usePrefs();
  const f = useFormat();
  const { today } = useStore();
  const future = tx.date > today;
  return (
    <div className={`tx-row ${future ? 'is-future' : ''}`}>
      <button type="button" className="tx-main" onClick={() => onEdit(tx)} aria-label={`${t('common.edit')}: ${tx.title}`}>
        <CategoryIcon category={tx.category} />
        <span className="tx-info">
          <span className="tx-title">
            {tx.title}
            {tx.recurringId && <Repeat size={13} className="tx-flag" aria-label={t('tx.recurringBadge')} />}
            {future && (
              <span className="badge badge-info">
                <Clock size={11} /> {t('tx.future')}
              </span>
            )}
          </span>
          <span className="tx-meta">
            {t(`cat.${tx.category}`)} · {t(`method.${tx.method}`)}
            {showDate && <> · {f.dateShort(tx.date)}</>}
            {tx.note && <span className="tx-note"> · {tx.note}</span>}
          </span>
        </span>
        <span className={`tx-amount ${tx.type === 'income' ? 'text-income' : 'text-expense'}`}>
          {tx.type === 'income' ? '+' : '−'}
          {f.money(tx.amount)}
        </span>
      </button>
      {onDelete && (
        <div className="tx-actions">
          <button type="button" className="btn-icon" onClick={() => onEdit(tx)} aria-label={t('common.edit')} title={t('common.edit')}>
            <Pencil size={16} />
          </button>
          <button type="button" className="btn-icon danger" onClick={() => onDelete(tx)} aria-label={t('common.delete')} title={t('common.delete')}>
            <Trash2 size={16} />
          </button>
        </div>
      )}
    </div>
  );
}

// Tahrirlash va o'chirish (tasdiqlash + bekor qilish imkoniyati bilan) uchun umumiy hook
export function useTransactionActions() {
  const { actions } = useStore();
  const { openTransaction, confirm } = useUI();
  const toast = useToast();
  const { t } = usePrefs();
  const f = useFormat();
  return {
    edit: (tx) => openTransaction({ tx }),
    remove: async (tx) => {
      const ok = await confirm({
        title: t('tx.deleteTitle'),
        message: t('tx.deleteMessage', { title: tx.title, amount: f.money(tx.amount) }),
        confirmLabel: t('common.delete'),
        danger: true,
      });
      if (!ok) return;
      const res = actions.deleteTransaction(tx.id);
      if (res.ok) toast.success(t('toast.txDeleted'), { action: { label: t('common.undo'), onClick: () => actions.restoreTransaction(res.tx) } });
    },
  };
}

export default function TransactionList({ transactions, grouped = false, withActions = true }) {
  const f = useFormat();
  const { t } = usePrefs();
  const { today } = useStore();
  const { edit, remove } = useTransactionActions();

  if (!grouped) {
    return (
      <div className="tx-list">
        {transactions.map((tx) => (
          <TransactionRow key={tx.id} tx={tx} onEdit={edit} onDelete={withActions ? remove : undefined} />
        ))}
      </div>
    );
  }

  const groups = [];
  for (const tx of transactions) {
    const last = groups[groups.length - 1];
    if (last && last.date === tx.date) last.items.push(tx);
    else groups.push({ date: tx.date, items: [tx] });
  }

  return (
    <div className="tx-groups">
      {groups.map((g) => {
        const net = g.items.reduce((s, x) => s + (x.type === 'income' ? x.amount : -x.amount), 0);
        const label = g.date === today ? t('common.today') : f.date(g.date, { year: g.date.slice(0, 4) !== today.slice(0, 4) });
        return (
          <section key={g.date} className="tx-group">
            <div className="tx-group-header">
              <span>
                {label} <span className="muted">· {f.weekday(g.date)}</span>
              </span>
              <span className={net >= 0 ? 'text-income' : 'text-expense'}>{f.money(net, { sign: true })}</span>
            </div>
            <div className="tx-list">
              {g.items.map((tx) => (
                <TransactionRow key={tx.id} tx={tx} showDate={false} onEdit={edit} onDelete={withActions ? remove : undefined} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
