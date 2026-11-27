import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { PACKS } from '../content/quizPacks';
import { useAuth } from '../lib/auth';
import { live, useLive, useLiveStatus, type LiveMessage } from '../lib/live';
import { usePageMeta } from '../lib/usePageMeta';

const COLORS = ['bg-rose-500', 'bg-sky-500', 'bg-amber-500', 'bg-emerald-500', 'bg-violet-500', 'bg-pink-500'];
const SHAPES = ['▲', '◆', '●', '■', '★', '⬟'];

type Board = { rank: number; name: string; score: number; streak?: number }[];
type Question = { index: number; total: number; q: string; options: string[]; seconds: number; endsAt: number };

function store(key: string, value: string | null) {
  try {
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {
    // private mode
  }
}
function read(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function useCountdown(endsAt: number | null) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!endsAt) return;
    const t = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(t);
  }, [endsAt]);
  return endsAt ? Math.max(0, Math.ceil((endsAt - now) / 1000)) : 0;
}

function Connection() {
  const open = useLiveStatus();
  if (open) return null;
  return <div className="rounded-lg bg-warn/15 px-3 py-2 text-center text-sm">Reconnecting…</div>;
}

// ---------------------------------------------------------------- landing: join or host

export function LivePage() {
  usePageMeta('Live classroom games', 'Join a live vocabulary and grammar quiz with a game PIN, or host one for your class.');
  const { user } = useAuth();
  const navigate = useNavigate();
  const [pin, setPin] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pack, setPack] = useState(PACKS[0]?.slug ?? '');
  const [seconds, setSeconds] = useState(20);

  useLive(['joined', 'hosted', 'error'], (m) => {
    if (m.type === 'error') return setError(String(m.message));
    if (m.type === 'joined') {
      store(`live-player-${m.pin}`, String(m.playerToken));
      navigate(`/live/play/${m.pin}`);
    }
    if (m.type === 'hosted') navigate(`/live/host/${m.pin}`);
  });

  const join = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    live.send({ type: 'join', pin: pin.replace(/\D/g, ''), name: name.trim() });
  };

  const host = () => {
    const p = PACKS.find((x) => x.slug === pack);
    if (!p) return;
    setError(null);
    live.send({
      type: 'host',
      title: `${p.level} · ${p.title}`,
      seconds,
      questions: p.questions.map((q) => ({ q: q.q, options: q.options, answer: q.answer, explain: q.why })),
    });
  };

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <header className="text-center">
        <h1 className="text-3xl font-bold sm:text-4xl">📡 Live classroom games</h1>
        <p className="mx-auto mt-2 max-w-xl text-ink-soft">
          Like Kahoot, for English. The teacher shows a PIN on the big screen; students join on their phones and race the clock.
        </p>
      </header>
      <Connection />
      {error && <div className="rounded-xl bg-accent/10 px-4 py-3 text-center text-sm font-medium text-accent-dark">{error}</div>}
      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={join} className="card space-y-4 p-6">
          <h2 className="text-xl font-bold">Join a game</h2>
          <input
            className="input text-center font-mono text-3xl tracking-[0.3em]"
            inputMode="numeric"
            maxLength={7}
            placeholder="PIN"
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
            aria-label="Game PIN"
            required
          />
          <input className="input" placeholder="Your nickname" maxLength={20} value={name} onChange={(e) => setName(e.target.value)} aria-label="Nickname" required />
          <button className="btn-primary w-full py-3 text-lg" disabled={pin.length !== 6 || !name.trim()}>
            Join
          </button>
          <p className="text-xs text-ink-faint">No account needed. Use a kind nickname — the teacher can remove players.</p>
        </form>
        <div className="card space-y-4 p-6">
          <h2 className="text-xl font-bold">Host for your class</h2>
          {!user ? (
            <p className="text-sm text-ink-soft">
              <Link to="/login?next=/live" className="font-semibold text-accent">
                Log in
              </Link>{' '}
              to host a game.
            </p>
          ) : (
            <>
              <label className="label" htmlFor="pack">
                Quiz
              </label>
              <select id="pack" className="input" value={pack} onChange={(e) => setPack(e.target.value)}>
                {PACKS.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.emoji} {p.level} · {p.topic} — {p.title} ({p.questions.length} questions)
                  </option>
                ))}
              </select>
              <label className="label" htmlFor="secs">
                Time per question: {seconds} s
              </label>
              <input id="secs" type="range" min={10} max={60} step={5} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} className="w-full accent-accent" />
              <button className="btn-primary w-full py-3 text-lg" onClick={host}>
                Create game
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- host screen (projector)

