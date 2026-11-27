import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { askAssistant } from '../lib/lookup';

const KEY = 'goielts-promo-seen';
const QUIET_DAYS = 7;

function seenRecently() {
  try {
    return Date.now() - Number(localStorage.getItem(KEY) ?? 0) < QUIET_DAYS * 24 * 3600 * 1000;
  } catch {
    return true; // can't remember it, so never show it rather than repeat it
  }
}

function markSeen() {
  try {
    localStorage.setItem(KEY, String(Date.now()));
  } catch {
    // ignore
  }
}

/**
 * A small, non-blocking card in the corner (not a modal) for guests on the home page or library.
 * It appears once, after they've scrolled more than halfway, and then stays away for 7 days —
 * whether they close it, click it, or just ignore it.
 */
export default function PromoPopup() {
  const { user, ready } = useAuth();
  const { pathname } = useLocation();
  const [open, setOpen] = useState(false);
  const shown = useRef(false);
  const eligible = ready && !user && (pathname === '/' || pathname === '/tests');

  useEffect(() => {
    if (!eligible || shown.current || seenRecently()) return;
    const onScroll = () => {
      const half = (document.documentElement.scrollHeight - innerHeight) * 0.5;
      if (window.scrollY < half || shown.current || seenRecently()) return;
      shown.current = true;
      markSeen(); // counted as seen the moment it appears
      setOpen(true);
      window.removeEventListener('scroll', onScroll);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [eligible]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open || !eligible) return null;
  return (
    <aside
      className="promo-in fixed bottom-4 left-3 z-40 w-[calc(100%-6rem)] max-w-sm overflow-hidden rounded-2xl border border-ink/10 bg-card shadow-2xl sm:bottom-6 sm:left-5"
      role="complementary"
      aria-label="Free study plan"
    >
      <button onClick={() => setOpen(false)} className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full text-ink-soft hover:bg-ink/5" aria-label="Close">
        ✕
      </button>
      <div className="flex gap-3 p-4 pr-10">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-2xl">🎯</span>
        <div>
          <div className="font-semibold">Want a personal study plan?</div>
          <p className="mt-0.5 text-sm text-ink-soft">Tell the assistant your target band — get a week-by-week plan, free.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              className="btn-primary min-h-[36px] px-3 py-1.5 text-xs"
              onClick={() => {
                setOpen(false);
                askAssistant('Make me a personal IELTS study plan. Ask me my target band, current level and hours per week first.');
              }}
            >
              Get my plan
            </button>
            <Link to="/register" className="btn-ghost min-h-[36px] px-3 py-1.5 text-xs" onClick={() => setOpen(false)}>
              Sign up free
            </Link>
          </div>
        </div>
      </div>
    </aside>
  );
}
