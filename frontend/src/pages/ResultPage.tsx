import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { attemptApi } from '../api/endpoints';
import type { ReviewItem } from '../api/schemas';
import { ErrorBox, Html, Spinner } from '../components/Feedback';
import { formatDuration, formatScore, percent, questionTypeLabel } from '../lib/format';

type Filter = 'ALL' | 'WRONG' | 'SKIPPED';

export default function ResultPage() {
  const attemptId = Number(useParams().id);
  const [filter, setFilter] = useState<Filter>('ALL');
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['attempt', attemptId],
    queryFn: () => attemptApi.get(attemptId),
  });

  if (isPending) return <Spinner />;
  if (isError) return <ErrorBox error={error} />;
  if (data.status === 'IN_PROGRESS' || !data.result) return <Navigate to={`/attempts/${attemptId}`} replace />;

  const { exam, result } = data;
  const accuracy = percent(result.correctCount, result.totalCount);
  const wrong = result.totalCount - result.correctCount - result.skippedCount;
  const review = result.review.filter((r) => filter === 'ALL' || r.outcome === filter);

  return (
    <div className="space-y-8">
      <div>
        <Link to={`/tests/${exam.slug}`} className="text-sm text-ink-soft hover:text-ink">
          ← {exam.title}
        </Link>
        <h1 className="mt-2 text-3xl font-bold">Your result</h1>
        {data.status === 'EXPIRED' && <p className="mt-1 text-sm text-accent">Time ran out — your saved answers were graded.</p>}
      </div>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat
          label={exam.examType === 'IELTS' ? 'Estimated band' : 'Estimated score'}
          value={formatScore(exam.examType, result.scaledScore)}
          big
        />
        <Stat label="Correct" value={`${result.correctCount}/${result.totalCount}`} hint={`${accuracy}% accuracy`} />
        <Stat label="Wrong · Skipped" value={`${wrong} · ${result.skippedCount}`} />
        <Stat label="Time spent" value={formatDuration(result.timeSpentSeconds)} />
      </section>

      <section className="card p-5">
        <h2 className="mb-4 text-lg font-semibold">Accuracy by question type</h2>
        <div className="space-y-3">
          {result.byType.map((t) => {
            const p = percent(t.correct, t.total);
            return (
              <div key={t.type} className="flex items-center gap-4 text-sm">
                <span className="w-28 shrink-0 text-xs sm:w-36 sm:text-sm">{questionTypeLabel[t.type]}</span>
                <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-ink/10">
                  <div className={`h-full ${p >= 70 ? 'bg-ok' : p >= 40 ? 'bg-warn' : 'bg-accent'}`} style={{ width: `${p}%` }} />
                </div>
                <span className="w-20 shrink-0 text-right text-xs tabular-nums text-ink-soft sm:w-24 sm:text-sm">
                  {t.correct}/{t.total} ({p}%)
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h2 className="mr-4 text-xl font-semibold">Answer review</h2>
          {(['ALL', 'WRONG', 'SKIPPED'] as const).map((f) => (
            <button key={f} className={filter === f ? 'chip-on' : 'chip-off'} onClick={() => setFilter(f)}>
              {f === 'ALL' ? 'All' : f === 'WRONG' ? `Wrong (${wrong})` : `Skipped (${result.skippedCount})`}
            </button>
          ))}
        </div>
        <ul className="space-y-3">
          {review.map((item) => (
            <ReviewRow key={item.questionId} item={item} />
          ))}
          {review.length === 0 && <li className="py-8 text-center text-ink-soft">Nothing here. Nice work!</li>}
        </ul>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link to={`/tests/${exam.slug}`} className="btn-primary">
          Try again
        </Link>
        <Link to="/" className="btn-ghost">
          More tests
        </Link>
      </div>
    </div>
  );
}

function Stat({ label, value, hint, big }: { label: string; value: string; hint?: string; big?: boolean }) {
  return (
    <div className={`card p-4 sm:p-5 ${big ? 'col-span-2 bg-ink text-paper sm:col-span-1' : ''}`}>
      <div className={`text-xs font-semibold uppercase tracking-wider ${big ? 'text-paper/70' : 'text-ink-faint'}`}>{label}</div>
      <div className={`mt-1 font-display font-bold ${big ? 'text-4xl' : 'text-xl sm:text-2xl'}`}>{value}</div>
      {hint && <div className="mt-1 text-sm text-ink-soft">{hint}</div>}
    </div>
  );
}

function ReviewRow({ item }: { item: ReviewItem }) {
  const [open, setOpen] = useState(item.outcome !== 'CORRECT');
  const badge = {
    CORRECT: 'bg-ok/15 text-ok',
    WRONG: 'bg-accent/15 text-accent-dark',
    SKIPPED: 'bg-ink/10 text-ink-soft',
  }[item.outcome];
  const correctText = item.type === 'FILL_BLANK' ? item.correctAnswer.join(' / ') : item.correctAnswer.join(', ');

  return (
    <li className="card">
      <button className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left sm:px-5" onClick={() => setOpen(!open)} aria-expanded={open}>
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-ink text-xs font-semibold text-paper">
          {item.number}
        </span>
        <span className="min-w-0 flex-1 text-sm">
          Your answer: <b>{item.given.length ? item.given.join(', ') : '—'}</b>
          <span className="mx-2 text-ink-faint">·</span>
          Correct: <b className="text-ok">{correctText}</b>
        </span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge}`}>{item.outcome.toLowerCase()}</span>
      </button>
      {open && item.explanationHtml && (
        <div className="border-t border-ink/10 px-5 py-3 text-sm leading-relaxed text-ink-soft">
          <Html html={item.explanationHtml} />
        </div>
      )}
    </li>
  );
}