export function LiveHostPage() {
  const { pin = '' } = useParams();
  usePageMeta(`Hosting ${pin}`, 'Live game host screen.');
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [players, setPlayers] = useState<string[]>([]);
  const [phase, setPhase] = useState<'LOBBY' | 'QUESTION' | 'REVEAL' | 'ENDED'>('LOBBY');
  const [question, setQuestion] = useState<Question | null>(null);
  const [answered, setAnswered] = useState(0);
  const [reveal, setReveal] = useState<{ answer: number; explain: string; counts: number[]; leaderboard: Board; last: boolean } | null>(null);
  const [final, setFinal] = useState<Board | null>(null);
  const [error, setError] = useState<string | null>(null);
  const left = useCountdown(phase === 'QUESTION' ? question?.endsAt ?? null : null);

  useEffect(() => {
    live.setResume('host', { type: 'rehost', pin });
    live.send({ type: 'rehost', pin });
    return () => live.setResume('host', null);
  }, [pin]);

  useLive(['hosted', 'state', 'lobby', 'question', 'progress', 'reveal', 'end', 'error'], (m: LiveMessage) => {
    switch (m.type) {
      case 'hosted':
      case 'state':
        setTitle(String(m.title ?? ''));
        if (m.phase) setPhase(m.phase as typeof phase);
        break;
      case 'lobby':
        setPlayers(m.players as string[]);
        break;
      case 'question':
        setQuestion(m as unknown as Question);
        setAnswered(0);
        setReveal(null);
        setPhase('QUESTION');
        break;
      case 'progress':
        setAnswered(Number(m.answered));
        break;
      case 'reveal':
        setReveal(m as never);
        setPhase('REVEAL');
        break;
      case 'end':
        setFinal(m.leaderboard as Board);
        setPhase('ENDED');
        break;
      case 'error':
        setError(String(m.message));
        break;
    }
  });

  const joinUrl = `${location.host}/live`;

  if (error && phase === 'LOBBY' && !title)
    return (
      <div className="card mx-auto max-w-md space-y-4 p-6 text-center">
        <p>{error}</p>
        <Link to="/live" className="btn-primary">
          Back
        </Link>
      </div>
    );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Connection />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-sm text-ink-soft">{title}</div>
          <div className="text-sm">
            Join at <b>{joinUrl}</b> with PIN
          </div>
          <div className="font-mono text-5xl font-black tracking-widest text-accent sm:text-6xl">{pin}</div>
        </div>
        <div className="flex gap-2">
          {phase === 'LOBBY' && (
            <button className="btn-primary px-6 py-3 text-lg" disabled={players.length === 0} onClick={() => live.send({ type: 'start' })}>
              Start ({players.length})
            </button>
          )}
          {phase === 'QUESTION' && (
            <button className="btn-ghost" onClick={() => live.send({ type: 'next' })}>
              Show answer
            </button>
          )}
          {phase === 'REVEAL' && (
            <button className="btn-primary px-6 py-3 text-lg" onClick={() => live.send({ type: 'next' })}>
              {reveal?.last ? 'Final results' : 'Next question'}
            </button>
          )}
          <button
            className="btn-ghost"
            onClick={() => {
              if (phase === 'ENDED' || window.confirm('End this game for everyone?')) {
                live.send({ type: 'end' });
                navigate('/live');
              }
            }}
          >
            {phase === 'ENDED' ? 'Close' : 'End'}
          </button>
        </div>
      </div>

      {phase === 'LOBBY' && (
        <div className="card min-h-[240px] p-6">
          <div className="mb-3 text-sm text-ink-soft">{players.length === 0 ? 'Waiting for players…' : `${players.length} joined — click a name to remove it`}</div>
          <div className="flex flex-wrap gap-2">
            {players.map((p) => (
              <button key={p} className="animate-rise rounded-full bg-ink/5 px-4 py-2 font-semibold hover:bg-accent/10 hover:line-through" onClick={() => live.send({ type: 'kick', name: p })}>
                {p}
              </button>
            ))}
          </div>
        </div>
      )}

      {question && (phase === 'QUESTION' || phase === 'REVEAL') && (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-sm text-ink-soft">
            <span>
              Question {question.index + 1} / {question.total}
            </span>
            {phase === 'QUESTION' ? (
              <span className="flex items-center gap-4">
                <span>{answered} answered</span>
                <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent text-2xl font-black text-white">{left}</span>
              </span>
            ) : null}
          </div>
          <div className="card p-6 text-center text-2xl font-bold sm:text-3xl">{question.q}</div>
          <div className="grid gap-3 sm:grid-cols-2">
            {question.options.map((o, i) => {
              const correct = reveal && reveal.answer === i;
              return (
                <div
                  key={i}
                  className={`flex items-center gap-3 rounded-2xl p-5 text-lg font-semibold text-white transition ${COLORS[i % COLORS.length]} ${reveal && !correct ? 'opacity-35' : ''}`}
                >
                  <span className="text-2xl">{SHAPES[i % SHAPES.length]}</span>
                  <span className="flex-1">{o}</span>
                  {reveal && <span className="rounded-full bg-white/25 px-3 py-1 text-sm">{reveal.counts[i] ?? 0}</span>}
                  {correct && <span>✓</span>}
                </div>
              );
            })}
          </div>
          {reveal && (
            <div className="grid gap-4 md:grid-cols-2">
              {reveal.explain && <div className="card p-5 text-sm">💡 {reveal.explain}</div>}
              <LeaderboardCard board={reveal.leaderboard} title="Top 5" />
            </div>
          )}
        </div>
      )}

      {phase === 'ENDED' && final && <Podium board={final} />}
    </div>
  );
}

