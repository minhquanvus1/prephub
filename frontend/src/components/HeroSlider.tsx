import { useEffect, useState } from 'react';

/**
 * Full-width hero slides that turn in 3D (like a rotating prism) with arrows, dots and autoplay.
 * All slides share one grid cell, so the hero is as tall as the tallest slide and nothing jumps.
 */
export default function HeroSlider({ slides, intervalMs = 7000 }: { slides: React.ReactNode[]; intervalMs?: number }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = slides.length;
  const go = (i: number) => setIndex((i + n) % n);

  useEffect(() => {
    if (paused || n < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setTimeout(() => !document.hidden && go(index + 1), intervalMs);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, paused, n, intervalMs]);

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={() => setPaused(false)}
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') go(index + 1);
        if (e.key === 'ArrowLeft') go(index - 1);
      }}
      role="region"
      aria-roledescription="carousel"
      aria-label="Highlights"
    >
      <div className="grid [perspective:1600px]">
        {slides.map((slide, i) => {
          const offset = ((i - index + n) % n === n - 1 ? -1 : (i - index + n) % n === 0 ? 0 : 1); // -1 prev, 0 current, 1 next/others
          return (
            <div
              key={i}
              className="[grid-area:1/1] [backface-visibility:hidden] transition-[transform,opacity] duration-700 [transition-timing-function:cubic-bezier(.2,.8,.2,1)]"
              style={{
                transform: offset === 0 ? 'none' : `rotateY(${offset * 70}deg) translateZ(-200px) translateX(${offset * 20}%)`,
                opacity: offset === 0 ? 1 : 0,
                pointerEvents: offset === 0 ? 'auto' : 'none',
                transformOrigin: offset < 0 ? 'right center' : 'left center',
              }}
              aria-hidden={offset !== 0}
              aria-roledescription="slide"
            >
              {slide}
            </div>
          );
        })}
      </div>
      {n > 1 && (
        <div className="mt-8 flex items-center justify-center gap-3">
          <button className="flex h-10 w-10 items-center justify-center rounded-full bg-card text-xl shadow-md transition hover:scale-110 hover:text-accent" onClick={() => go(index - 1)} aria-label="Previous slide">
            ‹
          </button>
          {slides.map((_, i) => (
            <button
              key={i}
              onClick={() => go(i)}
              aria-label={`Slide ${i + 1}`}
              aria-current={i === index}
              className="relative h-2 overflow-hidden rounded-full bg-ink/15 transition-all"
              style={{ width: i === index ? 40 : 10 }}
            >
              {i === index && (
                <span
                  key={`${index}-${paused}`}
                  className="absolute inset-y-0 left-0 bg-accent"
                  style={{ animation: paused ? 'none' : `hero-progress ${intervalMs}ms linear forwards`, width: paused ? '100%' : undefined }}
                />
              )}
            </button>
          ))}
          <button className="flex h-10 w-10 items-center justify-center rounded-full bg-card text-xl shadow-md transition hover:scale-110 hover:text-accent" onClick={() => go(index + 1)} aria-label="Next slide">
            ›
          </button>
        </div>
      )}
    </div>
  );
}
