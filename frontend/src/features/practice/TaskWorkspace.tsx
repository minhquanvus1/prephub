import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { practiceApi } from '../../api/endpoints';
import type { TaskDetail } from '../../api/schemas';
import { ErrorBox, Spinner } from '../../components/Feedback';
import { ACCENTS, type Accent, getAccent, setAccent, speak, stopSpeaking } from '../../lib/examiner';
import { formatClock } from '../../lib/format';
import { ThemeToggle } from '../../lib/theme';
import TaskPromptView from './TaskPrompt';

const countWords = (t: string) => (t.match(/[\p{L}\p{N}'’-]+/gu) ?? []).length;
type Mode = 'exam' | 'practice';

export default function TaskWorkspace() {
  const { slug = '' } = useParams();
  const detail = useQuery({ queryKey: ['task', slug], queryFn: () => practiceApi.detail(slug) });
  if (detail.isPending) return <Spinner label="Opening the task…" />;
  if (detail.isError)
    return (
      <div className="mx-auto max-w-lg py-16">
        <ErrorBox error={detail.error} />
      </div>
    );
  return <Workspace detail={detail.data} />;
}

type Draft = { text: string; notes: string; customPrompt: string; answers: string[]; startedAt: number };

function useDraft(key: string) {
  const storeKey = `goielts-draft:${key}`;
  const [draft, setDraft] = useState<Draft>(() => {
    try {
      const d = JSON.parse(localStorage.getItem(storeKey) ?? 'null') as Partial<Draft> | null;
      if (d && d.startedAt && Date.now() - d.startedAt < 1000 * 60 * 60 * 6) {
        return { text: '', notes: '', customPrompt: '', answers: [], ...d } as Draft;
      }
    } catch {
      // ignore
    }
    return { text: '', notes: '', customPrompt: '', answers: [], startedAt: Date.now() };
  });
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        localStorage.setItem(storeKey, JSON.stringify(draft));
      } catch {
        // ignore
      }
    }, 400);
    return () => clearTimeout(t);
  }, [draft, storeKey]);
  const clear = () => {
    try {
      localStorage.removeItem(storeKey);
    } catch {
      // ignore
    }
  };
  return { draft, setDraft, clear };
}

