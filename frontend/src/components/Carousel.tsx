import { Children, useCallback, useEffect, useRef, useState } from 'react';

/**
 * Swipeable carousel with arrows, dots and optional autoplay (pauses on hover/focus and when the tab is hidden).
 * "coverflow" tilts the side cards in 3D around the centred one as you scroll.
 * Built on native scroll-snap, so touch swipe and keyboard scrolling work without a library.
 */
export default function Carousel({
  children,
  itemClassName = 'w-[85%] sm:w-[48%] lg:w-[31.5%]',
  autoplayMs,
  coverflow = false,
  label,
}: {
  children: React.ReactNode;
  itemClassName?: string;
  autoplayMs?: number;
  coverflow?: boolean;
  label: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = Children.count(children);

  const items = () => Array.from(track.current?.children ?? []) as HTMLElement[];

  const update = useCallback(() => {
    const el = track.current;
    if (!el) return;
    const center = el.scrollLeft + el.clientWidth / 2;
    let best = 0;
    let bestDist = Infinity;
    items().forEach((item, i) => {
      const mid = item.offsetLeft + item.offsetWidth / 2;
      const dist = (mid - center) / item.offsetWidth; // -1 = one card to the left
      if (Math.abs(dist) < bestDist) {
        bestDist = Math.abs(dist);
        best = i;
      }
      if (coverflow) {
        const d = Math.max(-1.5, Math.min(1.5, dist));
        const inner = item.firstElementChild as HTMLElement | null;
        if (inner) {
          inner.style.transform = `perspective(1000px) rotateY(${-d * 28}deg) translateZ(${-Math.abs(d) * 90}px) scale(${1 - Math.abs(d) * 0.06})`;
          inner.style.opacity = String(1 - Math.min(0.45, Math.abs(d) * 0.3));
        }
      }
    });
    setActive(best);
  }, [coverflow]);

  useEffect(() => {
    update();
    const el = track.current;
    el?.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      el?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [update, count]);

  const go = (i: number) => {
    const el = track.current;
    const target = items()[(i + count) % count];
    if (!el || !target) return;
    el.scrollTo({ left: target.offsetLeft - (el.clientWidth - target.offsetWidth) / 2, behavior: 'smooth' });
  };

  useEffect(() => {
    if (!autoplayMs || paused || count < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => {
      if (!document.hidden) go(active + 1);
    }, autoplayMs);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoplayMs, paused, active, count]);

  return (
    <div
      className="group/carousel relative"
      role="region"
      aria-roledescription="carousel"
      aria-label={label}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
    >
      <div
        ref={track}
        className={`flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth pb-4 pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          coverflow ? 'px-[calc(50%-135px)] sm:px-[calc(50%-150px)]' : ''
        }`}
      >
        {Children.map(children, (child, i) => (
          <div className={`shrink-0 snap-center ${itemClassName}`} aria-roledescription="slide" aria-label={`${i + 1} of ${count}`}>
            <div className="h-full transition-[transform,opacity] duration-300 ease-out will-change-transform">{child}</div>
          </div>
        ))}
      </div>
      {count > 1 && (
        <>
          <ArrowButton side="left" onClick={() => go(active - 1)} />
          <ArrowButton side="right" onClick={() => go(active + 1)} />
          <div className="mt-2 flex justify-center gap-1.5">
            {Array.from({ length: count }, (_, i) => (
              <button
                key={i}
                onClick={() => go(i)}
                className={`h-2 rounded-full transition-all ${i === active ? 'w-6 bg-accent' : 'w-2 bg-ink/20 hover:bg-ink/40'}`}
                aria-label={`Go to slide ${i + 1}`}
                aria-current={i === active}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function ArrowButton({ side, onClick }: { side: 'left' | 'right'; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={side === 'left' ? 'Previous' : 'Next'}
      className={`absolute top-[42%] z-10 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-ink/10 bg-card text-xl shadow-lg transition hover:scale-110 hover:text-accent sm:flex ${
        side === 'left' ? '-left-3' : '-right-3'
      }`}
    >
      {side === 'left' ? '‹' : '›'}
    </button>
  );
}
