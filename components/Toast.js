'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { CircleCheck, CircleX, TriangleAlert, Info, Trophy, X } from 'lucide-react';
import { useT } from '@/lib/prefs';

const ToastContext = createContext(null);
const ICONS = { success: CircleCheck, error: CircleX, warning: TriangleAlert, info: Info, achievement: Trophy };
const DURATION = { success: 3500, info: 4000, warning: 6000, error: 6000, achievement: 5000 };
const MAX_VISIBLE = 4;

function ToastItem({ toast, onClose }) {
  const t = useT();
  const Icon = ICONS[toast.kind] || Info;
  useEffect(() => {
    const timer = setTimeout(() => onClose(toast.id), toast.duration);
    return () => clearTimeout(timer);
  }, [toast.id, toast.duration, onClose]);

  return (
    <div className={`toast toast-${toast.kind}`} role={toast.kind === 'error' ? 'alert' : 'status'}>
      <span className="toast-icon">
        <Icon size={18} />
      </span>
      <div className="toast-body">
        {toast.title && <div className="toast-title">{toast.title}</div>}
        <div className="toast-message">{toast.message}</div>
      </div>
      {toast.action && (
        <button
          type="button"
          className="toast-action"
          onClick={() => {
            toast.action.onClick();
            onClose(toast.id);
          }}
        >
          {toast.action.label}
        </button>
      )}
      <button type="button" className="toast-close" onClick={() => onClose(toast.id)} aria-label={t('common.close')}>
        <X size={16} />
      </button>
    </div>
  );
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const counter = useRef(0);

  const remove = useCallback((id) => setToasts((list) => list.filter((x) => x.id !== id)), []);

  const push = useCallback((kind, message, opts = {}) => {
    counter.current += 1;
    const id = counter.current;
    // Bekor qilish tugmasi bo'lsa, foydalanuvchiga ko'proq vaqt beriladi
    const duration = opts.duration || (opts.action ? 8000 : DURATION[kind]);
    setToasts((list) => [...list, { id, kind, message, ...opts, duration }].slice(-MAX_VISIBLE));
    return id;
  }, []);

  const api = useMemo(
    () => ({
      success: (m, o) => push('success', m, o),
      error: (m, o) => push('error', m, o),
      warning: (m, o) => push('warning', m, o),
      info: (m, o) => push('info', m, o),
      achievement: (m, o) => push('achievement', m, o),
      dismiss: remove,
    }),
    [push, remove],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="toast-stack" aria-live="polite">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onClose={remove} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast ToastProvider ichida ishlatilishi kerak');
  return ctx;
}
