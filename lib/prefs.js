'use client';

// Interfeys sozlamalari (til va mavzu). Ular profilga bog'liq emas — kirish sahifasida ham ishlaydi.
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { readJSON, writeJSON } from './storage';
import { LANGUAGES, translate, translatePlural } from './i18n';

const PrefsContext = createContext(null);
const THEMES = ['dark', 'light', 'system'];
const DEFAULT_PREFS = { language: 'ru', theme: 'dark' };

function resolveTheme(theme) {
  if (theme !== 'system') return theme;
  if (typeof window === 'undefined') return 'dark';
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

export function PrefsProvider({ children }) {
  const [prefs, setPrefsState] = useState(DEFAULT_PREFS);
  const [resolvedTheme, setResolvedTheme] = useState('dark');

  useEffect(() => {
    const saved = readJSON('prefs', null);
    if (saved && typeof saved === 'object') {
      setPrefsState({
        language: LANGUAGES.some((l) => l.id === saved.language) ? saved.language : DEFAULT_PREFS.language,
        theme: THEMES.includes(saved.theme) ? saved.theme : DEFAULT_PREFS.theme,
      });
    }
  }, []);

  useEffect(() => {
    const apply = () => {
      const r = resolveTheme(prefs.theme);
      setResolvedTheme(r);
      document.documentElement.dataset.theme = r;
      document.documentElement.style.colorScheme = r;
    };
    apply();
    document.documentElement.lang = prefs.language;
    if (prefs.theme !== 'system') return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: light)');
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [prefs.theme, prefs.language]);

  const setPrefs = useCallback((patch) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...patch };
      writeJSON('prefs', next);
      return next;
    });
  }, []);

  const value = useMemo(() => {
    const lang = prefs.language;
    const t = (key, vars) => translate(lang, key, vars);
    const tp = (key, n) => translatePlural(lang, key, n);
    return { prefs, setPrefs, lang, t, tp, resolvedTheme };
  }, [prefs, setPrefs, resolvedTheme]);

  return <PrefsContext.Provider value={value}>{children}</PrefsContext.Provider>;
}

export function usePrefs() {
  const ctx = useContext(PrefsContext);
  if (!ctx) throw new Error('usePrefs PrefsProvider ichida ishlatilishi kerak');
  return ctx;
}

export function useT() {
  return usePrefs().t;
}

// <head> ichida gidratatsiyadan oldin bajariladigan skript — mavzu "miltillashi"ning oldini oladi
export const THEME_BOOTSTRAP_SCRIPT = `(function(){try{var p=JSON.parse(localStorage.getItem('moneyflow:prefs')||'{}');var t=p.theme||'dark';if(t==='system'){t=window.matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'}document.documentElement.dataset.theme=t;document.documentElement.style.colorScheme=t;if(p.language)document.documentElement.lang=p.language}catch(e){document.documentElement.dataset.theme='dark'}})();`;
