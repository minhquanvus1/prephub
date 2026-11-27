import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { adminApi, billingApi, forumApi, storyApi, tutorApi } from '../api/endpoints';
import type { AdminExamRow } from '../api/schemas';
import { ErrorBox, Spinner } from '../components/Feedback';
import { formatDate } from '../lib/format';
import { usePageMeta } from '../lib/usePageMeta';

const EXAMPLE = {
  slug: 'toeic-part5-example',
  title: 'TOEIC Part 5 — Example import',
  examType: 'TOEIC',
  skill: 'READING',
  durationMinutes: 5,
  description: 'Two sample questions showing the import format.',
  tags: ['part-5', 'example'],
  sections: [
    {
      title: 'Part 5: Incomplete Sentences',
      instructions: 'Choose the best answer to complete the sentence.',
      groups: [
        {
          instructions: 'Questions 1–2',
          questions: [
            {
              number: 1,
              type: 'SINGLE_CHOICE',
              promptHtml: 'The report must be submitted ------- Friday.',
              options: [
                { key: 'A', text: 'by' },
                { key: 'B', text: 'until' },
                { key: 'C', text: 'since' },
                { key: 'D', text: 'among' },
              ],
              correctAnswer: ['A'],
              explanationHtml: '<b>By</b> marks a deadline.',
            },
            {
              number: 2,
              type: 'FILL_BLANK',
              promptHtml: 'Write the past tense of <i>go</i>: ________',
              correctAnswer: ['went'],
              explanationHtml: '<i>go → went</i>',
            },
          ],
        },
      ],
    },
  ],
};

