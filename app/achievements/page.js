'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { Flame, Trophy, Star, Lock, CalendarCheck, Gift, CircleCheck, Sparkles, ChevronRight } from 'lucide-react';
import { useStore, useFormat } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { useToast } from '@/components/Toast';
import { PageHeader, ProgressBar, ProgressRing } from '@/components/ui/primitives';
import { ACHIEVEMENTS, buildGameContext, evaluateQuests, levelInfo, totalXP } from '@/lib/gamification';
import { addDays, isoFromTimestamp, startOfWeek } from '@/lib/dates';
import { WEEKDAYS_SHORT } from '@/lib/format';

const HEATMAP_WEEKS = 12;

function QuestRow({ quest, onClaim }) {
  const { t } = usePrefs();
  const Icon = quest.icon;
  return (
    <div className={`quest ${quest.claimed ? 'claimed' : quest.done ? 'done' : ''}`}>
      <span className="quest-icon">
        <Icon size={18} />
      </span>
      <div className="quest-body">
        <div className="quest-title">{t(`quest.${quest.id}.title`)}</div>
        <div className="muted small">{t(`quest.${quest.id}.text`)}</div>
        {quest.target > 1 && (
          <div className="quest-progress">
            <ProgressBar value={(quest.progress / quest.target) * 100} size="sm" label={t(`quest.${quest.id}.title`)} />
            <span className="small muted">
              {quest.progress}/{quest.target}
            </span>
          </div>
        )}
      </div>
      <div className="quest-side">
        <span className="xp-chip">+{quest.xp} XP</span>
        {quest.claimed ? (
          <span className="small text-income">
            <CircleCheck size={14} /> {t('game.claimed')}
          </span>
        ) : quest.done ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onClaim(quest)}>
            <Gift size={14} /> {t('game.claim')}
          </button>
        ) : (
          <Link href={quest.href} className="btn btn-ghost btn-sm">
            {t('game.go')} <ChevronRight size={14} />
          </Link>
        )}
      </div>
    </div>
  );
}

