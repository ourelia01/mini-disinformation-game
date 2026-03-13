'use client';

import { useCallback, useEffect, useState } from 'react';

const STORAGE_KEY = 'lean-sim-theme';

export default function ThemeController() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [ready, setReady] = useState(false);

  const applyTheme = useCallback((next: 'light' | 'dark') => {
    setTheme(next);
    document.documentElement.dataset.theme = next;
    window.localStorage.setItem(STORAGE_KEY, next);
  }, []);

  useEffect(() => {
    const stored = window.localStorage.getItem(STORAGE_KEY) as 'light' | 'dark' | null;
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initial = stored ?? (prefersDark ? 'dark' : 'light');
    applyTheme(initial);
    setReady(true);
  }, [applyTheme]);

  const toggle = () => {
    applyTheme(theme === 'light' ? 'dark' : 'light');
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className="fixed bottom-4 right-4 z-50 btn btn-secondary btn-sm"
      aria-live="polite"
    >
      {ready ? (theme === 'light' ? 'Switch to dark' : 'Switch to light') : 'Loading theme…'}
    </button>
  );
}
