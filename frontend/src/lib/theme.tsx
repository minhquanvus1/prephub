import { useEffect, useState } from 'react';

export type Theme = 'system' | 'light' | 'dark';
const KEY = 'goielts-theme';
const ORDER: Theme[] = ['system', 'light', 'dark'];

export function readTheme(): Theme {
  try {
    const t = localStorage.getItem(KEY);
    return t === 'light' || t === 'dark' ? t : 'system';
  } catch {
    return 'system';
  }
}

/** Adds or removes the "dark" class on <html>. "system" follows the device setting, live. */
export function applyTheme(theme: Theme) {
  const dark = theme === 'dark' || (theme === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', dark);
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readTheme);

  useEffect(() => {
    applyTheme(theme);
    try {
      localStorage.setItem(KEY, theme);
    } catch {
      // storage unavailable: theme still applies for this visit
    }
    if (theme !== 'system') return;
    const media = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme('system');
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [theme]);

  const next = () => setTheme((t) => ORDER[(ORDER.indexOf(t) + 1) % ORDER.length]);
  return { theme, setTheme, next };
}

const isDark = () => document.documentElement.classList.contains('dark');

/** Simple light/dark switch. Until the learner clicks it, the site follows the device setting. */
export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [dark, setDark] = useState(isDark);

  useEffect(() => {
    const obs = new MutationObserver(() => setDark(isDark()));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    setDark(isDark());
    return () => obs.disconnect();
  }, [theme]);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={dark}
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      title={dark ? 'Dark mode — click for light' : 'Light mode — click for dark'}
      aria-label="Dark mode"
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
        dark ? 'border-ink/20 bg-ink/20' : 'border-ink/15 bg-ink/10'
      }`}
    >
      <span
        className={`flex h-5 w-5 items-center justify-center rounded-full bg-card text-[11px] shadow ${dark ? 'translate-x-6' : 'translate-x-1'}`}
        aria-hidden
      >
        {dark ? '🌙' : '☀️'}
      </span>
    </button>
  );
}