export default function AchievementsPage() {
  const { data, today, actions } = useStore();
  const { t, tp, lang } = usePrefs();
  const f = useFormat();
  const toast = useToast();

  const g = useMemo(() => {
    const ctx = buildGameContext(data, today);
    const xp = totalXP(data);
    const quests = evaluateQuests(data, ctx);
    const monthPrefix = today.slice(0, 7);
    const weeks = [];
    const start = addDays(startOfWeek(today), -7 * (HEATMAP_WEEKS - 1));
    for (let w = 0; w < HEATMAP_WEEKS; w += 1) {
      const days = [];
      for (let d = 0; d < 7; d += 1) {
        const date = addDays(start, w * 7 + d);
        days.push({ date, active: ctx.logDays.has(date), future: date > today });
      }
      weeks.push(days);
    }
    return {
      ctx, xp, level: levelInfo(xp), quests, weeks,
      monthDays: [...ctx.logDays].filter((d) => d.startsWith(monthPrefix)).length,
      unlocked: ACHIEVEMENTS.filter((a) => data.game.achievements[a.id]).length,
    };
  }, [data, today]);

  const claim = (quest) => {
    if (actions.claimQuest(quest).ok) toast.success(t('toast.questClaimed', { xp: quest.xp }));
  };

  const checkIn = () => {
    if (actions.checkIn().ok) toast.success(t('toast.checkedIn'));
  };

  return (
    <div className="page">
      <PageHeader title={t('nav.achievements')} subtitle={t('game.subtitle')} />

      <section className="grid grid-main">
        <div className="card level-card">
          <ProgressRing value={g.level.pct} size={130} stroke={11}>
            <span className="muted small">{t('game.level')}</span>
            <strong className="level-number">{g.level.level}</strong>
          </ProgressRing>
          <div className="level-info">
            <div className="eyebrow">{t(g.level.titleKey)}</div>
            <div className="level-xp">
              {f.number(g.xp)} XP
            </div>
            <ProgressBar value={g.level.pct} label={t('game.level')} />
            <div className="muted small">{t('game.toNext', { xp: g.level.need - g.level.into, level: g.level.level + 1 })}</div>
            <p className="small muted">{t('game.fairPlay')}</p>
          </div>
        </div>

        <div className="card streak-card">
          <div className="streak-top">
            <span className="streak-flame">
              <Flame size={26} />
            </span>
            <div>
              <div className="streak-value">
                {g.ctx.streak} {tp('unit.days', g.ctx.streak)}
              </div>
              <div className="muted small">{t('game.currentStreak')}</div>
            </div>
          </div>
          <div className="streak-stats">
            <div>
              <strong>{g.ctx.bestStreak}</strong>
              <span className="muted small">{t('game.bestStreak')}</span>
            </div>
            <div>
              <strong>{g.monthDays}</strong>
              <span className="muted small">{t('game.monthDays')}</span>
            </div>
            <div>
              <strong>
                {g.unlocked}/{ACHIEVEMENTS.length}
              </strong>
              <span className="muted small">{t('game.achievements')}</span>
            </div>
          </div>
          {!g.ctx.todayLogged ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={checkIn}>
              <CalendarCheck size={15} /> {t('game.checkIn')}
            </button>
          ) : (
            <span className="small text-income">
              <CircleCheck size={14} /> {t('game.todayLogged')}
            </span>
          )}
          <p className="muted small">{t('game.checkInHint')}</p>
        </div>
      </section>

      <section className="grid grid-2">
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">{t('game.daily')}</h2>
              <p className="card-subtitle">{t('game.dailyHint')}</p>
            </div>
          </div>
          <div className="quest-list">
            {g.quests.daily.map((q) => (
              <QuestRow key={q.key} quest={q} onClaim={claim} />
            ))}
          </div>
        </div>
        <div className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">{t('game.weekly')}</h2>
              <p className="card-subtitle">{t('game.weeklyHint')}</p>
            </div>
          </div>
          <div className="quest-list">
            {g.quests.weekly.map((q) => (
              <QuestRow key={q.key} quest={q} onClaim={claim} />
            ))}
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">{t('game.heatmap')}</h2>
            <p className="card-subtitle">{t('game.heatmapHint', { weeks: HEATMAP_WEEKS })}</p>
          </div>
        </div>
        <div className="heatmap" role="img" aria-label={t('game.heatmap')}>
          <div className="heatmap-days">
            {WEEKDAYS_SHORT[lang].map((d, i) => (
              <span key={d}>{i % 2 === 0 ? d : ''}</span>
            ))}
          </div>
          {g.weeks.map((week) => (
            <div key={week[0].date} className="heatmap-week">
              {week.map((d) => (
                <span key={d.date} className={`heatmap-cell ${d.active ? 'active' : ''} ${d.future ? 'future' : ''} ${d.date === today ? 'today' : ''}`} title={`${f.date(d.date)}${d.active ? ` · ${t('game.logged')}` : ''}`} />
              ))}
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="section-title">
          <Trophy size={18} /> {t('game.achievements')}
        </h2>
        <div className="achievement-grid">
          {ACHIEVEMENTS.map((a) => {
            const unlockedAt = data.game.achievements[a.id];
            const progress = Math.min(a.target, a.progress(g.ctx));
            const Icon = a.icon;
            return (
              <div key={a.id} className={`card achievement ${unlockedAt ? 'unlocked' : 'locked'}`}>
                <span className="achievement-icon">{unlockedAt ? <Icon size={22} /> : <Lock size={20} />}</span>
                <div className="achievement-title">{t(`ach.${a.id}.title`)}</div>
                <div className="muted small">{t(`ach.${a.id}.text`)}</div>
                {unlockedAt ? (
                  <div className="achievement-foot">
                    <Star size={13} /> +{a.xp} XP · {f.dateShort(isoFromTimestamp(unlockedAt))}
                  </div>
                ) : (
                  <div className="achievement-foot">
                    <ProgressBar value={(progress / a.target) * 100} size="sm" label={t(`ach.${a.id}.title`)} />
                    <span className="small muted">
                      {progress}/{a.target} · +{a.xp} XP
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <p className="muted small">
          <Sparkles size={13} /> {t('game.note')}
        </p>
      </section>
    </div>
  );
}
