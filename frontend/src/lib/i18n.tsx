import { useSyncExternalStore } from 'react';
import { VI } from './i18n-vi';

/**
 * Two-language UI (English / Tiếng Việt).
 * Components write English and wrap it: t('Log in'). In Vietnamese mode the phrase is looked up in VI;
 * anything not translated yet simply stays in English, so pages can be translated gradually.
 * Use {name}-style placeholders for values: t('Hi {name}!', { name }).
 */
export type Lang = 'en' | 'vi';
const KEY = 'goielts-lang';
const listeners = new Set<() => void>();

function initial(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === 'en' || saved === 'vi') return saved;
  } catch {
    // storage unavailable
  }
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('vi') ? 'vi' : 'en';
}

let current: Lang = initial();
if (typeof document !== 'undefined') document.documentElement.lang = current;

export function getLang(): Lang {
  return current;
}

export function setLang(lang: Lang) {
  if (lang === current) return;
  current = lang;
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    // keep for this visit only
  }
  document.documentElement.lang = lang;
  listeners.forEach((l) => l());
}

function fill(text: string, vars?: Record<string, string | number>) {
  return vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text;
}

/** Translate outside React (e.g. in plain functions). Prefer useT() inside components so they re-render on switch. */
export function translate(en: string, vars?: Record<string, string | number>): string {
  return fill(current === 'vi' ? (VI[en] ?? en) : en, vars);
}

export function useLang(): Lang {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => current,
    () => 'en',
  );
}

export function useT() {
  const lang = useLang();
  const t = (en: string, vars?: Record<string, string | number>) => fill(lang === 'vi' ? (VI[en] ?? en) : en, vars);
  return { t, lang, setLang };
}

/** Header switch: shows the language you can switch TO. */
export function LangToggle({ className = '' }: { className?: string }) {
  const lang = useLang();
  const other: Lang = lang === 'vi' ? 'en' : 'vi';
  return (
    <button
      type="button"
      onClick={() => setLang(other)}
      className={`flex h-9 items-center gap-1 rounded-full border border-ink/15 px-2.5 text-xs font-bold tracking-wide hover:border-ink/40 ${className}`}
      aria-label={lang === 'vi' ? 'Switch to English' : 'Chuyển sang Tiếng Việt'}
      title={lang === 'vi' ? 'Switch to English' : 'Chuyển sang Tiếng Việt'}
    >
      <span className={lang === 'en' ? 'text-ink' : 'text-ink-faint'}>EN</span>
      <span className="text-ink-faint">/</span>
      <span className={lang === 'vi' ? 'text-accent' : 'text-ink-faint'}>VI</span>
    </button>
  );
}
