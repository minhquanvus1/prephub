import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { videoApi } from '../api/endpoints';
import type { FeedVideo } from '../api/schemas';
import { SHORTS, type Short } from '../content/shorts';
import { speak, stopSpeaking } from '../lib/examiner';
import { usePageMeta } from '../lib/usePageMeta';

const LIKES = 'goielts-shorts-liked';
const SAVES = 'goielts-shorts-saved';
const KIND_LABEL: Record<Short['kind'], string> = {
  word: 'Word of the day',
  mistake: 'Common mistake',
  grammar: 'Grammar in 30s',
  tip: 'IELTS tip',
  phrase: 'Useful phrase',
};

function useStoredSet(key: string) {
  const [set, setSet] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(key) ?? '[]') as string[]);
    } catch {
      return new Set();
    }
  });
  const toggle = (id: string) =>
    setSet((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(key, JSON.stringify([...next]));
      } catch {
        // ignore
      }
      return next;
    });
  return { set, toggle };
}

type FeedItem = { key: string; kind: 'lesson'; short: Short } | { key: string; kind: 'video'; video: FeedVideo };

const SAVED_VIDEOS = 'goielts-shorts-saved-videos';
const LESSON_EVERY = 3; // one GoIELTS lesson after every 3 videos
const WINDOW = 3; // cards further than this from the screen render as empty placeholders (keeps the page light)

function loadSavedVideos(): Record<string, FeedVideo> {
  try {
    return JSON.parse(localStorage.getItem(SAVED_VIDEOS) ?? '{}') as Record<string, FeedVideo>;
  } catch {
    return {};
  }
}

/**
 * TikTok-style endless feed: videos from English-teaching YouTube channels (played in YouTube's own player)
 * mixed with GoIELTS 30-second lessons. More videos load as you approach the end; when every video has been
 * shown, the feed starts again in a new random order, so it never runs out.
 */