function Workspace({ detail }: { detail: TaskDetail }) {
  const { task, prompt } = detail;
  const writing = task.skill === 'WRITING';
  const custom = prompt.kind === 'custom';
  const multi = prompt.kind === 'questions';
  const [params] = useSearchParams();
  const only = params.get('q');
  // Part 1/3: all questions, or just one when the learner picked "Practise" on a single question.
  const questions = useMemo(() => {
    const all = prompt.questions ?? [];
    const i = only === null ? -1 : Number(only);
    return i >= 0 && i < all.length ? [all[i]] : all;
  }, [prompt.questions, only]);

  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { draft, setDraft, clear } = useDraft(task.slug + (only !== null ? `:q${only}` : ''));
  const [confirming, setConfirming] = useState(false);
  const [pane, setPane] = useState<'task' | 'answer'>(custom ? 'task' : 'answer');
  const [mode, setMode] = useState<Mode>(() => (localStorage.getItem('goielts-speaking-mode') === 'practice' ? 'practice' : 'exam'));
  const [accent, setAccentState] = useState<Accent>(getAccent);
  const [current, setCurrent] = useState(0);

  // What gets submitted: plain text, or "Q/A" pairs for multi-question speaking.
  const answerText = multi
    ? questions
        .map((q, i) => (draft.answers[i]?.trim() ? `Q${i + 1}: ${q}\nA: ${draft.answers[i].trim()}` : ''))
        .filter(Boolean)
        .join('\n\n')
    : draft.text;
  const words = useMemo(() => (multi ? draft.answers.reduce((n, a) => n + countWords(a ?? ''), 0) : countWords(draft.text)), [multi, draft]);

  const totalSeconds = writing ? task.durationMinutes * 60 : 0;
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, []);
  useEffect(() => () => stopSpeaking(), []);
  const elapsed = Math.floor((now - draft.startedAt) / 1000);

  const submit = useMutation({
    mutationFn: () => practiceApi.submit(task.slug, answerText, Math.min(elapsed, 10_800), custom ? draft.customPrompt : undefined),
    onSuccess: (view) => {
      clear();
      queryClient.invalidateQueries({ queryKey: ['submissions'] });
      queryClient.invalidateQueries({ queryKey: ['insights'] });
      queryClient.invalidateQueries({ queryKey: ['ai-quota'] });
      queryClient.setQueryData(['submission', view.id], view);
      navigate(`/submissions/${view.id}`, { replace: true });
    },
  });

  const remaining = Math.max(0, totalSeconds - elapsed);
  const autoSubmitted = useRef(false);
  useEffect(() => {
    // Writing: time's up → submit what's there (as in the exam).
    if (writing && remaining === 0 && !autoSubmitted.current && countWords(draft.text) >= 5 && (!custom || draft.customPrompt.trim())) {
      autoSubmitted.current = true;
      submit.mutate();
    }
  }, [writing, remaining, draft, custom, submit]);

  const canSubmit = words >= 5 && (!custom || draft.customPrompt.trim().length > 5);

  return (
    <div className="flex h-[100dvh] flex-col bg-paper">
      <header className="flex items-center gap-2 border-b border-ink/10 bg-card px-3 py-2 sm:gap-3 sm:px-4 sm:py-3">
        <Link to={`/practice/${task.slug}`} className="text-sm text-ink-soft hover:text-ink" title="Leave (your draft is saved)">
          ✕
        </Link>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-sm font-semibold sm:text-base">{task.title}</div>
          <div className="text-xs text-ok">Draft saved on this device</div>
        </div>
        {!writing && (
          <>
            <select
              className="hidden rounded-lg border border-ink/15 bg-card px-2 py-1.5 text-xs sm:block"
              value={accent}
              onChange={(e) => {
                const a = e.target.value as Accent;
                setAccent(a);
                setAccentState(a);
              }}
              aria-label="Examiner accent"
              title="Examiner accent"
            >
              {ACCENTS.map((a) => (
                <option key={a.value} value={a.value}>
                  {a.label}
                </option>
              ))}
            </select>
            <div className="hidden rounded-lg border border-ink/15 p-0.5 text-xs sm:flex" role="radiogroup" aria-label="Timing">
              {(['exam', 'practice'] as const).map((m) => (
                <button
                  key={m}
                  role="radio"
                  aria-checked={mode === m}
                  onClick={() => {
                    setMode(m);
                    localStorage.setItem('goielts-speaking-mode', m);
                  }}
                  className={`rounded-md px-2 py-1 font-semibold ${mode === m ? 'bg-ink text-paper' : 'text-ink-soft'}`}
                  title={m === 'exam' ? 'Real exam timing' : 'Extra time, no auto-stop'}
                >
                  {m === 'exam' ? 'Exam timing' : 'Practice'}
                </button>
              ))}
            </div>
          </>
        )}
        <ThemeToggle />
        {writing && (
          <div className={`rounded-lg px-2 py-1 font-mono text-base font-semibold tabular-nums sm:px-3 sm:text-lg ${remaining <= 300 ? 'bg-accent text-white' : 'bg-ink/5'}`}>
            {formatClock(remaining)}
          </div>
        )}
        <button className="btn-primary px-3 sm:px-4" disabled={submit.isPending || !canSubmit} onClick={() => setConfirming(true)}>
          {submit.isPending ? 'Scoring…' : 'Submit'}
        </button>
      </header>

      <div className="grid grid-cols-2 gap-1 border-b border-ink/10 bg-card p-2 md:hidden" role="tablist">
        {(['task', 'answer'] as const).map((p) => (
          <button key={p} role="tab" aria-selected={pane === p} onClick={() => setPane(p)} className={`min-h-[40px] rounded-lg text-sm font-semibold ${pane === p ? 'bg-ink text-paper' : 'text-ink-soft'}`}>
            {p === 'task' ? 'Task' : writing ? `Your answer (${words})` : 'Speak'}
          </button>
        ))}
      </div>

      {submit.isError && (
        <div className="px-4 pt-3">
          <ErrorBox error={submit.error} />
        </div>
      )}

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] md:grid-cols-2">
        <section className={`${pane === 'task' ? 'block' : 'hidden'} min-h-0 overflow-y-auto border-ink/10 bg-card px-4 py-5 sm:px-8 md:block md:border-r`}>
          <div className={`mb-3 text-xs font-semibold uppercase tracking-wider ${writing ? 'text-accent' : 'text-ok'}`}>
            IELTS {writing ? 'Writing' : 'Speaking'} · {task.part}
            {prompt.category && <span className="ml-2 text-ink-faint">· {prompt.category}</span>}
          </div>
          {custom ? (
            <div>
              <label className="label" htmlFor="custom-prompt">
                {writing ? 'Paste the essay question' : 'Type the speaking question'}
              </label>
              <textarea
                id="custom-prompt"
                className="input min-h-[140px] leading-relaxed"
                value={draft.customPrompt}
                onChange={(e) => setDraft((d) => ({ ...d, customPrompt: e.target.value }))}
                placeholder={
                  writing
                    ? 'e.g. Some people think that governments should spend more money on public transport than on roads. To what extent do you agree or disagree?'
                    : 'e.g. Describe a place you visited that you would like to go back to.'
                }
                maxLength={2000}
                autoFocus
              />
              <p className="mt-2 text-xs text-ink-soft">Your question is scored exactly as you type it, so copy it carefully.</p>
              <button className="btn-ghost mt-3 md:hidden" onClick={() => setPane('answer')}>
                Next: answer →
              </button>
            </div>
          ) : (
            <TaskPromptView prompt={{ ...prompt, questions }} minWords={task.minWords} current={multi ? current : undefined} />
          )}
          {!writing && !multi && (
            <div className="mt-5">
              <label className="label" htmlFor="notes">
                Notes (only for you — not scored)
              </label>
              <textarea
                id="notes"
                className="input min-h-[120px]"
                value={draft.notes}
                onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
                placeholder="Jot down 3–4 keywords for each point…"
              />
            </div>
          )}
        </section>

        <section className={`${pane === 'answer' ? 'flex' : 'hidden'} min-h-0 flex-col overflow-y-auto px-3 py-4 sm:px-6 md:flex`}>
          {writing ? (
            <>
              <textarea
                className="min-h-[50vh] w-full flex-1 resize-none rounded-2xl border border-ink/15 bg-card p-4 text-base leading-relaxed shadow-inner focus:border-ink focus:outline-none sm:p-5"
                value={draft.text}
                onChange={(e) => setDraft((d) => ({ ...d, text: e.target.value }))}
                placeholder="Start writing here. Leave an empty line between paragraphs."
                spellCheck={false}
                autoFocus={!custom}
                aria-label="Your answer"
              />
              <WordMeter words={words} min={task.minWords} />
            </>
          ) : multi ? (
            <QuestionsRecorder
              questions={questions}
              answers={draft.answers}
              setAnswer={(i, text) =>
                setDraft((d) => {
                  const answers = [...d.answers];
                  answers[i] = text;
                  return { ...d, answers };
                })
              }
              answerSeconds={(prompt.answerSeconds ?? 35) * (mode === 'practice' ? 2 : 1)}
              strict={mode === 'exam'}
              accent={accent}
              current={current}
              setCurrent={setCurrent}
              onFinished={() => setConfirming(true)}
            />
          ) : (
            <SpeakingRecorder
              prepSeconds={custom ? 15 : prompt.prepSeconds ?? 60}
              speakSeconds={(custom ? prompt.answerSeconds ?? 120 : prompt.speakSeconds ?? 120) * (mode === 'practice' ? 1.5 : 1)}
              strict={mode === 'exam'}
              readAloud={() =>
                speak(
                  custom
                    ? draft.customPrompt
                    : [prompt.text, prompt.bullets?.length ? 'You should say: ' + prompt.bullets.join('. ') : '', prompt.finale ?? ''].join('. '),
                  accent,
                )
              }
              canStart={!custom || draft.customPrompt.trim().length > 5}
              transcript={draft.text}
              onTranscript={(text) => setDraft((d) => ({ ...d, text }))}
              followUps={prompt.followUps ?? []}
            />
          )}
        </section>
      </div>

      {confirming && (
        <div className="fixed inset-0 z-20 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-sm p-6">
            <h2 className="text-xl font-bold">Submit for feedback?</h2>
            <p className="mt-2 text-sm text-ink-soft">
              {words} words{task.minWords && words < task.minWords ? ` — ${task.minWords - words} below the minimum, which lowers your score.` : '.'}
              {multi && draft.answers.filter((a) => a?.trim()).length < questions.length && ' Some questions have no answer yet.'}
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setConfirming(false)}>
                Keep working
              </button>
              <button
                className="btn-primary"
                disabled={!canSubmit}
                onClick={() => {
                  setConfirming(false);
                  submit.mutate();
                }}
              >
                Submit now
              </button>
            </div>
          </div>
        </div>
      )}

      {submit.isPending && (
        <div className="fixed inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-paper/90 backdrop-blur" role="status">
          <span className="h-10 w-10 animate-spin rounded-full border-4 border-ink/15 border-t-accent" />
          <p className="font-display text-xl font-semibold">Scoring your answer…</p>
          <p className="text-sm text-ink-soft">Checking each IELTS criterion. This can take up to 30 seconds.</p>
        </div>
      )}
    </div>
  );
}

