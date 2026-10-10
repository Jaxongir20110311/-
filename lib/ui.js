'use client';

import { createContext, useContext } from 'react';

// Global modal oynalar: operatsiya qo'shish/tahrirlash va tasdiqlash dialogi
export const UIContext = createContext(null);

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error('useUI UIProvider ichida ishlatilishi kerak');
  return ctx;
}