export default function ShortsPage() {
  usePageMeta('Shorts — learn English in 30 seconds', 'Scroll endless short English and IELTS videos and 30-second lessons: words, common mistakes, grammar and tips.');
  const [active, setActive] = useState(0);
  const [sound, setSound] = useState(false);
  const [filter, setFilter] = useState<'all' | 'saved'>('all');
  const likes = useStoredSet(LIKES);
  const saves = useStoredSet(SAVES);
  const [savedVideos, setSavedVideos] = useState<Record<string, FeedVideo>>(loadSavedVideos);
  const feed = useRef<HTMLDivElement>(null);

  // ---- endless loading
  const [videos, setVideos] = useState<FeedVideo[]>([]);
  const [lessonRounds, setLessonRounds] = useState(1);
  const cursor = useRef({ seed: Math.floor(Math.random() * 1e9), page: 0, loading: false, exhausted: false });

  const loadMore = useCallback(async () => {
    const c = cursor.current;
    if (c.loading) return;
    if (c.exhausted) {
      setLessonRounds((r) => r + 1); // no videos available: keep cycling the lessons
      return;
    }
    c.loading = true;
    try {
      let res = await videoApi.page(c.seed, c.page);
      if (res.items.length === 0 && res.total > 0) {
        // Seen them all: reshuffle and go round again.
        c.seed = Math.floor(Math.random() * 1e9);
        c.page = 0;
        res = await videoApi.page(c.seed, 0);
      }
      if (res.items.length === 0) c.exhausted = true;
      else {
        c.page += 1;
        setVideos((v) => [...v, ...res.items]);
      }
      setLessonRounds((r) => r + 1);
    } catch {
      c.exhausted = true;
      setLessonRounds((r) => r + 1);
    } finally {
      c.loading = false;
    }
  }, []);

  useEffect(() => {
    loadMore();
  }, [loadMore]);

  const items = useMemo<FeedItem[]>(() => {
    if (filter === 'saved') {
      return [
        ...SHORTS.filter((s) => saves.set.has(s.id)).map((s) => ({ key: s.id, kind: 'lesson' as const, short: s })),
        ...Object.values(savedVideos).map((v) => ({ key: `yt:${v.id}`, kind: 'video' as const, video: v })),
      ];
    }
    const out: FeedItem[] = [];
    let lesson = 0;
    const nextLesson = () => {
      const s = SHORTS[lesson % SHORTS.length];
      out.push({ key: `${s.id}#${lesson}`, kind: 'lesson', short: s });
      lesson++;
    };
    nextLesson();
    videos.forEach((v, i) => {
      out.push({ key: `yt:${v.id}#${i}`, kind: 'video', video: v });
      if ((i + 1) % LESSON_EVERY === 0) nextLesson();
    });
    // Without videos (offline / not set up), the lessons themselves repeat endlessly.
    if (videos.length === 0) while (lesson < SHORTS.length * lessonRounds) nextLesson();
    return out;
  }, [videos, lessonRounds, filter, saves.set, savedVideos]);

  // Load the next page when the viewer is 4 cards from the end.
  useEffect(() => {
    if (filter === 'all' && active >= items.length - 4) loadMore();
  }, [active, items.length, filter, loadMore]);

  useEffect(() => {
    const el = feed.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(Number((e.target as HTMLElement).dataset.index))),
      { root: el, threshold: 0.6 },
    );
    el.querySelectorAll('[data-index]').forEach((n) => io.observe(n));
    return () => io.disconnect();
  }, [items.length, filter, active]);

  useEffect(() => () => stopSpeaking(), []);

  const go = (delta: number) => {
    const el = feed.current;
    if (!el) return;
    el.scrollTo({ top: (active + delta) * el.clientHeight, behavior: 'smooth' });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'j') go(1);
      if (e.key === 'ArrowUp' || e.key === 'k') go(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const toggleVideoSave = (v: FeedVideo) =>
    setSavedVideos((prev) => {
      const next = { ...prev };
      if (next[v.id]) delete next[v.id];
      else next[v.id] = v;
      try {
        localStorage.setItem(SAVED_VIDEOS, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  const savedCount = saves.set.size + Object.keys(savedVideos).length;

  return (
    <div className="-mx-4 -my-6 flex justify-center bg-slate-950 sm:-my-8 sm:rounded-3xl sm:py-4">
      <div className="relative w-full max-w-[440px]">
        <div className="absolute inset-x-0 top-3 z-20 flex items-center justify-center gap-2">
          {(['all', 'saved'] as const).map((f) => (
            <button
              key={f}
              onClick={() => {
                setFilter(f);
                setActive(0);
                feed.current?.scrollTo({ top: 0 });
              }}
              className={`rounded-full px-3 py-1 text-sm font-semibold ${filter === f ? 'bg-white text-slate-900' : 'bg-white/15 text-white'}`}
            >
              {f === 'all' ? 'For you' : `Saved (${savedCount})`}
            </button>
          ))}
          <button
            onClick={() => {
              const on = !sound;
              setSound(on);
              if (!on) stopSpeaking();
            }}
            className="absolute right-3 rounded-full bg-white/15 px-3 py-1 text-sm text-white"
            aria-label={sound ? 'Mute' : 'Turn sound on'}
          >
            {sound ? '🔊' : '🔇'}
          </button>
        </div>

        <div ref={feed} className="h-[calc(100dvh-8rem)] snap-y snap-mandatory overflow-y-auto [scrollbar-width:none] sm:rounded-3xl [&::-webkit-scrollbar]:hidden">
          {items.length === 0 && (
            <div className="flex h-full items-center justify-center p-8 text-center text-white/80">Tap 🔖 on a short to save it here.</div>
          )}
          {items.map((item, i) =>
            Math.abs(i - active) > WINDOW ? (
              <section key={item.key} data-index={i} className="h-[calc(100dvh-8rem)] snap-start" />
            ) : item.kind === 'lesson' ? (
              <ShortCard
                key={item.key}
                short={item.short}
                index={i}
                active={i === active}
                sound={sound}
                liked={likes.set.has(item.short.id)}
                saved={saves.set.has(item.short.id)}
                onLike={() => likes.toggle(item.short.id)}
                onSave={() => saves.toggle(item.short.id)}
              />
            ) : (
              <VideoCard
                key={item.key}
                video={item.video}
                index={i}
                active={i === active}
                sound={sound}
                liked={likes.set.has(`yt:${item.video.id}`)}
                saved={!!savedVideos[item.video.id]}
                onLike={() => likes.toggle(`yt:${item.video.id}`)}
                onSave={() => toggleVideoSave(item.video)}
              />
            ),
          )}
        </div>

        <div className="absolute right-[-56px] top-1/2 hidden -translate-y-1/2 flex-col gap-2 lg:flex">
          <button className="h-11 w-11 rounded-full bg-white/15 text-xl text-white hover:bg-white/25" onClick={() => go(-1)} aria-label="Previous">
            ↑
          </button>
          <button className="h-11 w-11 rounded-full bg-white/15 text-xl text-white hover:bg-white/25" onClick={() => go(1)} aria-label="Next">
            ↓
          </button>
        </div>
      </div>
    </div>
  );
}

/** A YouTube video, played in YouTube's own player only while it is on screen (thumbnail otherwise). */
function VideoCard({
  video,
  index,
  active,
  sound,
  liked,
  saved,
  onLike,
  onSave,
}: {
  video: FeedVideo;
  index: number;
  active: boolean;
  sound: boolean;
  liked: boolean;
  saved: boolean;
  onLike: () => void;
  onSave: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const url = `https://www.youtube.com/watch?v=${video.id}`;
  const share = async () => {
    try {
      if (navigator.share) await navigator.share({ title: video.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }
    } catch {
      // cancelled
    }
  };
  return (
    <section data-index={index} className="relative flex h-[calc(100dvh-8rem)] snap-start flex-col justify-center bg-black text-white" onDoubleClick={onLike}>
      <div className="relative w-full">
        {active ? (
          <iframe
            className="aspect-video w-full"
            src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1&mute=${sound ? 0 : 1}&playsinline=1&rel=0&modestbranding=1`}
            title={video.title}
            allow="autoplay; encrypted-media; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <img src={`https://i.ytimg.com/vi/${video.id}/hqdefault.jpg`} alt="" loading="lazy" className="aspect-video w-full object-cover opacity-70" />
        )}
      </div>
      <div className="px-5 pr-20 pt-5">
        <h2 className="line-clamp-3 text-lg font-semibold leading-snug">
          {video.title}
        </h2>
        <a href={video.channelUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm text-white/70 hover:text-white">
          ▶ {video.channel} · YouTube
        </a>
        {!sound && active && <p className="mt-3 text-xs text-white/50">Tap 🔇 at the top to hear the sound.</p>}
      </div>
      <div className="absolute bottom-16 right-3 flex flex-col items-center gap-4 text-xs">
        <button onClick={onLike} className="flex flex-col items-center" aria-pressed={liked} aria-label="Like">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-2xl">{liked ? '❤️' : '🤍'}</span>
          Like
        </button>
        <button onClick={onSave} className="flex flex-col items-center" aria-pressed={saved} aria-label="Save">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-2xl">{saved ? '🔖' : '📑'}</span>
          {saved ? 'Saved' : 'Save'}
        </button>
        <button onClick={share} className="flex flex-col items-center" aria-label="Share">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-2xl">↗️</span>
          {copied ? 'Copied!' : 'Share'}
        </button>
      </div>
    </section>
  );
}

function ShortCard({
  short,
  index,
  active,
  sound,
  liked,
  saved,
  onLike,
  onSave,
}: {
  short: Short;
  index: number;
  active: boolean;
  sound: boolean;
  liked: boolean;
  saved: boolean;
  onLike: () => void;
  onSave: () => void;
}) {
  const [step, setStep] = useState(0);
  const [burst, setBurst] = useState(false);
  const [copied, setCopied] = useState(false);
  const total = short.lines.length + (short.example ? 1 : 0);

  // Reveal lines one by one while this card is on screen (and narrate them if sound is on).
  useEffect(() => {
    if (!active) {
      setStep(0);
      return;
    }
    let cancelled = false;
    (async () => {
      const parts = [short.title, ...short.lines, ...(short.example ? [short.example] : [])];
      for (let i = 0; i < parts.length && !cancelled; i++) {
        if (i > 0) setStep(i);
        if (sound) await speak(parts[i].replace(/[❌✅“”]/g, ''), undefined, 0.95);
        else await new Promise((r) => setTimeout(r, 1300));
      }
    })();
    return () => {
      cancelled = true;
      stopSpeaking();
    };
  }, [active, sound, short]);

  const like = () => {
    if (!liked) {
      setBurst(true);
      setTimeout(() => setBurst(false), 700);
    }
    onLike();
  };

  const share = async () => {
    const url = `${location.origin}/shorts#${short.id}`;
    const text = `${short.title} — ${short.lines.join(' · ')}`;
    try {
      if (navigator.share) await navigator.share({ title: short.title, text, url });
      else {
        await navigator.clipboard.writeText(`${text}\n${url}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }
    } catch {
      // cancelled
    }
  };

  return (
    <section
      data-index={index}
      id={short.id}
      className={`relative flex h-[calc(100dvh-8rem)] snap-start flex-col justify-center overflow-hidden bg-gradient-to-br ${short.bg} px-7 pb-24 pt-16 text-white`}
      onDoubleClick={like}
    >
      <span className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-white/10 blur-2xl" />
      <span className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-black/20 blur-2xl" />

      {short.videoUrl ? (
        <iframe className="aspect-[9/16] w-full rounded-2xl" src={short.videoUrl} title={short.title} allow="autoplay; encrypted-media" allowFullScreen />
      ) : (
        <div className="relative">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-white/80">
            {KIND_LABEL[short.kind]}
            {short.level && <span className="rounded-full bg-white/20 px-2 py-0.5">{short.level}</span>}
          </div>
          <div className={`mt-4 text-7xl transition duration-700 ${active ? 'scale-100 opacity-100' : 'scale-75 opacity-0'}`}>{short.emoji}</div>
          <h2 className="mt-4 font-display text-4xl font-bold leading-tight">{short.title}</h2>
          <ul className="mt-5 space-y-3 text-lg">
            {short.lines.map((l, i) => (
              <li key={l} className={`transition-all duration-500 ${active && step >= i ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'}`}>
                {l}
              </li>
            ))}
          </ul>
          {short.example && (
            <p className={`mt-5 rounded-2xl bg-white/15 p-4 italic transition-all duration-500 ${active && step >= short.lines.length ? 'opacity-100' : 'opacity-0'}`}>
              “{short.example}”
            </p>
          )}
          {short.practice && (
            <Link to={short.practice.to} className="mt-6 inline-flex rounded-full bg-white px-4 py-2 text-sm font-semibold text-slate-900 shadow-lg hover:scale-105">
              {short.practice.label} →
            </Link>
          )}
        </div>
      )}

      {/* progress through this short */}
      <div className="absolute inset-x-6 bottom-6 flex gap-1">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={`h-1 flex-1 rounded-full ${active && step >= i ? 'bg-white' : 'bg-white/30'}`} />
        ))}
      </div>

      {/* action rail */}
      <div className="absolute bottom-16 right-3 flex flex-col items-center gap-4 text-xs">
        <button onClick={like} className="flex flex-col items-center" aria-pressed={liked} aria-label="Like">
          <span className={`flex h-12 w-12 items-center justify-center rounded-full bg-black/25 text-2xl transition ${liked ? 'scale-110' : ''}`}>{liked ? '❤️' : '🤍'}</span>
          Like
        </button>
        <button onClick={onSave} className="flex flex-col items-center" aria-pressed={saved} aria-label="Save">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/25 text-2xl">{saved ? '🔖' : '📑'}</span>
          {saved ? 'Saved' : 'Save'}
        </button>
        <button onClick={share} className="flex flex-col items-center" aria-label="Share">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/25 text-2xl">↗️</span>
          {copied ? 'Copied!' : 'Share'}
        </button>
      </div>

      {burst && <span className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 animate-ping text-8xl">❤️</span>}
      {index === 0 && <span className="absolute bottom-14 left-1/2 -translate-x-1/2 animate-bounce text-sm text-white/70">Swipe up ↑</span>}
    </section>
  );
}