function WordMeter({ words, min }: { words: number; min: number }) {
  const pct = min ? Math.min(100, (words / min) * 100) : 100;
  return (
    <div className="mt-3 flex items-center gap-3 text-sm">
      <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10">
        <div className={`h-full rounded-full transition-[width] ${words >= min ? 'bg-ok' : 'bg-warn'}`} style={{ width: `${pct}%` }} />
      </div>
      <span className={`tabular-nums ${words >= min ? 'font-semibold text-ok' : 'text-ink-soft'}`}>
        {words}
        {min ? ` / ${min}` : ''} words
      </span>
    </div>
  );
}

// ------------------------------------------------------------------ speech-to-text

type SR = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((e: { resultIndex: number; results: { isFinal: boolean; 0: { transcript: string } }[] & { length: number } }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
};

function getRecognition(): SR | null {
  const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

const MIC_BLOCKED = 'Microphone is blocked. Allow it in the browser address bar, or type your answer below.';

/** Microphone → live transcript (Web Speech API) + a local recording the learner can play back. */
function useDictation(onFinal: (text: string) => void) {
  const recognition = useRef<SR | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const supported = useMemo(() => !!getRecognition(), []);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;

  const start = async () => {
    setError(null);
    setAudioUrl(null);
    setListening(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      const rec = new MediaRecorder(stream);
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setAudioUrl(URL.createObjectURL(new Blob(chunks, { type: rec.mimeType })));
      };
      rec.start();
      recorder.current = rec;
    } catch {
      setError(MIC_BLOCKED);
    }
    const r = getRecognition();
    if (!r) return;
    r.lang = 'en-GB';
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let live = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) onFinalRef.current(res[0].transcript);
        else live += res[0].transcript;
      }
      setInterim(live);
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed') setError(MIC_BLOCKED);
    };
    r.onend = () => {
      // Chrome stops after a pause; keep listening until we stop it ourselves.
      if (recognition.current === r) {
        try {
          r.start();
        } catch {
          // already running
        }
      }
    };
    recognition.current = r;
    try {
      r.start();
    } catch {
      // ignore
    }
  };

  const stop = () => {
    const r = recognition.current;
    recognition.current = null;
    r?.stop();
    if (recorder.current?.state === 'recording') recorder.current.stop();
    setInterim('');
    setListening(false);
  };

  useEffect(() => () => {
    const r = recognition.current;
    recognition.current = null;
    r?.stop();
    if (recorder.current?.state === 'recording') recorder.current.stop();
  }, []);

  return { start, stop, interim, error, audioUrl, listening, supported, resetAudio: () => setAudioUrl(null) };
}

