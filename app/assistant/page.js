'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Sparkles, SendHorizontal, Lightbulb, ShieldCheck, TrendingUp, PiggyBank, TriangleAlert, MonitorPlay, Target, Coins, Bot, User, Eraser } from 'lucide-react';
import { useStore, useFormat, useVisit } from '@/lib/store';
import { usePrefs } from '@/lib/prefs';
import { PageHeader } from '@/components/ui/primitives';
import { createAssistant, SUGGESTIONS } from '@/lib/assistant';
import { goalProgress } from '@/lib/goals';

const INSIGHT_ICONS = { TrendingUp, PiggyBank, TriangleAlert, MonitorPlay, Target, Coins };

function AnswerBlocks({ blocks }) {
  return (
    <div className="answer">
      {blocks.map((b, i) => {
        if (b.type === 'text') return <p key={i}>{b.text}</p>;
        if (b.type === 'tip')
          return (
            <div key={i} className="answer-tip">
              <Lightbulb size={16} /> <span>{b.text}</span>
            </div>
          );
        if (b.type === 'note')
          return (
            <p key={i} className="answer-note">
              {b.text}
            </p>
          );
        if (b.type === 'card')
          return (
            <div key={i} className="answer-card">
              <strong>{b.title}</strong>
              <p>{b.text}</p>
              <span className="answer-card-meta">{b.meta}</span>
            </div>
          );
        if (b.type === 'list')
          return (
            <ul key={i} className="answer-list">
              {b.items.map((it, j) => (
                <li key={j}>
                  <span>{it.label}</span>
                  {it.value && <strong className={it.tone ? `text-${it.tone}` : ''}>{it.value}</strong>}
                </li>
              ))}
            </ul>
          );
        return null;
      })}
    </div>
  );
}

export default function AssistantPage() {
  const { data, today, profile, actions } = useStore();
  const { t, lang } = usePrefs();
  const f = useFormat();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const listRef = useRef(null);
  const storageKey = `moneyflow:chat:${profile?.id}`;
  useVisit('assistant');

  const assistant = useMemo(() => createAssistant({ data, today, t, f }), [data, today, t, f]);
  const insights = useMemo(() => assistant.insights(), [assistant]);
  const firstGoal = data.goals.find((g) => !goalProgress(g).done);

  // Suhbat faqat joriy brauzer sessiyasida saqlanadi
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || '[]');
      if (Array.isArray(saved) && saved.length) setMessages(saved);
    } catch {
      /* e'tiborsiz */
    }
  }, [storageKey]);

  useEffect(() => {
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-40)));
    } catch {
      /* e'tiborsiz */
    }
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, storageKey, typing]);

  const suggestionText = (key) => {
    if (key === 'goal') return firstGoal ? t('ai.sug.goalNamed', { name: firstGoal.name }) : t('ai.sug.goalAmount', { amount: f.money(f.currency === 'UZS' ? 5000000 : 500) });
    return t(`ai.sug.${key}`);
  };

  const ask = (question) => {
    const q = question.trim();
    if (!q || typing) return;
    setInput('');
    setMessages((m) => [...m, { id: Date.now(), role: 'user', text: q }]);
    setTyping(true);
    actions.recordAiQuestion();
    setTimeout(() => {
      const res = assistant.answer(q);
      setMessages((m) => [...m, { id: Date.now() + 1, role: 'assistant', blocks: res.blocks }]);
      setTyping(false);
    }, 280);
  };

  return (
    <div className="page">
      <PageHeader eyebrow={t('ai.eyebrow')} title="MoneyFlow AI" subtitle={t('ai.subtitle')} />

      <div className="alert alert-info">
        <ShieldCheck size={18} />
        <span>{t('ai.disclaimer')}</span>
      </div>

      {insights.length > 0 && (
        <section className="grid grid-insights">
          {insights.map((ins) => {
            const Icon = INSIGHT_ICONS[ins.icon] || Sparkles;
            return (
              <div key={ins.id} className={`card insight tone-${ins.tone}`}>
                <span className="insight-icon">
                  <Icon size={18} />
                </span>
                <div>
                  <div className="insight-title">{ins.title}</div>
                  <div className="insight-text">{ins.text}</div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      <section className="card chat">
        <div className="chat-header">
          <span className="chat-avatar">
            <Sparkles size={18} />
          </span>
          <div>
            <div className="chat-name">MoneyFlow AI</div>
            <div className="muted small">{t('ai.localEngine')}</div>
          </div>
          {messages.length > 0 && (
            <button type="button" className="btn btn-ghost btn-sm ml-auto" onClick={() => setMessages([])}>
              <Eraser size={15} /> {t('ai.clear')}
            </button>
          )}
        </div>

        <div className="chat-messages" ref={listRef} aria-live="polite">
          <div className="msg msg-assistant">
            <span className="msg-avatar">
              <Bot size={16} />
            </span>
            <div className="msg-bubble">
              <p>{t('ai.welcome', { name: profile?.name || '' })}</p>
            </div>
          </div>
          {messages.map((m) =>
            m.role === 'user' ? (
              <div key={m.id} className="msg msg-user">
                <div className="msg-bubble">{m.text}</div>
                <span className="msg-avatar">
                  <User size={16} />
                </span>
              </div>
            ) : (
              <div key={m.id} className="msg msg-assistant">
                <span className="msg-avatar">
                  <Bot size={16} />
                </span>
                <div className="msg-bubble">
                  <AnswerBlocks blocks={m.blocks} />
                </div>
              </div>
            ),
          )}
          {typing && (
            <div className="msg msg-assistant">
              <span className="msg-avatar">
                <Bot size={16} />
              </span>
              <div className="msg-bubble typing" aria-label={t('ai.typing')}>
                <span />
                <span />
                <span />
              </div>
            </div>
          )}
        </div>

        <div className="chat-suggestions" key={lang}>
          {SUGGESTIONS.map((k) => (
            <button key={k} type="button" className="chip" onClick={() => ask(suggestionText(k))} disabled={typing}>
              {suggestionText(k)}
            </button>
          ))}
        </div>

        <form
          className="chat-input"
          onSubmit={(e) => {
            e.preventDefault();
            ask(input);
          }}
        >
          <input
            className="input"
            value={input}
            maxLength={300}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('ai.placeholder')}
            aria-label={t('ai.placeholder')}
          />
          <button type="submit" className="btn btn-primary" disabled={!input.trim() || typing} aria-label={t('ai.send')}>
            <SendHorizontal size={18} />
          </button>
        </form>
      </section>
    </div>
  );
}
