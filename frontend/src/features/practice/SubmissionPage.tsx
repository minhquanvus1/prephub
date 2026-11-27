import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { billingApi, practiceApi, tutorApi } from '../../api/endpoints';
import { ApiError } from '../../api/client';
import { ErrorBox, Spinner } from '../../components/Feedback';
import { formatDate, formatDuration } from '../../lib/format';
import { askAssistant } from '../../lib/lookup';
import TaskPromptView from './TaskPrompt';

const bandColor = (b: number | null) => (b === null ? 'text-ink-faint' : b >= 7 ? 'text-ok' : b >= 5.5 ? 'text-warn' : 'text-accent');

export default function SubmissionPage() {
  const id = Number(useParams().id);
  const { data, isPending, isError, error } = useQuery({ queryKey: ['submission', id], queryFn: () => practiceApi.submission(id) });
  const [tab, setTab] = useState<'answer' | 'model' | 'task'>('answer');

  if (isPending) return <Spinner />;
  if (isError) return <ErrorBox error={error} />;
  const { task, feedback: fb } = data;
  const writing = task.skill === 'WRITING';
  const headline = fb.overall === null ? 'Answer submitted' : fb.overall >= 7 ? 'Strong answer!' : fb.overall >= 6 ? 'Solid work — here’s how to push higher' : 'Good start — here’s how to improve';

  return (
    <div className="space-y-8">
      <div>
        <Link to={`/practice/${task.slug}`} className="text-sm text-ink-soft hover:text-ink">
          ← {task.title}
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${fb.source === 'ai' ? 'bg-ok/10 text-ok' : 'bg-warn/15 text-ink'}`}>
            {fb.source === 'ai' ? '🤖 AI examiner feedback' : '⚡ Quick check (rule-based)'}
          </span>
          <span className="text-xs text-ink-soft">{formatDate(data.createdAt)}</span>
        </div>
        <h1 className="mt-2 text-2xl font-bold sm:text-3xl">{headline}</h1>
        {fb.source === 'rules' && (
          <p className="mt-2 max-w-3xl text-sm text-ink-soft">
            This server has no AI key, so the band is estimated from length, vocabulary range, sentence variety and linking words. It can't judge
            ideas or accuracy and is capped at 7.0. Ask the site owner to set <code>ANTHROPIC_API_KEY</code> for full examiner feedback.
          </p>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card flex flex-col items-center justify-center bg-ink p-6 text-paper sm:col-span-2 lg:col-span-1">
          <div className="text-xs uppercase tracking-wider text-paper/70">Estimated band</div>
          <div className="font-display text-6xl font-bold">{fb.overall?.toFixed(1) ?? '—'}</div>
        </div>
        <Stat label="Words" value={data.wordCount.toLocaleString()} hint={task.minWords ? `min ${task.minWords}` : undefined} />
        <Stat label="Time spent" value={formatDuration(data.secondsSpent)} />
        <Stat label="Task" value={`${writing ? 'Writing' : 'Speaking'} ${task.part}`} />
      </div>

      <section className="grid gap-4 md:grid-cols-2">
        {fb.criteria.map((c) => (
          <div key={c.name} className="card animate-rise p-5">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-sans text-sm font-semibold">{c.name}</h3>
              <span className={`font-display text-2xl font-bold ${bandColor(c.band)}`}>{c.band?.toFixed(1) ?? 'n/a'}</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ink/10">
              <div className="h-full rounded-full bg-ink transition-[width] duration-700" style={{ width: `${((c.band ?? 0) / 9) * 100}%` }} />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-soft">{c.comment}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-3 text-lg font-semibold">✅ What worked</h2>
          <ul className="space-y-2 text-sm">
            {fb.strengths.map((s) => (
              <li key={s} className="flex gap-2">
                <span className="text-ok">●</span>
                {s}
              </li>
            ))}
          </ul>
        </div>
        <div className="card p-5">
          <h2 className="mb-3 text-lg font-semibold">🎯 Do this next time</h2>
          <ol className="space-y-2 text-sm">
            {fb.improvements.map((s, i) => (
              <li key={s} className="flex gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-white">{i + 1}</span>
                {s}
              </li>
            ))}
          </ol>
        </div>
      </section>

      {fb.corrections.length > 0 && (
        <section className="card p-5">
          <h2 className="mb-4 text-lg font-semibold">✏️ Sentence corrections</h2>
          <ul className="space-y-4">
            {fb.corrections.map((c, i) => (
              <li key={i} className="text-sm">
                <div className="rounded-lg bg-accent/5 px-3 py-2 text-ink-soft line-through decoration-accent/60">{c.original}</div>
                <div className="mt-1 rounded-lg bg-ok/10 px-3 py-2 font-medium">{c.better}</div>
                {c.why && <div className="mt-1 px-1 text-xs text-ink-soft">{c.why}</div>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {fb.rewrite && (
        <section className="card p-5">
          <h2 className="mb-3 text-lg font-semibold">🌟 Your weakest part, upgraded</h2>
          <p className="whitespace-pre-line leading-relaxed">{fb.rewrite}</p>
        </section>
      )}

      <section className="card overflow-hidden">
        <div className="flex border-b border-ink/10" role="tablist">
          {(
            [
              ['answer', 'Your answer'],
              ['model', 'Model answer'],
              ['task', 'The task'],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              role="tab"
              aria-selected={tab === k}
              onClick={() => setTab(k)}
              className={`flex-1 border-b-2 px-3 py-3 text-sm ${tab === k ? 'border-accent font-semibold' : 'border-transparent text-ink-soft'}`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="p-5">
          {tab === 'answer' && (
            <>
              {fb.corrections.length > 0 && <p className="mb-3 text-xs text-ink-soft">Underlined parts have a suggested fix — hover or tap them.</p>}
              <MarkedAnswer text={data.answerText} corrections={fb.corrections} />
            </>
          )}
          {tab === 'model' && (
            <p className="whitespace-pre-line leading-relaxed">{fb.modelAnswer ?? data.modelAnswer ?? 'No model answer for this task yet.'}</p>
          )}
          {tab === 'task' && <TaskPromptView prompt={data.prompt} minWords={task.minWords} customPrompt={data.customPrompt} />}
        </div>
      </section>

      <TutorReviewCard submissionId={data.id} />

      <div className="flex flex-wrap gap-3">
        <Link to={`/practice/${task.slug}/do`} className="btn-primary">
          ↻ Try this task again
        </Link>
        <button
          className="btn-ghost"
          onClick={() =>
            askAssistant(
              `I got band ${fb.overall?.toFixed(1) ?? '?'} on IELTS ${writing ? 'Writing' : 'Speaking'} ${task.part}. My weakest area: ${
                [...fb.criteria].filter((c) => c.band !== null).sort((a, b) => (a.band ?? 0) - (b.band ?? 0))[0]?.name ?? 'unknown'
              }. Give me 3 exercises to improve it.`,
            )
          }
        >
          💬 Ask the assistant how to improve
        </button>
        <Link to={`/tests?skill=${task.skill}`} className="btn-ghost">
          More {writing ? 'Writing' : 'Speaking'} tasks
        </Link>
      </div>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card p-5">
      <div className="text-xs uppercase tracking-wider text-ink-soft">{label}</div>
      <div className="mt-1 font-display text-2xl font-bold">{value}</div>
      {hint && <div className="text-xs text-ink-faint">{hint}</div>}
    </div>
  );
}

/** The learner's answer with each corrected phrase underlined; the fix shows on hover/tap. */
function MarkedAnswer({ text, corrections }: { text: string; corrections: { original: string; better: string; why: string }[] }) {
  const [open, setOpen] = useState<number | null>(null);
  type Part = { text: string; fix?: number };
  const parts: Part[] = [{ text }];
  corrections.forEach((c, ci) => {
    const needle = c.original.trim();
    if (!needle) return;
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i];
      if (p.fix !== undefined) continue;
      const at = p.text.indexOf(needle);
      if (at < 0) continue;
      parts.splice(i, 1, { text: p.text.slice(0, at) }, { text: needle, fix: ci }, { text: p.text.slice(at + needle.length) });
      break;
    }
  });
  return (
    <p className="whitespace-pre-line leading-relaxed">
      {parts.map((p, i) =>
        p.fix === undefined ? (
          <span key={i}>{p.text}</span>
        ) : (
          <span key={i} className="relative">
            <button
              type="button"
              onClick={() => setOpen(open === p.fix ? null : p.fix!)}
              onMouseEnter={() => setOpen(p.fix!)}
              onMouseLeave={() => setOpen(null)}
              className="rounded bg-accent/10 text-left underline decoration-accent decoration-wavy decoration-2 underline-offset-4"
            >
              {p.text}
            </button>
            {open === p.fix && (
              <span className="absolute left-0 top-full z-10 mt-1 block w-72 rounded-xl border border-ink/10 bg-card p-3 text-sm shadow-xl">
                <span className="block font-semibold text-ok">{corrections[p.fix!].better}</span>
                {corrections[p.fix!].why && <span className="mt-1 block text-xs text-ink-soft">{corrections[p.fix!].why}</span>}
              </span>
            )}
          </span>
        ),
      )}
    </p>
  );
}

/** Human tutor review: request it with a credit, then see the teacher's grades here. */
function TutorReviewCard({ submissionId }: { submissionId: number }) {
  const qc = useQueryClient();
  const review = useQuery({
    queryKey: ['tutor-review', submissionId],
    queryFn: () => tutorApi.get(submissionId).catch((e) => (e instanceof ApiError && e.status === 404 ? null : Promise.reject(e))),
  });
  const ent = useQuery({ queryKey: ['entitlements'], queryFn: billingApi.entitlements });
  const request = useMutation({
    mutationFn: () => tutorApi.request(submissionId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['tutor-review', submissionId] });
      qc.invalidateQueries({ queryKey: ['entitlements'] });
    },
  });
  const r = review.data;
  if (review.isPending) return null;
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center gap-3 border-b border-ink/10 bg-gradient-to-r from-amber-400/15 to-transparent p-5">
        <span className="text-3xl">🧑‍🏫</span>
        <div className="flex-1">
          <h2 className="text-lg font-semibold">Human tutor review</h2>
          <p className="text-sm text-ink-soft">A real IELTS teacher grades this answer and writes personal advice.</p>
        </div>
      </div>
      <div className="p-5">
        {!r ? (
          ent.data && ent.data.tutorCredits > 0 ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm">You have {ent.data.tutorCredits} credit{ent.data.tutorCredits > 1 ? 's' : ''}.</span>
              <button className="btn-primary" disabled={request.isPending} onClick={() => request.mutate()}>
                Ask a tutor to grade this (1 credit)
              </button>
            </div>
          ) : (
            <Link to="/premium" className="btn-primary">
              Get a tutor review →
            </Link>
          )
        ) : r.status !== 'DONE' ? (
          <p className="text-sm">⏳ {r.status === 'REQUESTED' ? 'Waiting for a tutor' : 'A tutor is grading your answer'} — usually within 48 hours.</p>
        ) : (
          <div className="space-y-4">
            <div className="flex items-baseline gap-3">
              <span className="font-display text-4xl font-bold text-accent">{r.band?.toFixed(1)}</span>
              <span className="text-sm text-ink-soft">graded by {r.tutorName ?? 'your tutor'}</span>
            </div>
            {r.criteria && (
              <ul className="grid gap-3 sm:grid-cols-2">
                {r.criteria.map((c) => (
                  <li key={c.name} className="rounded-xl bg-paper-deep p-3 text-sm">
                    <div className="flex justify-between font-semibold">
                      {c.name} <span>{c.band?.toFixed(1)}</span>
                    </div>
                    {c.comment && <p className="mt-1 text-ink-soft">{c.comment}</p>}
                  </li>
                ))}
              </ul>
            )}
            {r.comments && <p className="whitespace-pre-line leading-relaxed">{r.comments}</p>}
          </div>
        )}
        {request.isError && <div className="mt-3"><ErrorBox error={request.error} /></div>}
      </div>
    </section>
  );
}
