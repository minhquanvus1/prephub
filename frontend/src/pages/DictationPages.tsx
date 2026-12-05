import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { dictationApi } from '../api/endpoints';
import type { DictationDetail } from '../api/schemas';
import { ErrorBox, Spinner } from '../components/Feedback';
import { ACCENTS, type Accent, getAccent, setAccent, speak, stopSpeaking } from '../lib/examiner';
import { usePageMeta } from '../lib/usePageMeta';
import { translate, useLang } from '../lib/i18n';
import { diffWords, type DiffToken } from '../lib/wordDiff';

type Mode = 'dictation' | 'shadowing';
const PROGRESS = 'goielts-dictation-progress';

function readProgress(): Record<string, { done: number; total: number; accuracy: number }> {
  try {
    return JSON.parse(localStorage.getItem(PROGRESS) ?? '{}');
  } catch {
    return {};
  }
}

// ------------------------------------------------------------------ list

export function DictationListPage() {
  usePageMeta('Dictation & shadowing', 'Improve IELTS Listening and Speaking sentence by sentence: write what you hear, or repeat it aloud.');
  const [params, setParams] = useSearchParams();
  const mode: Mode = params.get('mode') === 'shadowing' ? 'shadowing' : 'dictation';
  const { data, isPending, error } = useQuery({ queryKey: ['dictations'], queryFn: dictationApi.list });
  const progress = useMemo(readProgress, []);

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-sky-500/15 via-paper-deep to-violet-500/10 p-6 sm:p-10">
        <h1 className="text-3xl font-bold sm:text-4xl">Dictation & shadowing</h1>
        <p className="mt-3 max-w-2xl text-ink-soft">
          The fastest way to train your ear and your mouth. Listen to one sentence at a time, then{' '}
          <b>write exactly what you hear</b> (dictation) or <b>say it back</b> (shadowing). Every word is checked instantly.
        </p>
        <div className="mt-6 inline-flex rounded-xl border border-ink/15 bg-card p-1" role="tablist">
          {(['dictation', 'shadowing'] as const).map((m) => (
            <button
              key={m}
              role="tab"
              aria-selected={mode === m}
              onClick={() => setParams({ mode: m })}
              className={`rounded-lg px-4 py-2 text-sm font-semibold ${mode === m ? 'bg-ink text-paper' : 'text-ink-soft'}`}
            >
              {m === 'dictation' ? '✍️ Dictation' : '🗣️ Shadowing'}
            </button>
          ))}
        </div>
      </section>

      {error && <ErrorBox error={error} />}
      {isPending ? (
        <Spinner />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data?.map((d) => {
            const p = progress[`${mode}:${d.id}`];
            return (
              <Link
                key={d.id}
                to={`/dictation/${d.id}?mode=${mode}`}
                className="card group flex flex-col p-5 transition hover:-translate-y-0.5 hover:shadow-lg"
              >
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
                  <span className={d.source === 'LISTENING' ? 'text-sky-600 dark:text-sky-400' : 'text-amber-600 dark:text-amber-400'}>
                    {d.source === 'LISTENING' ? '🎧 Conversation' : '📖 Passage'}
                  </span>
                  <span className="text-ink-faint">·</span>
                  <span className="text-ink-soft">{d.level}</span>
                </div>
                <h2 className="mt-2 font-display text-lg font-semibold leading-snug group-hover:text-accent">{d.examTitle}</h2>
                <p className="text-sm text-ink-soft">
                  {d.title} · {d.sentenceCount} sentences
                </p>
                <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-ink/10">
                  <div className="h-full rounded-full bg-ok" style={{ width: `${p ? (p.done / p.total) * 100 : 0}%` }} />
                </div>
                <div className="mt-1 text-xs text-ink-soft">{p ? `${p.done}/${p.total} done · ${p.accuracy}% accuracy` : 'Not started'}</div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ practice

export function DictationPage() {
  const id = Number(useParams().id);
  const { data, isPending, error } = useQuery({ queryKey: ['dictation', id], queryFn: () => dictationApi.detail(id) });
  const [params] = useSearchParams();
  const mode: Mode = params.get('mode') === 'shadowing' ? 'shadowing' : 'dictation';
  usePageMeta(data ? `${mode === 'dictation' ? 'Dictation' : 'Shadowing'}: ${data.examTitle}` : undefined);
  if (isPending) return <Spinner />;
  if (error) return <ErrorBox error={error} />;
  return <Practice key={`${id}-${mode}`} data={data} mode={mode} />;
}

type Result = { accuracy: number; tokens: DiffToken[]; answer: string; correct: boolean; revealed: boolean; tries: number };
type Shadow = { accuracy: number; tokens: DiffToken[]; said: string };

/** Correct = every word right and nothing extra (case and punctuation are ignored). */
const isPerfect = (d: { accuracy: number; tokens: DiffToken[] }) => d.accuracy === 100 && !d.tokens.some((t) => t.status === 'extra');

function Practice({ data, mode }: { data: DictationDetail; mode: Mode }) {
  useLang(); // re-render when the language changes
  const total = data.sentences.length;
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [results, setResults] = useState<Record<number, Result>>({});
  const [shadows, setShadows] = useState<Record<number, Shadow>>({});
  const [rate, setRate] = useState(1);
  const [accent, setAccentState] = useState<Accent>(getAccent);
  const [hint, setHint] = useState(false);
  const [recording, setRecording] = useState(false);
  const [micMessage, setMicMessage] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const recognition = useRef<{ stop: () => void } | null>(null);
  const sentence = data.sentences[index];
  const result = results[index];
  const shadow = shadows[index];
  const solved = mode === 'shadowing' ? !!shadow : !!result && (result.correct || result.revealed);
  const last = index + 1 >= total;

  const finished = data.sentences.filter((_, i) => (mode === 'shadowing' ? shadows[i] : results[i]?.correct || results[i]?.revealed)).length;
  const scores = mode === 'shadowing' ? Object.values(shadows).map((x) => x.accuracy) : Object.values(results).filter((r) => r.correct || r.revealed).map((r) => (r.revealed ? 0 : r.accuracy));
  const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

  const play = (r = rate) => speak(sentence.text, accent, r);

  useEffect(() => {
    setAnswer(results[index]?.answer ?? '');
    setHint(false);
    setMicMessage(null);
    const t = setTimeout(() => play(), 250);
    if (mode === 'dictation') input.current?.focus();
    return () => {
      clearTimeout(t);
      stopSpeaking();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index]);

  useEffect(() => {
    try {
      const all = readProgress();
      all[`${mode}:${data.id}`] = { done: finished, total, accuracy: avg };
      localStorage.setItem(PROGRESS, JSON.stringify(all));
    } catch {
      // ignore
    }
  }, [finished, avg, mode, data, total]);

  const check = () => {
    if (!answer.trim()) return;
    const d = diffWords(sentence.text, answer);
    setResults((r) => ({
      ...r,
      [index]: { ...d, answer, correct: isPerfect(d), revealed: r[index]?.revealed ?? false, tries: (r[index]?.tries ?? 0) + 1 },
    }));
    if (!isPerfect(d)) input.current?.focus();
  };

  const reveal = () => {
    const d = diffWords(sentence.text, answer);
    setResults((r) => ({ ...r, [index]: { ...d, answer, correct: false, revealed: true, tries: r[index]?.tries ?? 0 } }));
  };

  const next = () => {
    if (!last) setIndex((i) => i + 1);
  };
  const go = (i: number) => setIndex(i);

  // Enter = the main button (Check, or Next once solved), from anywhere on the page.
  const enterAction = useRef<() => void>(() => undefined);
  enterAction.current = () => (solved ? next() : mode === 'dictation' ? check() : undefined);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (t && t.tagName === 'BUTTON' && !(t as HTMLButtonElement).disabled) return;
      e.preventDefault();
      enterAction.current();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const record = () => {
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setMicMessage(translate('Your browser cannot recognise speech. Shadowing works best in Chrome or Edge.'));
      return;
    }
    stopSpeaking();
    const r = new Ctor();
    r.lang = accent;
    r.interimResults = false;
    r.continuous = false;
    const target = sentence.text;
    const at = index;
    r.onresult = (e) => {
      const said = Array.from(e.results).map((x) => x[0].transcript).join(' ');
      setShadows((s) => ({ ...s, [at]: { ...diffWords(target, said), said } }));
    };
    r.onend = () => setRecording(false);
    r.onerror = () => {
      setRecording(false);
      setMicMessage(translate('Microphone is blocked or no speech was heard. Allow the mic in the address bar and try again.'));
    };
    recognition.current = r;
    setMicMessage(null);
    setRecording(true);
    r.start();
  };

  const firstLetters = sentence.text
    .split(/\s+/)
    .map((w) => w.replace(/(\p{L})[\p{L}'’-]*/u, '$1' + '_'.repeat(Math.max(0, w.replace(/[^\p{L}]/gu, '').length - 1))))
    .join(' ');

  const dot = (i: number) => {
    const r = results[i];
    const sh = shadows[i];
    if (mode === 'shadowing') return !sh ? 'idle' : sh.accuracy >= 90 ? 'ok' : sh.accuracy >= 60 ? 'warn' : 'bad';
    if (!r) return 'idle';
    if (r.correct) return r.tries <= 1 ? 'ok' : 'warn';
    return r.revealed ? 'bad' : 'trying';
  };
  const DOT: Record<string, string> = {
    idle: 'border-ink/15 bg-card text-ink-soft hover:border-ink/40',
    trying: 'border-warn bg-warn/10 text-ink',
    ok: 'border-ok bg-ok text-white',
    warn: 'border-warn bg-warn text-white',
    bad: 'border-accent bg-accent text-white',
  };
  const showText = mode === 'shadowing' || solved;

  return (
    <div className="mx-auto max-w-6xl">
      <Link to={`/dictation?mode=${mode}`} className="text-sm text-ink-soft hover:text-ink">
        ← {translate('All exercises')}
      </Link>

      <div className="mt-4 grid gap-6 lg:grid-cols-[260px_1fr]">
        {/* ---- sidebar: question circles */}
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="card p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-accent">{mode === 'dictation' ? `✍️ ${translate('Dictation')}` : `🗣️ ${translate('Shadowing')}`}</div>
            <h1 className="mt-1 font-display text-lg font-bold leading-snug">{data.examTitle}</h1>
            <p className="text-xs text-ink-soft">{data.title}</p>
            <div className="mt-4 flex items-end justify-between text-xs text-ink-soft">
              <span>
                {finished}/{total} {translate('done')}
              </span>
              <span>
                <b className="text-base text-ink">{avg}%</b> {translate('accuracy')}
              </span>
            </div>
            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-ink/10">
              <div className="h-full rounded-full bg-ok transition-all" style={{ width: `${(finished / total) * 100}%` }} />
            </div>
            <div className="mt-4 flex gap-2 overflow-x-auto pb-1 lg:grid lg:grid-cols-5 lg:overflow-visible" aria-label={translate('Sentences')}>
              {data.sentences.map((_, i) => (
                <button
                  key={i}
                  onClick={() => go(i)}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold transition ${DOT[dot(i)]} ${
                    i === index ? 'ring-2 ring-ink ring-offset-2 ring-offset-card' : ''
                  }`}
                  aria-label={`${translate('Sentence')} ${i + 1}`}
                  aria-current={i === index}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <ul className="mt-4 space-y-1 text-[11px] text-ink-soft">
              <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-ok" /> {translate('Correct first try')}</li>
              <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-warn" /> {translate('Correct after retries')}</li>
              <li className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full bg-accent" /> {translate('Answer shown')}</li>
            </ul>
          </div>
        </aside>

        {/* ---- main panel */}
        <section className="card space-y-5 p-5 sm:p-7">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold">
              {translate('Sentence')} {index + 1} / {total}
              {sentence.speaker && <span className="ml-2 rounded-full bg-ink/5 px-2 py-0.5 text-xs font-normal">{sentence.speaker}</span>}
            </span>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              <select
                className="rounded-lg border border-ink/15 bg-card px-2 py-1.5 text-xs"
                value={accent}
                onChange={(e) => {
                  setAccent(e.target.value as Accent);
                  setAccentState(e.target.value as Accent);
                }}
                aria-label={translate('Accent')}
              >
                {ACCENTS.map((a) => (
                  <option key={a.value} value={a.value}>
                    {a.label}
                  </option>
                ))}
              </select>
              <select className="rounded-lg border border-ink/15 bg-card px-2 py-1.5 text-xs" value={rate} onChange={(e) => setRate(Number(e.target.value))} aria-label={translate('Speed')}>
                {[0.6, 0.75, 0.9, 1, 1.15].map((r) => (
                  <option key={r} value={r}>
                    {r}×
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* player */}
          <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-paper-deep p-4">
            <button className="flex h-14 w-14 items-center justify-center rounded-full bg-accent text-2xl text-white shadow-lg transition hover:scale-105" onClick={() => play()} title="Ctrl + Space" aria-label={translate('Play')}>
              ▶
            </button>
            <button className="btn-ghost" onClick={() => play(0.7)}>
              🐢 {translate('Slow')}
            </button>
            {mode === 'dictation' && !solved && (
              <button className="btn-ghost" onClick={() => setHint((h) => !h)}>
                💡 {hint ? translate('Hide hint') : translate('Hint')}
              </button>
            )}
            <span className="ml-auto hidden text-xs text-ink-faint sm:inline">Ctrl + Space = {translate('replay')}</span>
          </div>
          {hint && !solved && <p className="rounded-lg bg-paper-deep px-3 py-2 font-mono text-sm tracking-wide">{firstLetters}</p>}

          {/* dictation */}
          {mode === 'dictation' && (
            <div className="space-y-3">
              <textarea
                ref={input}
                className={`input min-h-[90px] text-lg leading-relaxed ${result?.correct ? 'border-ok bg-ok/5' : result && !result.revealed ? 'border-warn' : ''}`}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    enterAction.current();
                  }
                  if (e.key === ' ' && e.ctrlKey) {
                    e.preventDefault();
                    play();
                  }
                }}
                readOnly={solved}
                placeholder={translate('Type what you hear, then press Enter to check')}
                spellCheck={false}
                autoComplete="off"
                aria-label={translate('What you heard')}
              />

              {result && !solved && (
                <div className="animate-rise rounded-xl border border-warn/40 bg-warn/5 p-4">
                  <div className="flex items-center justify-between text-sm">
                    <b>
                      {result.accuracy}% · {translate('Not quite — fix the highlighted words and check again.')}
                    </b>
                    <span className="text-ink-soft">
                      {translate('Try')} {result.tries}
                    </span>
                  </div>
                  <DiffLine tokens={result.tokens} hideExpected />
                </div>
              )}

              {result?.correct && (
                <div className="animate-rise rounded-xl border border-ok/40 bg-ok/10 p-4 text-sm font-semibold text-ok">
                  ✓ {result.tries <= 1 ? translate('Perfect! 🎉') : translate('Correct!')}
                </div>
              )}
              {result?.revealed && (
                <div className="animate-rise space-y-2 rounded-xl border border-ink/10 p-4">
                  <div className="text-sm text-ink-soft">{translate('Answer:')}</div>
                  <p className="text-lg font-medium">{sentence.text}</p>
                  {answer.trim() && <DiffLine tokens={result.tokens} />}
                </div>
              )}
            </div>
          )}

          {/* shadowing: the sentence + mic, available for every question */}
          {showText && (
            <div className="space-y-4 rounded-2xl border border-ink/10 p-4 sm:p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-accent">🗣️ {translate('Shadow it')}</div>
                  <p className="text-sm text-ink-soft">{translate('Listen, then press the mic and say the sentence the same way.')}</p>
                </div>
                <button
                  onClick={recording ? () => recognition.current?.stop() : record}
                  className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-2xl text-white shadow-lg transition ${recording ? 'bg-accent' : 'bg-ink hover:scale-105'}`}
                  aria-label={recording ? translate('Stop recording') : translate('Record yourself')}
                >
                  {recording && <span className="absolute inset-0 animate-ping rounded-full bg-accent/40" />}
                  <span className="relative">🎙️</span>
                </button>
              </div>
              {mode === 'shadowing' && <p className="text-lg leading-relaxed">{sentence.text}</p>}
              {recording && <p className="text-sm text-accent">{translate('Listening… say the sentence')}</p>}
              {micMessage && <p className="text-sm text-accent">{micMessage}</p>}
              {shadow && (
                <div className="animate-rise space-y-2">
                  <div className="flex items-center gap-3">
                    <span className={`font-display text-2xl font-bold ${shadow.accuracy >= 90 ? 'text-ok' : shadow.accuracy >= 60 ? 'text-warn' : 'text-accent'}`}>{shadow.accuracy}%</span>
                    <span className="text-sm text-ink-soft">
                      {shadow.accuracy >= 90 ? translate('Clear and accurate!') : shadow.accuracy >= 60 ? translate('Good — repeat the highlighted words.') : translate('Listen again, slow down and try once more.')}
                    </span>
                  </div>
                  <DiffLine tokens={shadow.tokens} said />
                  <p className="text-xs text-ink-faint">
                    {translate('We heard:')} “{shadow.said}”
                  </p>
                </div>
              )}
            </div>
          )}

          {/* actions */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink/10 pt-4">
            <button className="btn-ghost" disabled={index === 0} onClick={() => go(index - 1)}>
              ← {translate('Previous')}
            </button>
            <div className="flex gap-2">
              {mode === 'dictation' && !solved && (
                <button className="btn-ghost" onClick={reveal}>
                  {translate('Show answer')}
                </button>
              )}
              {solved ? (
                <button className="btn-primary min-w-[160px]" onClick={next} disabled={last}>
                  {last ? translate('Last sentence') : `${translate('Next question')} →`} {!last && <kbd className="ml-1 rounded bg-white/20 px-1 text-[10px]">↵</kbd>}
                </button>
              ) : mode === 'dictation' ? (
                <button className="btn-primary min-w-[160px]" onClick={check} disabled={!answer.trim()}>
                  {translate('Check')} <kbd className="ml-1 rounded bg-white/20 px-1 text-[10px]">↵</kbd>
                </button>
              ) : null}
            </div>
          </div>

          {finished === total && (
            <div className="animate-rise rounded-2xl bg-gradient-to-r from-ok/10 to-accent/10 p-6 text-center">
              <div className="text-4xl">🏁</div>
              <h2 className="mt-2 text-xl font-semibold">
                {translate('Exercise complete')} — {avg}% {translate('accuracy')}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">{translate('Redo the red sentences tomorrow: spaced repetition makes the sounds stick.')}</p>
              <Link to={`/tests/${data.examSlug}`} className="btn-primary mt-4">
                {translate('Now try the full test')} →
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function DiffLine({ tokens, hideExpected, said }: { tokens: DiffToken[]; hideExpected?: boolean; said?: boolean }) {
  return (
    <p className="mt-2 leading-loose">
      {tokens.map((t, i) => (
        <span key={i} className="mr-1.5 inline-block">
          {t.status === 'ok' && <span className="text-ok">{t.word}</span>}
          {t.status === 'missing' && (
            <span className="rounded bg-warn/25 px-1 text-ink" title={translate('Missed')}>
              {hideExpected ? '_'.repeat(Math.max(3, t.word.length)) : t.word}
            </span>
          )}
          {t.status === 'extra' && (
            <span className="text-ink-faint line-through" title={translate('Not in the sentence')}>
              {t.word}
            </span>
          )}
          {t.status === 'wrong' && (
            <span title={said ? translate('You said') : translate('You wrote')}>
              <span className="text-accent line-through">{t.word}</span>
              {!hideExpected && <span className="ml-1 font-semibold text-ok">{t.expected}</span>}
            </span>
          )}
        </span>
      ))}
    </p>
  );
}

type SpeechRec = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
};
