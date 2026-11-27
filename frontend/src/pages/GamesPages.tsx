import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { gameApi } from '../api/endpoints';
import type { Leaderboard } from '../api/schemas';
import { ErrorBox } from '../components/Feedback';
import Tilt3D from '../components/Tilt3D';
import { PACKS, type QuizPack, type QuizQuestion } from '../content/quizPacks';
import { useAuth } from '../lib/auth';
import { usePageMeta } from '../lib/usePageMeta';

const LEVELS = ['B1', 'B2', 'C1', 'C2'] as const;
const LEVEL_NOTE: Record<string, string> = { B1: 'Intermediate', B2: 'Upper-intermediate · IELTS 5.5–6.5', C1: 'Advanced · IELTS 7–8', C2: 'Proficiency · IELTS 8.5+' };
const TILES = [
  { shape: '▲', cls: 'bg-red-500 hover:bg-red-600' },
  { shape: '◆', cls: 'bg-blue-500 hover:bg-blue-600' },
  { shape: '●', cls: 'bg-amber-500 hover:bg-amber-600' },
  { shape: '■', cls: 'bg-green-600 hover:bg-green-700' },
];
const SECONDS = 20;
const BEST = 'goielts-game-best';

// ------------------------------------------------------------------ sound effects (no files: Web Audio beeps)

let ctx: AudioContext | null = null;
function beep(freqs: number[], dur = 0.12) {
  try {
    ctx ??= new AudioContext();
    freqs.forEach((f, i) => {
      const o = ctx!.createOscillator();
      const g = ctx!.createGain();
      o.frequency.value = f;
      o.type = 'triangle';
      g.gain.setValueAtTime(0.08, ctx!.currentTime + i * dur);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx!.currentTime + (i + 1) * dur);
      o.connect(g).connect(ctx!.destination);
      o.start(ctx!.currentTime + i * dur);
      o.stop(ctx!.currentTime + (i + 1) * dur);
    });
  } catch {
    // audio not available
  }
}
const sfx = { right: () => beep([660, 880]), wrong: () => beep([300, 200], 0.18), tick: () => beep([1000], 0.04), end: () => beep([523, 659, 784, 1046], 0.14) };

function bestScores(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(BEST) ?? '{}');
  } catch {
    return {};
  }
}

// ------------------------------------------------------------------ list

