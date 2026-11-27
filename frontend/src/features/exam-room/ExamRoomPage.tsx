import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { attemptApi } from '../../api/endpoints';
import type { AttemptView } from '../../api/schemas';
import { ErrorBox, Html, Spinner } from '../../components/Feedback';
import { formatClock } from '../../lib/format';
import { ThemeToggle } from '../../lib/theme';
import AudioPlayer from './AudioPlayer';
import Highlighter from './Highlighter';
import ListeningPlayer from './ListeningPlayer';
import QuestionBlock from './QuestionBlock';
import { useAnswers, type SaveState } from './useAnswers';
import { useCountdown } from './useCountdown';

export default function ExamRoomPage() {
  const attemptId = Number(useParams().id);
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['attempt', attemptId],
    queryFn: () => attemptApi.get(attemptId),
    staleTime: Infinity, // the room owns the answer state; don't refetch under it
  });

  if (isPending) return <Spinner label="Loading your test…" />;
  if (isError)
    return (
      <div className="mx-auto max-w-lg py-16">
        <ErrorBox error={error} />
      </div>
    );
  if (data.status !== 'IN_PROGRESS') return <Navigate to={`/attempts/${attemptId}/result`} replace />;
  return <ExamRoom attempt={data} />;
}

function ExamRoom({ attempt }: { attempt: AttemptView }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { entries, update, flush, saveState } = useAnswers(attempt.id, attempt.answers);
  const [sectionIndex, setSectionIndex] = useState(0);
  const [confirming, setConfirming] = useState(false);
  // Phones show one pane at a time; tablets and up show passage and questions side by side.
  const [mobilePane, setMobilePane] = useState<'passage' | 'questions'>('passage');
  const remaining = useCountdown(attempt.expiresAt, attempt.serverNow);
  const { split, startDrag, containerRef } = useSplit();
  const [fontStep, setFontStep] = useState(() => Number(localStorage.getItem('goielts-font') ?? 0) || 0);
  useEffect(() => {
    try {
      localStorage.setItem('goielts-font', String(fontStep));
    } catch {
      // ignore
    }
  }, [fontStep]);

  const allQuestions = useMemo(
    () =>
      attempt.sections.flatMap((s, si) =>
        s.groups.flatMap((g) => g.questions.map((q) => ({ id: q.id, number: q.number, sectionIndex: si }))),
      ),
    [attempt.sections],
  );
  const answeredCount = allQuestions.filter((q) => (entries[q.id]?.answer.length ?? 0) > 0).length;

  const submit = useMutation({
    mutationFn: async () => {
      await flush().catch(() => undefined); // submit anyway: the server grades whatever was saved
      return attemptApi.submit(attempt.id);
    },
    onSuccess: (view) => {
      queryClient.setQueryData(['attempt', attempt.id], view);
      queryClient.invalidateQueries({ queryKey: ['history'] });
      queryClient.invalidateQueries({ queryKey: ['stats'] });
      queryClient.invalidateQueries({ queryKey: ['insights'] });
      navigate(`/attempts/${attempt.id}/result`, { replace: true });
    },
  });

  // Time's up: submit automatically.
  useEffect(() => {
    if (remaining === 0 && submit.isIdle) submit.mutate();
  }, [remaining, submit]);

  const goToSection = (index: number) => {
    flush().catch(() => undefined);
    setSectionIndex(index);
  };

  const jumpTo = (questionId: number, index: number) => {
    if (index !== sectionIndex) goToSection(index);
    setMobilePane('questions');
    requestAnimationFrame(() => document.getElementById(`q-${questionId}`)?.scrollIntoView({ behavior: 'smooth' }));
  };

  const section = attempt.sections[sectionIndex];
  // Reading: passage on the left, questions on the right (like computer-delivered IELTS).
  // Listening: the player sits above the questions, full width.
  const hasPassage = !!section.passageHtml;
  const listening = !!section.audioUrl || !!section.audioScript;
  const strict = attempt.mode === 'FULL';
  const lowTime = remaining !== null && remaining <= 300;

  return (
    <div className="flex h-[100dvh] flex-col bg-paper">
      {/* Top bar */}
      <header className="flex items-center gap-2 border-b border-ink/10 bg-card px-3 py-2 sm:gap-4 sm:px-4 sm:py-3">
        <Link to={`/tests/${attempt.exam.slug}`} className="text-sm text-ink-soft hover:text-ink" title="Leave (progress is saved)">
          ✕
        </Link>
        <div className="min-w-0 flex-1">
          <div className="truncate font-display text-sm font-semibold sm:text-base">{attempt.exam.title}</div>
          <SaveIndicator state={saveState} />
        </div>
        <div className="hidden items-center rounded-lg border border-ink/10 sm:flex" role="group" aria-label="Text size">
          <button className="px-2 py-1 text-xs text-ink-soft hover:text-ink disabled:opacity-30" disabled={fontStep <= -1} onClick={() => setFontStep((f) => f - 1)} aria-label="Smaller text">
            A−
          </button>
          <button className="px-2 py-1 text-sm font-semibold text-ink-soft hover:text-ink disabled:opacity-30" disabled={fontStep >= 3} onClick={() => setFontStep((f) => f + 1)} aria-label="Larger text">
            A+
          </button>
        </div>
        <ThemeToggle />
        {remaining !== null && (
          <div
            className={`rounded-lg px-2 py-1 font-mono text-base font-semibold tabular-nums sm:px-3 sm:py-1.5 sm:text-lg ${
              lowTime ? 'bg-accent text-white' : 'bg-ink/5'
            }`}
            aria-live={lowTime ? 'polite' : 'off'}
          >
            {formatClock(remaining)}
          </div>
        )}
        <button className="btn-primary px-3 sm:px-4" onClick={() => setConfirming(true)} disabled={submit.isPending}>
          {submit.isPending ? 'Submitting…' : 'Submit'}
        </button>
      </header>

      {/* Section tabs */}
      {attempt.sections.length > 1 && (
        <nav className="flex gap-1 overflow-x-auto border-b border-ink/10 bg-card px-3 sm:px-4">
          {attempt.sections.map((s, i) => (
            <button
              key={s.id}
              onClick={() => goToSection(i)}
              className={`shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm ${
                i === sectionIndex ? 'border-accent font-semibold text-ink' : 'border-transparent text-ink-soft hover:text-ink'
              }`}
            >
              {s.title}
            </button>
          ))}
        </nav>
      )}

      {submit.isError && (
        <div className="px-4 pt-3">
          <ErrorBox error={submit.error} />
        </div>
      )}

      {/* Phone-only switch between passage and questions */}
      {hasPassage && (
        <div className="grid grid-cols-2 gap-1 border-b border-ink/10 bg-card p-2 md:hidden" role="tablist">
          {(['passage', 'questions'] as const).map((pane) => (
            <button
              key={pane}
              role="tab"
              aria-selected={mobilePane === pane}
              onClick={() => setMobilePane(pane)}
              className={`min-h-[40px] rounded-lg text-sm font-semibold ${mobilePane === pane ? 'bg-ink text-paper' : 'text-ink-soft'}`}
            >
              {pane === 'passage' ? 'Passage' : `Questions (${answeredCount}/${allQuestions.length})`}
            </button>
          ))}
        </div>
      )}

      {/* Body */}
      <div
        ref={containerRef}
        className="relative flex min-h-0 flex-1"
        style={{ ['--exam-font' as string]: `${1 + fontStep * 0.0625}rem` }}
      >
        {hasPassage && (
          <section
            className={`${mobilePane === 'passage' ? 'block' : 'hidden'} w-full min-h-0 overflow-y-auto bg-card px-4 py-5 sm:px-8 md:block md:w-[var(--split)] md:shrink-0`}
            style={{ ['--split' as string]: `${split}%` }}
            aria-label="Reading passage"
          >
            <p className="mb-4 rounded-lg bg-paper-deep px-3 py-2 text-xs text-ink-soft">
              ✍️ Select any words to highlight them{strict ? '' : ' or look them up'}. Click a highlight to remove it.
            </p>
            <Highlighter
              key={section.id}
              storeKey={`${attempt.id}:${section.id}`}
              html={section.passageHtml ?? ''}
              className="prose-exam exam-text mx-auto max-w-prose"
              allowLookup={!strict}
            />
          </section>
        )}

        {hasPassage && (
          <div
            className="group relative hidden w-2 shrink-0 cursor-col-resize bg-ink/5 hover:bg-accent/30 md:block"
            onPointerDown={startDrag}
            role="separator"
            aria-orientation="vertical"
            aria-label="Drag to resize passage and questions"
          >
            <span className="absolute left-1/2 top-1/2 flex h-10 w-4 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-ink/15 bg-card text-[10px] text-ink-faint shadow group-hover:text-accent">
              ⋮
            </span>
          </div>
        )}

        <section
          className={`${!hasPassage || mobilePane === 'questions' ? 'block' : 'hidden'} min-h-0 min-w-0 flex-1 overflow-y-auto px-3 py-5 sm:px-6 md:block`}
          aria-label="Questions"
        >
          <div className={`mx-auto space-y-8 exam-text ${hasPassage ? 'max-w-2xl' : 'max-w-3xl'}`}>
            {listening && (
              <div className="sticky top-0 z-10 -mx-1 pb-2 pt-1">
                {section.audioUrl ? (
                  <AudioPlayer key={section.id} src={section.audioUrl} strict={strict} />
                ) : (
                  <ListeningPlayer key={section.id} sectionKey={section.id} script={section.audioScript ?? ''} strict={strict} />
                )}
              </div>
            )}
            {section.instructions && <p className="rounded-lg border-l-4 border-accent bg-accent/5 px-4 py-3 text-sm">{section.instructions}</p>}
            {section.groups.map((group) => (
              <div key={group.id}>
                {group.instructions && <h3 className="mb-3 font-sans text-sm font-semibold">{group.instructions}</h3>}
                <Html html={group.sharedContentHtml} className="prose-exam mb-3" />
                <div className="space-y-2">
                  {group.questions.map((q) => (
                    <QuestionBlock key={q.id} question={q} entry={entries[q.id]} onChange={(patch) => update(q.id, patch)} />
                  ))}
                </div>
              </div>
            ))}
            {sectionIndex + 1 < attempt.sections.length && (
              <button className="btn-ghost w-full" onClick={() => goToSection(sectionIndex + 1)}>
                Next: {attempt.sections[sectionIndex + 1].title} →
              </button>
            )}
          </div>
        </section>
      </div>

      {/* Question palette */}
      <footer className="border-t border-ink/10 bg-card px-3 py-2 sm:px-4 sm:py-3">
        <div className="flex items-center gap-3 sm:gap-4">
          <span className="shrink-0 text-sm text-ink-soft">
            {answeredCount}/{allQuestions.length}
            <span className="hidden sm:inline"> answered</span>
          </span>
          {/* One scrollable row on phones (40 questions would otherwise fill the screen); wraps on larger screens */}
          <div className="flex gap-1.5 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible md:pb-0">
            {allQuestions.map((q, i) => {
              const newPart = attempt.sections.length > 1 && (i === 0 || allQuestions[i - 1].sectionIndex !== q.sectionIndex);
              const e = entries[q.id];
              const answered = (e?.answer.length ?? 0) > 0;
              return (
                <span key={q.id} className="flex shrink-0 items-center gap-1.5">
                {newPart && (
                  <button
                    onClick={() => goToSection(q.sectionIndex)}
                    className={`ml-1 shrink-0 whitespace-nowrap text-xs font-semibold ${q.sectionIndex === sectionIndex ? 'text-accent' : 'text-ink-soft'}`}
                  >
                    {attempt.sections[q.sectionIndex].title}
                  </button>
                )}
                <button
                  onClick={() => jumpTo(q.id, q.sectionIndex)}
                  className={`h-9 w-9 shrink-0 rounded-md text-xs font-semibold transition md:h-8 md:w-8 ${
                    answered ? 'bg-ink text-paper' : 'border border-ink/20 bg-card text-ink-soft hover:border-ink'
                  } ${e?.flagged ? 'ring-2 ring-warn ring-offset-1' : ''}`}
                  aria-label={`Question ${q.number}${answered ? ', answered' : ''}${e?.flagged ? ', flagged' : ''}`}
                >
                  {q.number}
                </button>
                </span>
              );
            })}
          </div>
        </div>
      </footer>

      {confirming && (
        <div className="fixed inset-0 z-10 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true">
          <div className="card w-full max-w-sm p-6">
            <h2 className="text-xl font-bold">Submit your test?</h2>
            <p className="mt-2 text-sm text-ink-soft">
              {allQuestions.length - answeredCount > 0
                ? `You have ${allQuestions.length - answeredCount} unanswered question(s).`
                : 'All questions are answered.'}{' '}
              You can't change answers after submitting.
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button className="btn-ghost" onClick={() => setConfirming(false)}>
                Keep working
              </button>
              <button
                className="btn-primary"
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
    </div>
  );
}

function SaveIndicator({ state }: { state: SaveState }) {
  const text = { saved: 'All answers saved', saving: 'Saving…', error: 'Not saved — retrying' }[state];
  const color = { saved: 'text-ok', saving: 'text-ink-faint', error: 'text-accent' }[state];
  return <div className={`text-xs ${color}`}>{text}</div>;
}

/** Draggable divider between passage and questions; the width is remembered on this device. */
function useSplit() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [split, setSplit] = useState(() => {
    const saved = Number(localStorage.getItem('goielts-split'));
    return saved >= 25 && saved <= 75 ? saved : 50;
  });
  const startDrag = (e: React.PointerEvent) => {
    e.preventDefault();
    const box = containerRef.current?.getBoundingClientRect();
    if (!box) return;
    const move = (ev: PointerEvent) => {
      const pct = ((ev.clientX - box.left) / box.width) * 100;
      setSplit(Math.round(Math.min(75, Math.max(25, pct))));
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.body.style.userSelect = '';
      setSplit((v) => {
        try {
          localStorage.setItem('goielts-split', String(v));
        } catch {
          // ignore
        }
        return v;
      });
    };
    document.body.style.userSelect = 'none';
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };
  return { split, startDrag, containerRef };
}
