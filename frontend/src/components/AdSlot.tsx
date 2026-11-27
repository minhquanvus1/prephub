import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

/**
 * Advertising space.
 * - With VITE_ADSENSE_CLIENT (ca-pub-…) and a slot id set, it shows a Google AdSense ad, labelled "Advertisement".
 * - Without them it shows a GoIELTS promotion ("house ad"), so the layout looks the same in development.
 */
const CLIENT = import.meta.env.VITE_ADSENSE_CLIENT as string | undefined;
let scriptAdded = false;

const HOUSE_ADS = {
  leaderboard: { icon: '✍️', title: 'Get a band score for your essay', text: 'IELTS Writing Task 1 & 2 with feedback on all four criteria.', cta: 'Try Writing', to: '/tests?skill=WRITING' },
  rectangle: { icon: '🎤', title: 'Speak for 2 minutes, get feedback', text: 'Part 2 cue cards with a real timer and your own recording.', cta: 'Try Speaking', to: '/tests?skill=SPEAKING' },
  infeed: { icon: '🎧', title: 'New: IELTS Listening mini test', text: 'Booking form + multiple choice, 10 minutes.', cta: 'Start listening', to: '/tests?skill=LISTENING' },
} as const;

export default function AdSlot({ format, slot, className = '' }: { format: keyof typeof HOUSE_ADS; slot?: string; className?: string }) {
  const ins = useRef<HTMLModElement>(null);
  const useAdsense = !!CLIENT && !!slot;

  useEffect(() => {
    if (!useAdsense) return;
    if (!scriptAdded && !document.querySelector('script[src*="adsbygoogle.js"]')) {
      const s = document.createElement('script');
      s.async = true;
      s.crossOrigin = 'anonymous';
      s.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${CLIENT}`;
      document.head.appendChild(s);
      scriptAdded = true;
    }
    try {
      ((window as unknown as { adsbygoogle: unknown[] }).adsbygoogle ||= []).push({});
    } catch {
      // ad blocked or not ready
    }
  }, [useAdsense]);

  if (useAdsense) {
    return (
      <div className={className}>
        <div className="mb-1 text-center text-[10px] uppercase tracking-widest text-ink-faint">Advertisement</div>
        <ins ref={ins} className="adsbygoogle block" data-ad-client={CLIENT} data-ad-slot={slot} data-ad-format="auto" data-full-width-responsive="true" />
      </div>
    );
  }

  const ad = HOUSE_ADS[format];
  const wide = format !== 'rectangle';
  return (
    <aside className={className} aria-label="Promotion">
      <Link
        to={ad.to}
        className={`group relative flex overflow-hidden rounded-2xl border border-ink/10 bg-gradient-to-r from-slate-900 to-slate-800 text-white shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl ${
          wide ? 'flex-col items-start gap-3 p-5 sm:flex-row sm:items-center' : 'flex-col gap-3 p-5'
        }`}
      >
        <span className="absolute -right-8 -top-8 h-32 w-32 rounded-full bg-accent/40 blur-2xl transition group-hover:scale-125" />
        <span className="text-3xl">{ad.icon}</span>
        <span className="relative flex-1">
          <span className="block font-display text-lg font-semibold">{ad.title}</span>
          <span className="block text-sm text-white/75">{ad.text}</span>
        </span>
        <span className="relative rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white">{ad.cta} →</span>
        <span className="absolute right-3 top-2 text-[9px] uppercase tracking-widest text-white/50">GoIELTS</span>
      </Link>
    </aside>
  );
}
