'use client';

import { useMemo, useState } from 'react';
import {
  History, Plus, Pencil, Trash2, Upload, Download, Target, HandCoins, Wallet, CalendarPlus, CircleCheck, Repeat,
  Pause, Play, Gift, Trophy, CalendarCheck, Settings, Sparkles, Eraser, UserPlus, Undo2, ArrowUpFromLine,
} from 'lucide-react';
import { useStore, useFormat } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useUI } from '@/lib/ui';
import { useToast } from '@/components/Toast';
import { PageHeader, EmptyState, Segmented } from '@/components/ui/primitives';
import { isoFromTimestamp } from '@/lib/dates';

const META = {
  tx_add: { icon: Plus, group: 'tx', tone: 'accent' },
  tx_update: { icon: Pencil, group: 'tx' },
  tx_delete: { icon: Trash2, group: 'tx', tone: 'danger' },
  tx_restore: { icon: Undo2, group: 'tx' },
  tx_import: { icon: Upload, group: 'tx', tone: 'info' },
  export: { icon: Download, group: 'system', tone: 'info' },
  goal_add: { icon: Target, group: 'goals', tone: 'accent' },
  goal_update: { icon: Pencil, group: 'goals' },
  goal_delete: { icon: Trash2, group: 'goals', tone: 'danger' },
  goal_deposit: { icon: HandCoins, group: 'goals', tone: 'accent' },
  goal_withdraw: { icon: ArrowUpFromLine, group: 'goals', tone: 'warning' },
  budget_update: { icon: Wallet, group: 'budget', tone: 'info' },
  plan_add: { icon: CalendarPlus, group: 'budget' },
  plan_update: { icon: Pencil, group: 'budget' },
  plan_delete: { icon: Trash2, group: 'budget', tone: 'danger' },
  plan_paid: { icon: CircleCheck, group: 'budget', tone: 'accent' },
  recurring_add: { icon: Repeat, group: 'tx', tone: 'info' },
  recurring_run: { icon: Repeat, group: 'tx' },
  recurring_pause: { icon: Pause, group: 'tx', tone: 'warning' },
  recurring_resume: { icon: Play, group: 'tx' },
  recurring_delete: { icon: Trash2, group: 'tx', tone: 'danger' },
  quest_claim: { icon: Gift, group: 'game', tone: 'warning' },
  achievement: { icon: Trophy, group: 'game', tone: 'warning' },
  checkin: { icon: CalendarCheck, group: 'game', tone: 'accent' },
  settings: { icon: Settings, group: 'system' },
  demo_loaded: { icon: Sparkles, group: 'system', tone: 'info' },
  data_cleared: { icon: Eraser, group: 'system', tone: 'danger' },
  profile_created: { icon: UserPlus, group: 'system', tone: 'accent' },
};

export default function ActivityPage() {
  const { data, today, actions } = useStore();
  const { t } = usePrefs();
  const f = useFormat();
  const toast = useToast();
  const { confirm } = useUI();
  const [group, setGroup] = useState('all');

  const describe = (e) => {
    const m = e.meta || {};
    return t(`activity.${e.type}`, {
      title: m.title,
      name: m.id && e.type === 'achievement' ? t(`ach.${m.id}.title`) : m.id && e.type === 'quest_claim' ? t(`quest.${m.id}.title`) : m.name,
      amount: m.amount !== undefined ? f.money(m.amount) : '',
      count: m.count,
      xp: m.xp,
      sign: m.txType === 'income' ? '+' : m.txType === 'expense' ? '−' : '',
      freq: m.frequency ? t(`freq.${m.frequency}`) : '',
    });
  };

  const groups = useMemo(() => {
    const list = data.activity.filter((e) => group === 'all' || (META[e.type]?.group || 'system') === group);
    const out = [];
    for (const e of list) {
      const date = isoFromTimestamp(e.ts);
      const last = out[out.length - 1];
      if (last && last.date === date) last.items.push(e);
      else out.push({ date, items: [e] });
    }
    return out;
  }, [data.activity, group]);

  const clear = async () => {
    const ok = await confirm({ title: t('activity.clearTitle'), message: t('activity.clearMessage'), confirmLabel: t('activity.clear'), danger: true });
    if (ok) {
      actions.clearActivity();
      toast.success(t('toast.activityCleared'));
    }
  };

  return (
    <div className="page">
      <PageHeader
        title={t('nav.activity')}
        subtitle={t('activity.subtitle', { count: data.activity.length })}
        actions={
          data.activity.length > 0 && (
            <button type="button" className="btn btn-ghost" onClick={clear}>
              <Eraser size={16} /> {t('activity.clear')}
            </button>
          )
        }
      />
      <div className="scroll-x">
        <Segmented
          value={group}
          onChange={setGroup}
          options={['all', 'tx', 'goals', 'budget', 'game', 'system'].map((g) => ({ value: g, label: t(`activity.group.${g}`) }))}
        />
      </div>

      <div className="card">
        {groups.length === 0 ? (
          <EmptyState icon={History} title={t('activity.emptyTitle')} text={t('activity.emptyText')} />
        ) : (
          <div className="timeline">
            {groups.map((g) => (
              <section key={g.date} className="timeline-group">
                <div className="timeline-date">{g.date === today ? t('common.today') : f.date(g.date)}</div>
                <ul>
                  {g.items.map((e) => {
                    const meta = META[e.type] || { icon: History };
                    const Icon = meta.icon;
                    return (
                      <li key={e.id} className="timeline-item">
                        <span className={`timeline-icon tone-${meta.tone || 'neutral'}`}>
                          <Icon size={15} />
                        </span>
                        <span className="timeline-text">{describe(e)}</span>
                        <span className="timeline-time muted small">{f.time(e.ts)}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
