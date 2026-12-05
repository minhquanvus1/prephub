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

type Result = { accuracy: number; tokens: DiffToken[]; answer: string };

function Practice({ data, mode }: { data: DictationDetail; mode: Mode }) {
  useLang(); // re-render when the language changes
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [results, setResults] = useState<Record<number, Result>>({});
  const [rate, setRate] = useState(1);
  const [accent, setAccentState] = useState<Accent>(getAccent);
  const [hint, setHint] = useState(false);
  const [recording, setRecording] = useState(false);
  const [micMessage, setMicMessage] = useState<string | null>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const recognition = useRef<{ stop: () => void } | null>(null);
  const sentence = data.sentences[index];
  const result = results[index];
  const done = Object.keys(results).length;
  const avg = done ? Math.round(Object.values(results).reduce((s, r) => s + r.accuracy, 0) / done) : 0;

  const play = (r = rate) => speak(sentence.text, accent, r);

  useEffect(() => {
    setAnswer(results[index]?.answer ?? '');
    setHint(false);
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
      all[`${mode}:${data.id}`] = { done, total: data.sentences.length, accuracy: avg };
      localStorage.setItem(PROGRESS, JSON.stringify(all));
    } catch {
      // ignore
    }
  }, [done, avg, mode, data]);

  const check = (text = answer, force = false) => {
    if (!text.trim() && !force) return;
    const d = diffWords(sentence.text, text);
    setResults((r) => ({ ...r, [index]: { ...d, answer: text } }));
  };

  const next = () => setIndex((i) => Math.min(i + 1, data.sentences.length - 1));

  // Enter works anywhere on the page: once a sentence is checked, Enter goes to the next one
  // (even after clicking "Check" or "Show answer", which moves focus away from the text box).
  const keyState = useRef({ checked: false, last: false });
  keyState.current = { checked: !!result, last: index + 1 >= data.sentences.length };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.isContentEditable)) return;
      if (t && t.tagName === 'BUTTON' && !(t as HTMLButtonElement).disabled) return; // let Enter press a focused button
      if (keyState.current.checked && !keyState.current.last) {
        e.preventDefault();
        setIndex((i) => Math.min(i + 1, data.sentences.length - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [data.sentences.length]);

  // After checking with a button, put the cursor back in the box so the next Enter is never lost.
  useEffect(() => {
    if (mode === 'dictation' && result) input.current?.focus();
  }, [result, mode]);

  const record = () => {
    const w = window as unknown as { SpeechRecognition?: new () => SpeechRec; webkitSpeechRecognition?: new () => SpeechRec };
    const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!Ctor) {
      setMicMessage('Your browser cannot recognise speech. Shadowing works best in Chrome or Edge.');
      return;
    }
    stopSpeaking();
    const r = new Ctor();
    r.lang = accent;
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e) => {
      const said = Array.from(e.results).map((x) => x[0].transcript).join(' ');
      setAnswer(said);
      check(said);
    };
    r.onend = () => setRecording(false);
    r.onerror = () => {
      setRecording(false);
      setMicMessage('Microphone is blocked or no speech was heard. Allow the mic in the address bar and try again.');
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

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <Link to={`/dictation?mode=${mode}`} className="text-sm text-ink-soft hover:text-ink">
          ← All exercises
        </Link>
        <span className="ml-auto text-sm text-ink-soft">
          {done}/{data.sentences.length} done · <b className="text-ink">{avg}%</b> accuracy
        </span>
      </div>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-accent">{mode === 'dictation' ? '✍️ Dictation' : '🗣️ Shadowing'}</div>
        <h1 className="mt-1 text-2xl font-bold">{data.examTitle}</h1>
        <p className="text-sm text-ink-soft">{data.title}</p>
      </div>

      {/* progress dots */}
      <div className="flex flex-wrap gap-1.5" aria-label="Sentences">
        {data.sentences.map((_, i) => {
          const r = results[i];
          return (
            <button
              key={i}
              onClick={() => setIndex(i)}
              className={`h-3 w-3 rounded-full transition ${i === index ? 'scale-125 ring-2 ring-accent ring-offset-2' : ''} ${
                !r ? 'bg-ink/15' : r.accuracy >= 90 ? 'bg-ok' : r.accuracy >= 60 ? 'bg-warn' : 'bg-accent'
              }`}
              aria-label={`Sentence ${i + 1}${r ? `, ${r.accuracy}%` : ''}`}
            />
          );
        })}
      </div>

      <div className="card space-y-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">
            Sentence {index + 1} of {data.sentences.length}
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
              aria-label="Accent"
            >
              {ACCENTS.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
            <select className="rounded-lg border border-ink/15 bg-card px-2 py-1.5 text-xs" value={rate} onChange={(e) => setRate(Number(e.target.value))} aria-label="Speed">
              {[0.6, 0.75, 0.9, 1, 1.15].map((r) => (
                <option key={r} value={r}>
                  {r}×
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" onClick={() => play()} title="Ctrl + Space">
            🔊 Play
          </button>
          <button className="btn-ghost" onClick={() => play(0.7)}>
            🐢 Slow
          </button>
          {mode === 'dictation' && !result && (
            <button className="btn-ghost" onClick={() => setHint((h) => !h)}>
              💡 {hint ? 'Hide hint' : 'Hint'}
            </button>
          )}
        </div>
        {hint && !result && <p className="rounded-lg bg-paper-deep px-3 py-2 font-mono text-sm tracking-wide">{firstLetters}</p>}

        {mode === 'dictation' ? (
          <textarea
            ref={input}
            className="input min-h-[90px] text-lg leading-relaxed"
            value={answer}
            onChange={(e) => setAnswer(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (result) next();
                else check();
              }
              if (e.key === ' ' && e.ctrlKey) {
                e.preventDefault();
                play();
              }
            }}
            placeholder={translate('Type what you hear · Enter to check · Enter again for the next sentence')}
            spellCheck={false}
            autoComplete="off"
            aria-label="What you heard"
          />
        ) : (
          <div className="flex flex-col items-center gap-3 py-2">
            <p className="text-center text-lg leading-relaxed">{sentence.text}</p>
            <button
              onClick={recording ? () => recognition.current?.stop() : record}
              className={`relative flex h-20 w-20 items-center justify-center rounded-full text-3xl text-white shadow-xl transition ${recording ? 'bg-accent' : 'bg-ink hover:scale-105'}`}
              aria-label={recording ? 'Stop recording' : 'Record yourself'}
            >
              {recording && <span className="absolute inset-0 animate-ping rounded-full bg-accent/40" />}
              <span className="relative">🎙️</span>
            </button>
            <span className="text-sm text-ink-soft">{recording ? translate('Listening… say the sentence') : translate('Listen, then press the mic and repeat')}</span>
            {micMessage && <p className="text-sm text-accent">{micMessage}</p>}
          </div>
        )}

        {result && (
          <div className="animate-rise space-y-3 rounded-xl border border-ink/10 p-4">
            <div className="flex items-center justify-between">
              <span className={`font-display text-2xl font-bold ${result.accuracy >= 90 ? 'text-ok' : result.accuracy >= 60 ? 'text-warn' : 'text-accent'}`}>
                {result.accuracy}%
              </span>
              <span className="text-sm text-ink-soft">{result.accuracy === 100 ? translate('Perfect! 🎉') : result.accuracy >= 80 ? translate('Very close!') : translate('Listen again and compare.')}</span>
            </div>
            <p className="leading-loose">
              {result.tokens.map((t, i) => (
                <span key={i} className="mr-1.5 inline-block">
                  {t.status === 'ok' && <span className="text-ok">{t.word}</span>}
                  {t.status === 'missing' && <span className="rounded bg-warn/20 px-1 text-ink" title="Missed">{t.word}</span>}
                  {t.status === 'extra' && <span className="text-ink-faint line-through" title="Not in the sentence">{t.word}</span>}
                  {t.status === 'wrong' && (
                    <span title={`You ${mode === 'dictation' ? 'wrote' : 'said'} “${t.word}”`}>
                      <span className="text-accent line-through">{t.word}</span> <span className="font-semibold text-ok">{t.expected}</span>
                    </span>
                  )}
                </span>
              ))}
            </p>
            {mode === 'dictation' && <p className="text-sm text-ink-soft">{translate('Full sentence:')} “{sentence.text}”</p>}
          </div>
        )}

        <div className="flex flex-wrap justify-between gap-2">
          <button className="btn-ghost" disabled={index === 0} onClick={() => setIndex((i) => i - 1)}>
            ← {translate('Previous')}
          </button>
          <div className="flex gap-2">
            {mode === 'dictation' && !result && (
              <button className="btn-ghost" onClick={() => check('', true)}>
                {translate('Show answer')}
              </button>
            )}
            {mode === 'dictation' && !result ? (
              <button className="btn-primary" onClick={() => check()} disabled={!answer.trim()}>
                {translate('Check')} ↵
              </button>
            ) : (
              <button className="btn-primary" onClick={next} disabled={index + 1 >= data.sentences.length}>
                {translate('Next sentence')} →
              </button>
            )}
          </div>
        </div>
      </div>

      {done === data.sentences.length && (
        <div className="card animate-rise p-6 text-center">
          <div className="text-4xl">🏁</div>
          <h2 className="mt-2 text-xl font-semibold">{translate('Exercise complete')} — {avg}% {translate('accuracy')}</h2>
          <p className="mt-1 text-sm text-ink-soft">{translate('Redo the red sentences tomorrow: spaced repetition makes the sounds stick.')}</p>
          <Link to={`/tests/${data.examSlug}`} className="btn-primary mt-4">
            {translate('Now try the full test')} →
          </Link>
        </div>
      )}
    </div>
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