function Countdown({ seconds, running, onDone }: { seconds: number; running: boolean; onDone: () => void }) {
  const [left, setLeft] = useState(seconds);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => setLeft(seconds), [seconds, running]);
  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [running]);
  useEffect(() => {
    if (running && left <= 0) done.current();
  }, [left, running]);
  return <span className="font-mono text-2xl font-bold tabular-nums">{formatClock(Math.max(0, left))}</span>;
}

// ------------------------------------------------------------------ Part 1 / Part 3: one question at a time

function QuestionsRecorder({
  questions,
  answers,
  setAnswer,
  answerSeconds,
  strict,
  accent,
  current,
  setCurrent,
  onFinished,
}: {
  questions: string[];
  answers: string[];
  setAnswer: (i: number, text: string) => void;
  answerSeconds: number;
  strict: boolean;
  accent: Accent;
  current: number;
  setCurrent: (i: number) => void;
  onFinished: () => void;
}) {
  const [phase, setPhase] = useState<'ready' | 'asking' | 'answering' | 'between'>('ready');
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const dict = useDictation((t) => setAnswer(current, `${answersRef.current[current] ?? ''} ${t}`.trim()));
  const last = current === questions.length - 1;

  const ask = async (i: number) => {
    setCurrent(i);
    setPhase('asking');
    await speak(questions[i], accent);
    setPhase('answering');
    dict.start();
  };

  const finishAnswer = () => {
    dict.stop();
    if (last) {
      setPhase('between');
      onFinished();
    } else if (strict) {
      ask(current + 1);
    } else setPhase('between');
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {phase === 'ready' ? (
        <div className="card p-6 text-center">
          <div className="text-5xl">🗣️</div>
          <h2 className="mt-3 text-xl font-semibold">
            {questions.length} question{questions.length > 1 ? 's' : ''} · about {Math.round(answerSeconds)} seconds each
          </h2>
          <p className="mt-2 text-sm text-ink-soft">
            The examiner reads each question aloud, then your microphone turns on.{' '}
            {strict ? 'In exam timing the next question follows automatically.' : 'In practice mode you move on when you are ready.'}
          </p>
          <button className="btn-primary mt-5" onClick={() => ask(0)}>
            ▶ Start the interview
          </button>
        </div>
      ) : (
        <div className={`card p-5 ${phase === 'answering' ? 'border-accent' : ''}`}>
          <div className="text-xs font-semibold uppercase tracking-wider text-ink-soft">
            Question {current + 1} of {questions.length}
          </div>
          <p className="mt-1 text-lg font-semibold">{questions[current]}</p>
          <div className="mt-4 flex items-center gap-4">
            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
              {phase === 'answering' && <span className="absolute inset-0 animate-ping rounded-full bg-accent/30" />}
              <span className={`relative flex h-12 w-12 items-center justify-center rounded-full text-xl ${phase === 'answering' ? 'bg-accent text-white' : 'bg-ink/10'}`}>
                {phase === 'asking' ? '🔊' : phase === 'answering' ? '🎙️' : '✓'}
              </span>
            </div>
            <div className="flex-1">
              <div className="text-sm text-ink-soft">{phase === 'asking' ? 'The examiner is asking…' : phase === 'answering' ? 'Your answer' : 'Answer saved'}</div>
              {phase === 'answering' && <Countdown key={current} seconds={answerSeconds} running onDone={finishAnswer} />}
            </div>
            {phase === 'answering' && (
              <button className="btn-ghost" onClick={finishAnswer}>
                {last ? 'Finish' : 'Done'}
              </button>
            )}
            {phase === 'between' && !last && (
              <button className="btn-primary" onClick={() => ask(current + 1)}>
                Next question →
              </button>
            )}
            {phase !== 'answering' && phase !== 'asking' && (
              <button className="btn-ghost px-3" onClick={() => speak(questions[current], accent)} title="Hear the question again">
                🔊
              </button>
            )}
          </div>
        </div>
      )}

      {dict.error && <ErrorBox error={new Error(dict.error)} />}

      {phase !== 'ready' && (
        <div>
          <label className="label" htmlFor="answer">
            {dict.supported ? 'Transcript (fix any words the browser misheard)' : 'Type what you said'}
          </label>
          <textarea
            id="answer"
            className="input min-h-[140px] leading-relaxed"
            value={(answers[current] ?? '') + (dict.interim ? ` ${dict.interim}` : '')}
            onChange={(e) => setAnswer(current, e.target.value)}
          />
          {dict.audioUrl && <audio controls src={dict.audioUrl} className="mt-2 w-full" />}
        </div>
      )}

      {phase !== 'ready' && (
        <div className="flex flex-wrap gap-1.5">
          {questions.map((q, i) => (
            <button
              key={q}
              onClick={() => {
                if (phase === 'answering') dict.stop();
                setCurrent(i);
                setPhase('between');
              }}
              className={`h-9 w-9 rounded-lg text-xs font-semibold ${i === current ? 'bg-accent text-white' : answers[i]?.trim() ? 'bg-ink text-paper' : 'border border-ink/20 text-ink-soft'}`}
              aria-label={`Question ${i + 1}${answers[i]?.trim() ? ', answered' : ''}`}
            >
              {i + 1}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------ Part 2 (and "your own question")

function SpeakingRecorder({
  prepSeconds,
  speakSeconds,
  strict,
  readAloud,
  canStart,
  transcript,
  onTranscript,
  followUps,
}: {
  prepSeconds: number;
  speakSeconds: number;
  strict: boolean;
  readAloud: () => Promise<void>;
  canStart: boolean;
  transcript: string;
  onTranscript: (t: string) => void;
  followUps: string[];
}) {
  const [phase, setPhase] = useState<'ready' | 'prep' | 'speak' | 'done'>(transcript ? 'done' : 'ready');
  const textRef = useRef(transcript);
  textRef.current = transcript;
  const dict = useDictation((t) => onTranscript(`${textRef.current} ${t}`.trim()));

  const startPrep = async () => {
    setPhase('prep');
    await readAloud();
  };
  const startSpeaking = () => {
    stopSpeaking();
    setPhase('speak');
    dict.start();
  };
  const stop = () => {
    dict.stop();
    setPhase('done');
  };

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      {phase === 'ready' && (
        <div className="card p-6 text-center">
          <div className="text-5xl">🎤</div>
          <h2 className="mt-3 text-xl font-semibold">Ready?</h2>
          <p className="mt-2 text-sm text-ink-soft">
            The examiner reads the task, then you get {prepSeconds} seconds to prepare and up to {Math.round(speakSeconds / 60)} minutes to speak.
            {dict.supported ? ' Your words appear as you talk.' : ' Your browser can record you but not transcribe — type your answer after speaking.'}
          </p>
          {!canStart && <p className="mt-3 text-sm font-semibold text-accent">First type your question on the left.</p>}
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <button className="btn-primary" disabled={!canStart} onClick={startPrep}>
              Start preparation
            </button>
            <button className="btn-ghost" disabled={!canStart} onClick={startSpeaking}>
              Skip to speaking
            </button>
          </div>
        </div>
      )}

      {(phase === 'prep' || phase === 'speak') && (
        <div className={`card flex items-center gap-4 p-5 ${phase === 'speak' ? 'border-accent' : ''}`}>
          <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
            {phase === 'speak' && <span className="absolute inset-0 animate-ping rounded-full bg-accent/30" />}
            <span className={`relative flex h-14 w-14 items-center justify-center rounded-full text-2xl ${phase === 'speak' ? 'bg-accent text-white' : 'bg-ink/10'}`}>
              {phase === 'speak' ? '🎙️' : '📝'}
            </span>
          </div>
          <div className="flex-1">
            <div className="font-semibold">{phase === 'prep' ? 'Prepare — make notes on the left' : 'Speaking… keep going!'}</div>
            <Countdown key={phase} seconds={phase === 'prep' ? prepSeconds : Math.round(speakSeconds)} running onDone={phase === 'prep' ? startSpeaking : strict ? stop : () => undefined} />
          </div>
          <button className="btn-ghost" onClick={phase === 'prep' ? startSpeaking : stop}>
            {phase === 'prep' ? 'Start now' : 'Finish'}
          </button>
        </div>
      )}

      {dict.error && <ErrorBox error={new Error(dict.error)} />}

      {(phase === 'speak' || phase === 'done') && (
        <div>
          <label className="label" htmlFor="transcript">
            {dict.supported ? 'Transcript (you can fix any words the browser misheard)' : 'Type what you said'}
          </label>
          <textarea
            id="transcript"
            className="input min-h-[200px] leading-relaxed"
            value={transcript + (dict.interim ? ` ${dict.interim}` : '')}
            onChange={(e) => onTranscript(e.target.value)}
            placeholder={dict.supported ? 'Start talking — your words will appear here.' : 'Type your answer here…'}
          />
          <div className="mt-1 text-right text-xs text-ink-soft">{countWords(transcript)} words · a full 2-minute answer is usually 200–300</div>
        </div>
      )}

      {phase === 'done' && (
        <div className="card space-y-3 p-5">
          {dict.audioUrl && (
            <div>
              <div className="mb-1 text-sm font-semibold">Listen back to yourself</div>
              <audio controls src={dict.audioUrl} className="w-full" />
            </div>
          )}
          {followUps.length > 0 && (
            <div>
              <div className="text-sm font-semibold">Part 3 follow-up questions to practise next</div>
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-ink-soft">
                {followUps.map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </div>
          )}
          <button
            className="btn-ghost"
            onClick={() => {
              onTranscript('');
              dict.resetAudio();
              setPhase('ready');
            }}
          >
            ↻ Record again
          </button>
        </div>
      )}
    </div>
  );
}