export function GamesPage() {
  usePageMeta('Vocabulary & grammar games', 'Kahoot-style English quizzes from B1 to C2: answer fast, build streaks and climb the leaderboard.');
  const best = useMemo(bestScores, []);
  return (
    <div className="space-y-10">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-fuchsia-600 to-orange-500 p-8 text-white sm:p-12">
        <span className="absolute -right-10 -top-10 h-56 w-56 rounded-full bg-white/15 blur-2xl" />
        <div className="text-xs font-semibold uppercase tracking-widest text-white/80">Learn by playing</div>
        <h1 className="mt-2 text-4xl font-bold sm:text-5xl">Word & grammar games</h1>
        <p className="mt-3 max-w-xl text-white/85">Answer fast for more points, keep your streak alive and climb the leaderboard. Every mistake comes with a one-line explanation.</p>
        <div className="mt-6 flex gap-3 text-3xl" aria-hidden>
          {TILES.map((t) => (
            <span key={t.shape} className={`flex h-12 w-12 items-center justify-center rounded-xl ${t.cls} shadow-lg`}>
              {t.shape}
            </span>
          ))}
        </div>
      </section>

      {LEVELS.map((level) => (
        <section key={level}>
          <div className="mb-4 flex items-baseline gap-3">
            <h2 className="text-2xl font-bold">{level}</h2>
            <span className="text-sm text-ink-soft">{LEVEL_NOTE[level]}</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PACKS.filter((p) => p.level === level).map((p) => (
              <Tilt3D key={p.slug} className="h-full rounded-2xl" max={10}>
                <Link to={`/games/${p.slug}`} className="card group flex h-full flex-col p-5 transition hover:shadow-xl">
                  <div className="text-4xl transition group-hover:scale-110">{p.emoji}</div>
                  <div className="mt-3 text-xs font-semibold uppercase tracking-wider text-accent">
                    {p.level} · {p.topic}
                  </div>
                  <h3 className="mt-1 text-lg font-semibold">{p.title}</h3>
                  <div className="mt-auto flex items-center justify-between pt-4 text-sm text-ink-soft">
                    <span>{p.questions.length} questions</span>
                    <span>{best[p.slug] ? `🏆 Best ${best[p.slug].toLocaleString()}` : 'Play →'}</span>
                  </div>
                </Link>
              </Tilt3D>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

// ------------------------------------------------------------------ game

type Answered = { q: QuizQuestion; picked: number | null; correct: boolean; points: number; order: number[] };

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function GamePage() {
  const { slug = '' } = useParams();
  const pack = PACKS.find((p) => p.slug === slug);
  usePageMeta(pack ? `${pack.level} ${pack.topic}: ${pack.title}` : 'Game');
  if (!pack) return <ErrorBox error={new Error('Game not found')} />;
  return <Game key={slug} pack={pack} />;
}

function Game({ pack }: { pack: QuizPack }) {
  const [phase, setPhase] = useState<'lobby' | 'countdown' | 'question' | 'reveal' | 'done'>('lobby');
  const [round, setRound] = useState(0);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [order, setOrder] = useState<number[]>([0, 1, 2, 3]);
  const [left, setLeft] = useState(SECONDS);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [answers, setAnswers] = useState<Answered[]>([]);
  const [count, setCount] = useState(3);
  const startedAt = useRef(0);
  const answered = useRef(false); // one answer per question, even if a click and the timer land together

  const start = () => {
    setQuestions(shuffle(pack.questions));
    setRound(0);
    setScore(0);
    setStreak(0);
    setAnswers([]);
    setCount(3);
    setPhase('countdown');
  };

  // 3-2-1 before the first question
  useEffect(() => {
    if (phase !== 'countdown') return;
    if (count === 0) {
      ask(0);
      return;
    }
    sfx.tick();
    const t = setTimeout(() => setCount((c) => c - 1), 700);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, count]);

  const ask = (i: number) => {
    setRound(i);
    setOrder(shuffle([0, 1, 2, 3].slice(0, questions[i]?.options.length ?? 4)));
    setLeft(SECONDS);
    startedAt.current = performance.now();
    answered.current = false;
    setPhase('question');
  };

  // fix: questions state may not be set yet when ask(0) runs from the countdown
  useEffect(() => {
    if (phase === 'question' && questions[round]) setOrder((o) => (o.length === questions[round].options.length ? o : shuffle(questions[round].options.map((_, k) => k))));
  }, [phase, round, questions]);

  useEffect(() => {
    if (phase !== 'question') return;
    const t = setInterval(() => {
      const remaining = SECONDS - (performance.now() - startedAt.current) / 1000;
      setLeft(Math.max(0, remaining));
      if (remaining <= 0) answer(null);
    }, 100);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, round]);

  const answer = (picked: number | null) => {
    if (phase !== 'question' || answered.current) return;
    answered.current = true;
    const q = questions[round];
    const correct = picked === q.answer;
    const elapsed = (performance.now() - startedAt.current) / 1000;
    // Kahoot-style: up to 1,000 for speed, plus a streak bonus (100 per streak step, max 500).
    const base = correct ? Math.round(1000 * (1 - Math.min(elapsed, SECONDS) / SECONDS / 2)) : 0;
    const nextStreak = correct ? streak + 1 : 0;
    const bonus = correct ? Math.min(500, (nextStreak - 1) * 100) : 0;
    const points = base + bonus;
    (correct ? sfx.right : sfx.wrong)();
    setStreak(nextStreak);
    setScore((s) => s + points);
    setAnswers((a) => [...a, { q, picked, correct, points, order }]);
    setPhase('reveal');
  };

  const next = () => {
    if (round + 1 >= questions.length) {
      sfx.end();
      setPhase('done');
    } else ask(round + 1);
  };

  if (phase === 'lobby') {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <Link to="/games" className="text-sm text-ink-soft hover:text-ink">
          ← All games
        </Link>
        <div className="card overflow-hidden text-center">
          <div className="bg-gradient-to-br from-violet-600 to-fuchsia-600 p-10 text-white">
            <div className="text-7xl">{pack.emoji}</div>
            <div className="mt-3 text-xs font-semibold uppercase tracking-widest text-white/80">
              {pack.level} · {pack.topic}
            </div>
            <h1 className="mt-1 text-3xl font-bold">{pack.title}</h1>
            <p className="mt-2 text-white/85">
              {pack.questions.length} questions · {SECONDS} seconds each · faster answers score more
            </p>
          </div>
          <div className="p-6">
            <button className="btn-primary px-10 py-4 text-lg" onClick={start} autoFocus>
              ▶ Play
            </button>
          </div>
        </div>
        <LeaderboardCard slug={pack.slug} />
      </div>
    );
  }

  if (phase === 'countdown') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <span key={count} className="animate-ping font-display text-9xl font-bold text-accent">
          {count || 'Go!'}
        </span>
      </div>
    );
  }

  if (phase === 'done') return <Results pack={pack} score={score} answers={answers} onReplay={start} />;

  const q = questions[round];
  const last = answers[answers.length - 1];
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold">
          {round + 1} / {questions.length}
        </span>
        <span className={`rounded-full px-3 py-1 font-semibold ${streak >= 2 ? 'bg-orange-500 text-white' : 'bg-ink/5'}`}>{streak >= 2 ? `🔥 ${streak} streak` : 'Streak 0'}</span>
        <span className="font-display text-xl font-bold tabular-nums">{score.toLocaleString()}</span>
      </div>

      <div className="h-2 overflow-hidden rounded-full bg-ink/10">
        <div className={`h-full rounded-full transition-[width] duration-100 ${left < 5 ? 'bg-accent' : 'bg-ok'}`} style={{ width: `${(left / SECONDS) * 100}%` }} />
      </div>

      <div className="card p-6 text-center sm:p-10">
        <p className="font-display text-2xl font-semibold leading-snug sm:text-3xl">{q.q}</p>
        {phase === 'question' && <div className="mt-3 font-mono text-lg text-ink-soft">{Math.ceil(left)}s</div>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {order.map((optIndex, slot) => {
          const tile = TILES[slot];
          const isAnswer = optIndex === q.answer;
          const picked = phase === 'reveal' && last?.picked === optIndex;
          const dim = phase === 'reveal' && !isAnswer && !picked;
          return (
            <button
              key={optIndex}
              disabled={phase !== 'question'}
              onClick={() => answer(optIndex)}
              className={`flex min-h-[72px] items-center gap-4 rounded-2xl px-5 py-4 text-left text-lg font-semibold text-white shadow-[0_5px_0_rgba(0,0,0,0.25)] transition active:translate-y-1 active:shadow-none ${tile.cls} ${
                dim ? 'opacity-30' : ''
              } ${phase === 'reveal' && isAnswer ? 'ring-4 ring-white ring-offset-2 ring-offset-paper' : ''}`}
            >
              <span className="text-2xl">{tile.shape}</span>
              <span className="flex-1">{q.options[optIndex]}</span>
              {phase === 'reveal' && isAnswer && <span className="text-2xl">✓</span>}
              {picked && !isAnswer && <span className="text-2xl">✗</span>}
            </button>
          );
        })}
      </div>

      {phase === 'reveal' && last && (
        <div className={`card animate-rise flex flex-wrap items-center gap-4 p-5 ${last.correct ? 'border-ok/40' : 'border-accent/40'}`}>
          <div className="text-4xl">{last.correct ? '🎉' : last.picked === null ? '⏰' : '😅'}</div>
          <div className="flex-1">
            <div className="font-semibold">{last.correct ? `Correct! +${last.points}` : last.picked === null ? "Time's up!" : 'Not quite'}</div>
            <div className="text-sm text-ink-soft">{q.why}</div>
          </div>
          <button className="btn-primary" onClick={next} autoFocus>
            {round + 1 >= questions.length ? 'See results' : 'Next →'}
          </button>
        </div>
      )}
    </div>
  );
}

function Results({ pack, score, answers, onReplay }: { pack: QuizPack; score: number; answers: Answered[]; onReplay: () => void }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const correct = answers.filter((a) => a.correct).length;
  const [board, setBoard] = useState<Leaderboard | null>(null);
  const submit = useMutation({ mutationFn: () => gameApi.submit(pack.slug, score, correct, answers.length), onSuccess: setBoard });
  const prevBest = useMemo(() => bestScores()[pack.slug] ?? 0, [pack.slug]);

  useEffect(() => {
    try {
      const all = bestScores();
      if (score > (all[pack.slug] ?? 0)) localStorage.setItem(BEST, JSON.stringify({ ...all, [pack.slug]: score }));
    } catch {
      // ignore
    }
    if (user) submit.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pct = Math.round((correct / answers.length) * 100);
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="card overflow-hidden text-center">
        <div className="bg-gradient-to-br from-violet-600 to-fuchsia-600 p-8 text-white">
          <div className="text-6xl">{pct >= 80 ? '🏆' : pct >= 50 ? '🥈' : '💪'}</div>
          <div className="mt-2 font-display text-5xl font-bold">{score.toLocaleString()}</div>
          <div className="mt-1 text-white/85">
            {correct}/{answers.length} correct{score > prevBest && prevBest > 0 ? ' · 🎉 new personal best!' : ''}
          </div>
          {board?.mine && <div className="mt-2 text-lg font-semibold">You're #{board.mine.rank} of {board.players}</div>}
        </div>
        <div className="flex flex-wrap justify-center gap-3 p-5">
          <button className="btn-primary" onClick={onReplay}>
            ↻ Play again
          </button>
          <Link to="/games" className="btn-ghost">
            More games
          </Link>
        </div>
        {!user && (
          <p className="border-t border-ink/10 p-4 text-sm text-ink-soft">
            <Link to={`/login?next=${encodeURIComponent(pathname)}`} className="font-semibold text-accent">
              Log in
            </Link>{' '}
            to put your score on the leaderboard.
          </p>
        )}
      </div>

      {answers.some((a) => !a.correct) && (
        <div className="card p-5">
          <h2 className="mb-3 text-lg font-semibold">Review your mistakes</h2>
          <ul className="space-y-3 text-sm">
            {answers
              .filter((a) => !a.correct)
              .map((a) => (
                <li key={a.q.q} className="rounded-xl bg-paper-deep p-3">
                  <div className="font-medium">{a.q.q}</div>
                  <div className="mt-1">
                    {a.picked !== null && <span className="mr-3 text-accent line-through">{a.q.options[a.picked]}</span>}
                    <span className="font-semibold text-ok">{a.q.options[a.q.answer]}</span>
                  </div>
                  <div className="mt-1 text-ink-soft">{a.q.why}</div>
                </li>
              ))}
          </ul>
        </div>
      )}

      <LeaderboardCard slug={pack.slug} initial={board} />
    </div>
  );
}

function LeaderboardCard({ slug, initial }: { slug: string; initial?: Leaderboard | null }) {
  const [period, setPeriod] = useState<'all' | 'week'>('all');
  const { data } = useQuery({ queryKey: ['leaderboard', slug, period, initial?.players], queryFn: () => gameApi.leaderboard(slug, period) });
  const board = data ?? initial;
  const medal = (r: number) => (r === 1 ? '🥇' : r === 2 ? '🥈' : r === 3 ? '🥉' : `#${r}`);
  return (
    <div className="card p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-semibold">🏆 Leaderboard</h2>
        <div className="flex rounded-lg border border-ink/15 p-0.5 text-xs">
          {(['all', 'week'] as const).map((p) => (
            <button key={p} onClick={() => setPeriod(p)} className={`rounded-md px-2 py-1 font-semibold ${period === p ? 'bg-ink text-paper' : 'text-ink-soft'}`}>
              {p === 'all' ? 'All time' : 'This week'}
            </button>
          ))}
        </div>
      </div>
      {!board || board.top.length === 0 ? (
        <p className="py-4 text-center text-sm text-ink-soft">No scores yet — be the first!</p>
      ) : (
        <ol className="divide-y divide-ink/10">
          {board.top.map((r) => (
            <li key={r.rank + r.name} className={`flex items-center gap-3 py-2.5 text-sm ${r.me ? 'font-semibold text-accent' : ''}`}>
              <span className="w-8 text-center text-lg">{medal(r.rank)}</span>
              <span className="flex-1">
                {r.name}
                {r.me && ' (you)'}
              </span>
              <span className="text-ink-soft">
                {r.correct}/{r.total}
              </span>
              <span className="w-20 text-right font-display font-bold tabular-nums">{r.score.toLocaleString()}</span>
            </li>
          ))}
          {board.mine && !board.top.some((r) => r.me) && (
            <li className="flex items-center gap-3 py-2.5 text-sm font-semibold text-accent">
              <span className="w-8 text-center">#{board.mine.rank}</span>
              <span className="flex-1">You</span>
              <span className="w-20 text-right font-display font-bold">{board.mine.score.toLocaleString()}</span>
            </li>
          )}
        </ol>
      )}
    </div>
  );
}
