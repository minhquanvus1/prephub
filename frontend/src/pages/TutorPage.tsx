import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { tutorApi } from '../api/endpoints';
import type { TutorQueueItem } from '../api/schemas';
import { ErrorBox, Spinner } from '../components/Feedback';
import { formatDate } from '../lib/format';
import { usePageMeta } from '../lib/usePageMeta';

const CRITERIA = {
  WRITING: ['Task Achievement / Response', 'Coherence and Cohesion', 'Lexical Resource', 'Grammatical Range and Accuracy'],
  SPEAKING: ['Fluency and Coherence', 'Lexical Resource', 'Grammatical Range and Accuracy', 'Pronunciation'],
} as const;

const half = (n: number) => Math.round(n * 2) / 2;

/** Tutors' workspace: take a request from the queue, grade each criterion, write advice. */
export default function TutorPage() {
  usePageMeta('Tutor workspace');
  const qc = useQueryClient();
  const queue = useQuery({ queryKey: ['tutor-queue'], queryFn: tutorApi.queue, refetchInterval: 30_000 });
  const stats = useQuery({ queryKey: ['tutor-stats'], queryFn: tutorApi.stats });
  const claim = useMutation({ mutationFn: tutorApi.claim, onSuccess: () => qc.invalidateQueries({ queryKey: ['tutor-queue'] }) });
  const [open, setOpen] = useState<number | null>(null);

  if (queue.isPending) return <Spinner />;
  if (queue.isError) return <ErrorBox error={queue.error} />;
  const mine = queue.data.filter((r) => r.mine);
  const waiting = queue.data.filter((r) => r.status === 'REQUESTED');

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">Tutor workspace</h1>
          <p className="text-ink-soft">Grade Writing and Speaking answers learners have paid for. Aim to finish within 48 hours.</p>
        </div>
        {stats.data && (
          <div className="flex gap-3 text-center text-sm">
            {[
              ['Waiting', stats.data.waiting],
              ['Done this month', stats.data.doneThisMonth],
              ['Done in total', stats.data.done],
            ].map(([k, v]) => (
              <div key={k} className="card px-4 py-2">
                <div className="font-display text-2xl font-bold">{v ?? 0}</div>
                <div className="text-xs text-ink-soft">{k}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {claim.isError && <ErrorBox error={claim.error} />}

      <section>
        <h2 className="mb-3 text-lg font-semibold">In progress ({mine.length})</h2>
        {mine.length === 0 ? (
          <p className="text-sm text-ink-soft">Take a request from the queue below.</p>
        ) : (
          <div className="space-y-3">
            {mine.map((r) =>
              open === r.id ? (
                <GradeForm key={r.id} item={r} onDone={() => (setOpen(null), qc.invalidateQueries({ queryKey: ['tutor-queue'] }), qc.invalidateQueries({ queryKey: ['tutor-stats'] }))} />
              ) : (
                <div key={r.id} className="card flex items-center gap-3 p-4">
                  <div className="flex-1">
                    <div className="font-semibold">{r.taskTitle}</div>
                    <div className="text-xs text-ink-soft">
                      {r.skill.toLowerCase()} · {r.words} words · requested {formatDate(r.createdAt)}
                    </div>
                  </div>
                  <button className="btn-primary" onClick={() => setOpen(r.id)}>
                    Grade
                  </button>
                </div>
              ),
            )}
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Queue ({waiting.length})</h2>
        {waiting.length === 0 ? (
          <p className="card p-6 text-center text-sm text-ink-soft">No requests waiting. 🎉</p>
        ) : (
          <ul className="card divide-y divide-ink/10">
            {waiting.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 p-4">
                <span className="text-2xl">{r.skill === 'WRITING' ? '✍️' : '🎤'}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{r.taskTitle}</div>
                  <div className="text-xs text-ink-soft">
                    {r.part} · {r.words} words · {formatDate(r.createdAt)}
                  </div>
                </div>
                <button className="btn-ghost" disabled={claim.isPending} onClick={() => claim.mutate(r.id)}>
                  Take it
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function GradeForm({ item, onDone }: { item: TutorQueueItem; onDone: () => void }) {
  const names = CRITERIA[item.skill === 'SPEAKING' ? 'SPEAKING' : 'WRITING'];
  const [rows, setRows] = useState(names.map((name) => ({ name, band: 6, comment: '' })));
  const [comments, setComments] = useState('');
  const overall = half(rows.reduce((s, r) => s + r.band, 0) / rows.length);
  const send = useMutation({ mutationFn: () => tutorApi.grade(item.id, overall, rows, comments), onSuccess: onDone });

  return (
    <div className="card grid gap-5 p-5 lg:grid-cols-2">
      <div className="min-w-0 space-y-3">
        <div className="text-xs font-semibold uppercase tracking-wider text-accent">
          {item.skill} · {item.part}
        </div>
        <h3 className="font-semibold">{item.taskTitle}</h3>
        <p className="whitespace-pre-line rounded-xl bg-paper-deep p-3 text-sm">{item.customPrompt ?? item.prompt}</p>
        <div className="max-h-[50vh] overflow-y-auto whitespace-pre-line rounded-xl border border-ink/10 p-4 text-sm leading-relaxed">{item.answer}</div>
        <div className="text-xs text-ink-soft">{item.words} words</div>
      </div>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          send.mutate();
        }}
      >
        {rows.map((r, i) => (
          <div key={r.name}>
            <div className="flex items-center justify-between text-sm">
              <label className="font-medium" htmlFor={`band-${i}`}>
                {r.name}
              </label>
              <b className="font-display text-lg">{r.band.toFixed(1)}</b>
            </div>
            <input
              id={`band-${i}`}
              type="range"
              min={0}
              max={9}
              step={0.5}
              value={r.band}
              onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, band: Number(e.target.value) } : y)))}
              className="w-full accent-accent"
            />
            <input
              className="input mt-1"
              placeholder="Comment for this criterion"
              value={r.comment}
              onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, comment: e.target.value } : y)))}
              maxLength={1000}
            />
          </div>
        ))}
        <div>
          <label className="label" htmlFor="advice">
            Overall advice for the learner
          </label>
          <textarea id="advice" className="input min-h-[120px]" value={comments} onChange={(e) => setComments(e.target.value)} required maxLength={5000} />
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm">
            Overall band: <b className="font-display text-2xl">{overall.toFixed(1)}</b>
          </span>
          <button className="btn-primary" disabled={send.isPending || !comments.trim()}>
            {send.isPending ? 'Sending…' : 'Send to learner'}
          </button>
        </div>
        {send.isError && <ErrorBox error={send.error} />}
      </form>
    </div>
  );
}