export default function AdminPage() {
  usePageMeta('Admin');
  const queryClient = useQueryClient();
  const [json, setJson] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const exams = useQuery({ queryKey: ['admin', 'exams'], queryFn: adminApi.list });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'exams'] });
    queryClient.invalidateQueries({ queryKey: ['exams'] }); // public library
  };

  const importExam = useMutation({
    mutationFn: (exam: unknown) => adminApi.importExam(exam),
    onSuccess: (summary) => {
      setMessage(`Imported “${summary.title}” as a draft. Publish it below when it's ready.`);
      setJson('');
      refresh();
    },
  });

  const toggle = useMutation({
    mutationFn: (row: AdminExamRow) => (row.status === 'PUBLISHED' ? adminApi.unpublish(row.id) : adminApi.publish(row.id)),
    onSuccess: refresh,
  });

  const onImport = () => {
    setMessage(null);
    setParseError(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(json);
    } catch (e) {
      setParseError(`That isn't valid JSON: ${(e as Error).message}`);
      return;
    }
    importExam.mutate(parsed);
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold sm:text-3xl">Admin</h1>
        <p className="mt-1 text-sm text-ink-soft">Import tests, then publish them to the public library.</p>
      </div>

      <ForumModeration />
      <StoryModeration />
      <PaymentsAdmin />
      <TutorsAdmin />

      <section className="card p-4 sm:p-6">
        <h2 className="text-lg font-semibold">Import a test</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Paste one test as JSON. The server checks it fully before saving; it starts as a draft. Use only content you
          wrote or have a license for.
        </p>
        <textarea
          className="input mt-4 min-h-[220px] font-mono text-xs sm:text-sm"
          value={json}
          onChange={(e) => setJson(e.target.value)}
          placeholder='{ "slug": "my-test", "title": "…", "examType": "IELTS", … }'
          spellCheck={false}
          aria-label="Test JSON"
        />
        {parseError && (
          <div className="mt-3">
            <ErrorBox error={new Error(parseError)} />
          </div>
        )}
        {importExam.isError && (
          <div className="mt-3">
            <ErrorBox error={importExam.error} />
          </div>
        )}
        {message && <p className="mt-3 text-sm font-medium text-ok">{message}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="btn-primary" onClick={onImport} disabled={!json.trim() || importExam.isPending}>
            {importExam.isPending ? 'Importing…' : 'Validate and import'}
          </button>
          <button className="btn-ghost" onClick={() => setJson(JSON.stringify(EXAMPLE, null, 2))}>
            Load an example
          </button>
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">All tests</h2>
        {toggle.isError && (
          <div className="mb-3">
            <ErrorBox error={toggle.error} />
          </div>
        )}
        {exams.isPending ? (
          <Spinner />
        ) : exams.isError ? (
          <ErrorBox error={exams.error} />
        ) : exams.data.length === 0 ? (
          <p className="card p-8 text-center text-ink-soft">No tests yet. Import one above.</p>
        ) : (
          <div className="card overflow-hidden">
            {/* Phones: cards */}
            <ul className="divide-y divide-ink/10 sm:hidden">
              {exams.data.map((row) => (
                <li key={row.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium leading-snug">{row.title}</div>
                      <div className="mt-1 text-xs text-ink-soft">
                        {row.examType} · {row.skill.toLowerCase()} · {row.questionCount} questions · {row.attemptCount} attempts
                      </div>
                    </div>
                    <StatusBadge status={row.status} />
                  </div>
                  <RowActions row={row} onToggle={() => toggle.mutate(row)} busy={toggle.isPending} />
                </li>
              ))}
            </ul>
            {/* Tablets and up: table */}
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-sm">
                <thead className="border-b border-ink/10 text-left text-xs uppercase tracking-wider text-ink-faint">
                  <tr>
                    <th className="px-5 py-3">Test</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Questions</th>
                    <th className="px-5 py-3 text-right">Attempts</th>
                    <th className="px-5 py-3">Added</th>
                    <th className="px-5 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink/10">
                  {exams.data.map((row) => (
                    <tr key={row.id}>
                      <td className="px-5 py-3">
                        <div className="font-medium">{row.title}</div>
                        <div className="text-xs text-ink-faint">
                          {row.examType} · {row.skill.toLowerCase()} · {row.slug}
                        </div>
                      </td>
                      <td className="px-5 py-3">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="px-5 py-3 text-right tabular-nums">{row.questionCount}</td>
                      <td className="px-5 py-3 text-right tabular-nums">{row.attemptCount.toLocaleString()}</td>
                      <td className="whitespace-nowrap px-5 py-3 text-ink-soft">{formatDate(row.createdAt)}</td>
                      <td className="px-5 py-3">
                        <RowActions row={row} onToggle={() => toggle.mutate(row)} busy={toggle.isPending} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function StatusBadge({ status }: { status: AdminExamRow['status'] }) {
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        status === 'PUBLISHED' ? 'bg-ok/15 text-ok' : 'bg-ink/10 text-ink-soft'
      }`}
    >
      {status === 'PUBLISHED' ? 'Published' : 'Draft'}
    </span>
  );
}

function RowActions({ row, onToggle, busy }: { row: AdminExamRow; onToggle: () => void; busy: boolean }) {
  return (
    <div className="mt-3 flex flex-wrap justify-end gap-2 sm:mt-0">
      {row.status === 'PUBLISHED' && (
        <Link to={`/tests/${row.slug}`} className="btn-ghost">
          View
        </Link>
      )}
      <button className={row.status === 'PUBLISHED' ? 'btn-ghost' : 'btn-primary'} onClick={onToggle} disabled={busy}>
        {row.status === 'PUBLISHED' ? 'Unpublish' : 'Publish'}
      </button>
    </div>
  );
}

/** Approve or reject learner success stories before they appear on the site. */
function StoryModeration() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['stories', 'pending'], queryFn: () => storyApi.forReview('PENDING') });
  const decide = useMutation({
    mutationFn: ({ id, d }: { id: number; d: 'approve' | 'reject' }) => storyApi.decide(id, d),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stories'] });
    },
  });
  return (
    <section className="card p-4 sm:p-6">
      <h2 className="text-lg font-semibold">
        Success stories to review {data && data.length > 0 && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-xs text-white">{data.length}</span>}
      </h2>
      {!data || data.length === 0 ? (
        <p className="mt-2 text-sm text-ink-soft">Nothing waiting. New stories from learners appear here.</p>
      ) : (
        <ul className="mt-4 divide-y divide-ink/10">
          {data.map((s) => (
            <li key={s.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start">
              <div className="flex-1 text-sm">
                <div className="font-semibold">
                  {s.name} · {s.examType} {s.score ?? '—'} <span className="font-normal text-ink-faint">· {formatDate(s.createdAt)}</span>
                </div>
                <p className="mt-1 text-ink-soft">“{s.quote}”</p>
              </div>
              <div className="flex gap-2">
                <button className="btn-primary px-3" disabled={decide.isPending} onClick={() => decide.mutate({ id: s.id, d: 'approve' })}>
                  Approve
                </button>
                <button className="btn-ghost px-3" disabled={decide.isPending} onClick={() => decide.mutate({ id: s.id, d: 'reject' })}>
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ForumModeration() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['forum-queue'], queryFn: forumApi.queue, refetchInterval: 60_000 });
  const act = useMutation({
    mutationFn: ({ t, id, d }: { t: 'thread' | 'reply'; id: number; d: 'approve' | 'reject' }) => forumApi.moderate(t, id, d),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['forum-queue'] });
      qc.invalidateQueries({ queryKey: ['forum'] });
    },
  });
  const badge: Record<string, string> = { ON_TOPIC: 'bg-ok/15 text-ok', LIKELY_OFF_TOPIC: 'bg-warn/20 text-ink', SPAM: 'bg-accent/15 text-accent-dark' };
  return (
    <section className="card p-4 sm:p-6">
      <h2 className="text-lg font-semibold">
        Forum posts to review {data && data.length > 0 && <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-xs text-white">{data.length}</span>}
      </h2>
      {!data || data.length === 0 ? (
        <p className="mt-2 text-sm text-ink-soft">Nothing waiting. Obvious spam is rejected automatically; everything else appears here.</p>
      ) : (
        <ul className="mt-4 divide-y divide-ink/10">
          {data.map((q) => (
            <li key={q.type + q.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-ink/10 px-1.5 text-[10px] font-semibold uppercase">{q.type === 'THREAD' ? 'New question' : 'Reply'}</span>
                  {q.verdict && <span className={`rounded px-1.5 text-[10px] font-semibold ${badge[q.verdict] ?? ''}`}>{q.verdict.replace(/_/g, ' ').toLowerCase()}</span>}
                  <span className="text-ink-faint">
                    {q.author} · {q.category} · {formatDate(q.createdAt)}
                  </span>
                </div>
                <Link to={`/forum/${q.threadId}`} className="mt-1 block font-semibold hover:text-accent">
                  {q.threadTitle}
                </Link>
                <p className="mt-1 line-clamp-4 whitespace-pre-line text-ink-soft">{q.text}</p>
              </div>
              <div className="flex gap-2">
                <button className="btn-primary px-3" disabled={act.isPending} onClick={() => act.mutate({ t: q.type === 'THREAD' ? 'thread' : 'reply', id: q.id, d: 'approve' })}>
                  Approve
                </button>
                <button className="btn-ghost px-3" disabled={act.isPending} onClick={() => act.mutate({ t: q.type === 'THREAD' ? 'thread' : 'reply', id: q.id, d: 'reject' })}>
                  Reject
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function PaymentsAdmin() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['admin-orders'], queryFn: billingApi.adminOrders });
  const mark = useMutation({ mutationFn: billingApi.markPaid, onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-orders'] }) });
  return (
    <section className="card p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Payments</h2>
      <p className="mt-1 text-sm text-ink-soft">Transfers are matched automatically by the bank webhook. If one is missed, check your bank app and confirm it here.</p>
      {!data || data.length === 0 ? (
        <p className="mt-3 text-sm text-ink-soft">No orders yet.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-ink-soft">
              <tr>
                <th className="py-2 pr-3">Code</th>
                <th className="pr-3">Learner</th>
                <th className="pr-3">Plan</th>
                <th className="pr-3 text-right">Amount</th>
                <th className="pr-3">Status</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-ink/10">
              {data.map((o) => (
                <tr key={String(o.code)}>
                  <td className="py-2 pr-3 font-mono">{String(o.code)}</td>
                  <td className="pr-3">{String(o.email)}</td>
                  <td className="pr-3">{String(o.plan)}</td>
                  <td className="pr-3 text-right tabular-nums">{Number(o.amount).toLocaleString('vi-VN')}đ</td>
                  <td className="pr-3">{String(o.status)}</td>
                  <td className="text-right">
                    {o.status === 'PENDING' && (
                      <button className="text-xs font-semibold text-accent" onClick={() => window.confirm(`Mark ${String(o.code)} as paid? Only do this if the money is in your account.`) && mark.mutate(String(o.code))}>
                        Mark paid
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function TutorsAdmin() {
  const qc = useQueryClient();
  const { data } = useQuery({ queryKey: ['admin-tutors'], queryFn: tutorApi.tutors });
  const [email, setEmail] = useState('');
  const [role, setRole] = useState('TUTOR');
  const save = useMutation({
    mutationFn: () => tutorApi.setRole(email, role),
    onSuccess: () => {
      setEmail('');
      qc.invalidateQueries({ queryKey: ['admin-tutors'] });
    },
  });
  return (
    <section className="card p-4 sm:p-6">
      <h2 className="text-lg font-semibold">Tutors</h2>
      <p className="mt-1 text-sm text-ink-soft">Give a registered account the Tutor role. They see the Tutor workspace after logging in again.</p>
      <form
        className="mt-3 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <input className="input" type="email" placeholder="teacher@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <select className="input sm:w-40" value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role">
          <option value="TUTOR">Tutor</option>
          <option value="LEARNER">Learner</option>
          <option value="ADMIN">Admin</option>
        </select>
        <button className="btn-primary" disabled={save.isPending}>
          Save
        </button>
      </form>
      {save.isError && <div className="mt-2"><ErrorBox error={save.error} /></div>}
      {data && data.length > 0 && (
        <ul className="mt-4 divide-y divide-ink/10 text-sm">
          {data.map((t) => (
            <li key={String(t.email)} className="flex items-center justify-between py-2">
              <span>
                {String(t.displayName)} <span className="text-ink-faint">· {String(t.email)} · {String(t.role)}</span>
              </span>
              <span className="text-ink-soft">
                {String(t.doneThisMonth)} this month · {String(t.reviewsDone)} total
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
