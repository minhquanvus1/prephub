import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { attemptApi, practiceApi } from '../api/endpoints';
import type { StatsView } from '../api/schemas';
import { ErrorBox, Spinner } from '../components/Feedback';
import { formatDate, formatDuration, formatScore, percent, questionTypeLabel } from '../lib/format';

export default function HistoryPage() {
  const [page, setPage] = useState(0);
  const stats = useQuery({ queryKey: ['stats'], queryFn: attemptApi.stats });
  const history = useQuery({
    queryKey: ['history', 'all', page],
    queryFn: () => attemptApi.history(page),
    placeholderData: keepPreviousData,
  });

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold sm:text-3xl">My results</h1>
      <SubmissionsCard />

      {stats.data && stats.data.trend.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <TrendCard stats={stats.data} />
          <div className="card p-5">
            <h2 className="mb-4 text-lg font-semibold">Accuracy by question type</h2>
            {stats.data.accuracyByType.map((t) => {
              const p = percent(t.correct, t.total);
              return (
                <div key={t.type} className="mb-3 flex items-center gap-3 text-sm">
                  <span className="w-24 shrink-0 text-xs sm:w-32 sm:text-sm">{questionTypeLabel[t.type]}</span>
                  <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-ink/10">
                    <div className="h-full bg-ink" style={{ width: `${p}%` }} />
                  </div>
                  <span className="w-12 text-right tabular-nums">{p}%</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {history.isError && <ErrorBox error={history.error} />}
      {history.isPending ? (
        <Spinner />
      ) : history.data && history.data.items.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-ink-soft">You haven't taken a test yet.</p>
          <Link to="/tests" className="btn-primary mt-4">
            Find a test
          </Link>
        </div>
      ) : (
        history.data && (
          <div className="card overflow-hidden">
            {/* Phones: one card per attempt */}
            <ul className="divide-y divide-ink/10 sm:hidden">
              {history.data.items.map((a) => (
                <li key={a.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium leading-snug">{a.exam.title}</div>
                      <div className="mt-1 text-xs text-ink-soft">
                        {formatDate(a.startedAt)}
                        {a.mode === 'PRACTICE' && ' · practice'}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="font-display text-xl font-bold">{formatScore(a.exam.examType, a.scaledScore)}</div>
                      <div className="text-xs text-ink-soft">{a.totalCount ? `${a.correctCount}/${a.totalCount}` : '—'}</div>
                    </div>
                  </div>
                  <Link
                    to={a.status === 'IN_PROGRESS' ? `/attempts/${a.id}` : `/attempts/${a.id}/result`}
                    className="mt-3 inline-flex min-h-[40px] items-center text-sm font-semibold text-accent"
                  >
                    {a.status === 'IN_PROGRESS' ? 'Continue →' : 'Review →'}
                  </Link>
                </li>
              ))}
            </ul>
            {/* Tablets and up: table */}
            <div className="hidden overflow-x-auto sm:block">
            <table className="w-full text-sm">
              <thead className="border-b border-ink/10 text-left text-xs uppercase tracking-wider text-ink-faint">
                <tr>
                  <th className="px-5 py-3">Test</th>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Correct</th>
                  <th className="px-5 py-3">Score</th>
                  <th className="px-5 py-3">Time</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {history.data.items.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-3 font-medium">
                      {a.exam.title}
                      {a.mode === 'PRACTICE' && <span className="ml-2 text-xs text-ink-faint">practice</span>}
                    </td>
                    <td className="px-5 py-3 text-ink-soft">{formatDate(a.startedAt)}</td>
                    <td className="px-5 py-3 tabular-nums">{a.totalCount ? `${a.correctCount}/${a.totalCount}` : '—'}</td>
                    <td className="px-5 py-3 font-semibold tabular-nums">{formatScore(a.exam.examType, a.scaledScore)}</td>
                    <td className="px-5 py-3 text-ink-soft">{a.timeSpentSeconds ? formatDuration(a.timeSpentSeconds) : '—'}</td>
                    <td className="px-5 py-3 text-right">
                      {a.status === 'IN_PROGRESS' ? (
                        <Link to={`/attempts/${a.id}`} className="font-semibold text-accent">
                          Continue →
                        </Link>
                      ) : (
                        <Link to={`/attempts/${a.id}/result`} className="font-semibold hover:text-accent">
                          Review →
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
            {history.data.totalPages > 1 && (
              <div className="flex justify-center gap-3 border-t border-ink/10 p-3">
                <button className="btn-ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>
                  ← Newer
                </button>
                <button className="btn-ghost" disabled={page + 1 >= history.data.totalPages} onClick={() => setPage(page + 1)}>
                  Older →
                </button>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}

/** Accuracy per finished attempt, oldest to newest, as a small SVG line chart. */
function TrendCard({ stats }: { stats: StatsView }) {
  const points = stats.trend.map((t) => percent(t.correctCount, t.totalCount));
  const w = 400;
  const h = 140;
  const pad = 12;
  const x = (i: number) => (points.length === 1 ? w / 2 : pad + (i * (w - 2 * pad)) / (points.length - 1));
  const y = (v: number) => h - pad - (v / 100) * (h - 2 * pad);
  const path = points.map((v, i) => `${i === 0 ? 'M' : 'L'}${x(i)},${y(v)}`).join(' ');

  return (
    <div className="card p-5">
      <h2 className="mb-1 text-lg font-semibold">Accuracy trend</h2>
      <p className="mb-3 text-sm text-ink-soft">Last {points.length} finished attempts</p>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="Accuracy per attempt over time">
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line x1={pad} x2={w - pad} y1={y(v)} y2={y(v)} stroke="currentColor" className="text-ink/10" />
            <text x={0} y={y(v) - 2} fontSize="9" className="fill-ink-faint">
              {v}%
            </text>
          </g>
        ))}
        <path d={path} fill="none" stroke="#e4572e" strokeWidth="2.5" strokeLinejoin="round" />
        {points.map((v, i) => (
          <circle key={i} cx={x(i)} cy={y(v)} r="3.5" fill="#e4572e">
            <title>
              {stats.trend[i].examTitle}: {v}%
            </title>
          </circle>
        ))}
      </svg>
    </div>
  );
}

function SubmissionsCard() {
  const { data } = useQuery({ queryKey: ['submissions'], queryFn: () => practiceApi.mine(0) });
  if (!data?.items.length) return null;
  return (
    <div className="card p-5">
      <h2 className="mb-4 text-lg font-semibold">Writing & Speaking</h2>
      <ul className="divide-y divide-ink/10">
        {data.items.map((s) => (
          <li key={s.id} className="flex items-center gap-3 py-3">
            <span className="text-xl" aria-hidden>
              {s.skill === 'WRITING' ? '✍️' : '🎤'}
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{s.taskTitle}</div>
              <div className="text-xs text-ink-soft">
                {formatDate(s.createdAt)} · {s.wordCount} words · {s.aiScored ? 'AI feedback' : 'quick check'}
              </div>
            </div>
            <div className="font-display text-xl font-bold">{s.band?.toFixed(1) ?? '—'}</div>
            <Link to={`/submissions/${s.id}`} className="text-sm font-semibold text-accent">
              Review →
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