// ---------------------------------------------------------------- player screen (phone)

export function LivePlayPage() {
  const { pin = '' } = useParams();
  usePageMeta(`Game ${pin}`, 'Live game.');
  const [name, setName] = useState('');
  const [score, setScore] = useState(0);
  const [question, setQuestion] = useState<Question | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [result, setResult] = useState<{ correct: boolean; answered: boolean; gained: number; rank: number; players: number; streak: number; explain: string; answer: number } | null>(null);
  const [end, setEnd] = useState<{ rank: number; score: number; correct: number; questions: number; leaderboard: Board } | null>(null);
  const [gone, setGone] = useState<string | null>(null);
  const left = useCountdown(question && !result ? question.endsAt : null);
  const token = useMemo(() => read(`live-player-${pin}`), [pin]);

  useEffect(() => {
    if (!token) {
      setGone('Join the game with its PIN first.');
      return;
    }
    const msg = { type: 'rejoin', pin, playerToken: token };
    live.setResume('player', msg);
    live.send(msg);
    return () => live.setResume('player', null);
  }, [pin, token]);

  useLive(['state', 'question', 'answer-ack', 'reveal', 'end', 'closed', 'kicked', 'error'], (m) => {
    switch (m.type) {
      case 'state': {
        setName(String(m.name ?? ''));
        setScore(Number(m.score ?? 0));
        const q = m.question as (Question & { answered?: boolean }) | undefined;
        if (q) {
          setQuestion(q);
          setResult(null);
          if (q.answered) setPicked(-1);
        }
        break;
      }
      case 'question':
        setQuestion(m as unknown as Question);
        setPicked(null);
        setResult(null);
        break;
      case 'reveal':
        setResult(m as never);
        setScore(Number(m.score));
        break;
      case 'end':
        setEnd(m as never);
        store(`live-player-${pin}`, null);
        break;
      case 'closed':
        setGone(String(m.reason ?? 'The game has ended.'));
        store(`live-player-${pin}`, null);
        break;
      case 'kicked':
        setGone('The teacher removed you from this game.');
        store(`live-player-${pin}`, null);
        break;
      case 'error':
        if (!question && !end) setGone(String(m.message));
        break;
    }
  });

  const answer = (i: number) => {
    if (!question || picked !== null || result) return;
    setPicked(i);
    navigator.vibrate?.(30);
    live.send({ type: 'answer', index: question.index, choice: i });
  };

  if (gone)
    return (
      <div className="card mx-auto max-w-md space-y-4 p-6 text-center">
        <p className="text-lg">{gone}</p>
        <Link to="/live" className="btn-primary">
          Join another game
        </Link>
      </div>
    );

  if (end)
    return (
      <div className="mx-auto max-w-md space-y-4 text-center">
        <div className="card space-y-2 p-6">
          <div className="text-5xl">{end.rank === 1 ? '🥇' : end.rank === 2 ? '🥈' : end.rank === 3 ? '🥉' : '🎉'}</div>
          <div className="text-2xl font-bold">#{end.rank}</div>
          <div className="text-ink-soft">
            {end.score.toLocaleString()} points · {end.correct}/{end.questions} correct
          </div>
        </div>
        <LeaderboardCard board={end.leaderboard} title="Final top 10" highlight={name} />
        <Link to="/games" className="btn-ghost">
          Practise more on your own
        </Link>
      </div>
    );

  return (
    <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col gap-4">
      <Connection />
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold">{name}</span>
        <span className="rounded-full bg-ink/5 px-3 py-1 font-bold tabular-nums">{score.toLocaleString()}</span>
      </div>
      {!question ? (
        <div className="card flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
          <div className="text-5xl">👀</div>
          <div className="text-xl font-bold">You're in!</div>
          <p className="text-ink-soft">Look at the teacher's screen. The game starts soon.</p>
        </div>
      ) : result ? (
        <div className={`card flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center ${result.correct ? 'bg-ok/10' : 'bg-accent/10'}`}>
          <div className="text-6xl">{result.correct ? '✅' : result.answered ? '❌' : '⏰'}</div>
          <div className="text-2xl font-bold">{result.correct ? `+${result.gained}` : result.answered ? 'Not this time' : "Time's up"}</div>
          {result.correct && result.streak > 1 && <div className="font-semibold">🔥 Streak ×{result.streak}</div>}
          <div className="text-ink-soft">
            You're #{result.rank} of {result.players}
          </div>
          {!result.correct && question.options[result.answer] && (
            <div className="mt-2 text-sm">
              Answer: <b>{question.options[result.answer]}</b>
            </div>
          )}
          {result.explain && <div className="mt-1 text-sm text-ink-soft">💡 {result.explain}</div>}
        </div>
      ) : (
        <>
          <div className="flex items-center justify-between">
            <span className="text-sm text-ink-soft">
              {question.index + 1} / {question.total}
            </span>
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-xl font-black text-white">{left}</span>
          </div>
          <div className="card p-5 text-center text-lg font-bold">{question.q}</div>
          {picked !== null ? (
            <div className="card flex flex-1 items-center justify-center p-8 text-center text-lg font-semibold">Answer locked in. Waiting for others…</div>
          ) : (
            <div className="grid flex-1 grid-cols-2 gap-3">
              {question.options.map((o, i) => (
                <button
                  key={i}
                  onClick={() => answer(i)}
                  className={`pressable flex min-h-[96px] flex-col items-center justify-center gap-1 rounded-2xl p-3 text-base font-semibold text-white ${COLORS[i % COLORS.length]}`}
                >
                  <span className="text-2xl">{SHAPES[i % SHAPES.length]}</span>
                  <span>{o}</span>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- shared

function LeaderboardCard({ board, title, highlight }: { board: Board; title: string; highlight?: string }) {
  return (
    <div className="card p-5">
      <div className="mb-3 text-sm font-semibold">{title}</div>
      <ol className="space-y-1.5">
        {board.map((r) => (
          <li key={r.name} className={`flex items-center gap-3 rounded-lg px-2 py-1.5 ${r.name === highlight ? 'bg-accent/10 font-bold' : ''}`}>
            <span className="w-6 text-right text-sm text-ink-faint">{r.rank}</span>
            <span className="flex-1 truncate">{r.name}</span>
            {r.streak && r.streak > 1 ? <span className="text-xs">🔥{r.streak}</span> : null}
            <span className="tabular-nums font-semibold">{r.score.toLocaleString()}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Podium({ board }: { board: Board }) {
  const [first, second, third] = board;
  const step = (r: Board[number] | undefined, h: string, medal: string) => (
    <div className="flex flex-1 flex-col items-center gap-2">
      {r && (
        <>
          <div className="text-3xl">{medal}</div>
          <div className="max-w-full truncate text-center font-bold">{r.name}</div>
          <div className="text-sm tabular-nums text-ink-soft">{r.score.toLocaleString()}</div>
        </>
      )}
      <div className={`w-full rounded-t-2xl bg-gradient-to-b from-accent to-accent-dark ${h}`} />
    </div>
  );
  return (
    <div className="space-y-6">
      <div className="card flex items-end gap-3 px-6 pt-6">
        {step(second, 'h-24', '🥈')}
        {step(first, 'h-36', '🥇')}
        {step(third, 'h-16', '🥉')}
      </div>
      {board.length > 3 && <LeaderboardCard board={board} title="Top 10" />}
    </div>
  );
}
