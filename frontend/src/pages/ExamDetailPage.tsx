import { useMutation, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { attemptApi, examApi } from '../api/endpoints';
import type { AttemptMode } from '../api/schemas';
import AdSlot from '../components/AdSlot';
import Reviews from '../components/Reviews';
import { ErrorBox, Spinner } from '../components/Feedback';
import { useAuth } from '../lib/auth';
import { formatDate, formatScore } from '../lib/format';
import { recordView } from '../lib/behavior';
import { usePageMeta } from '../lib/usePageMeta';

export default function ExamDetailPage() {
  const { slug = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<AttemptMode>('FULL');
  const [chosen, setChosen] = useState<number[]>([]);
  const [timeLimit, setTimeLimit] = useState<number | ''>('');

  const detail = useQuery({ queryKey: ['exam', slug], queryFn: () => examApi.detail(slug) });
  const examId = detail.data?.exam.id;
  usePageMeta(detail.data?.exam.title, detail.data?.description);
  useEffect(() => {
    const e = detail.data?.exam;
    if (e) recordView({ kind: 'exam', slug: e.slug, title: e.title, skill: e.skill });
  }, [detail.data]);
  const history = useQuery({
    queryKey: ['history', 'exam', examId],
    queryFn: () => attemptApi.history(0, examId),
    enabled: !!user && !!examId,
  });

  const start = useMutation({
    mutationFn: () =>
      attemptApi.start(slug, mode, mode === 'PRACTICE' && chosen.length ? chosen : undefined, timeLimit || undefined),
    onSuccess: (attempt) => navigate(`/attempts/${attempt.id}`),
  });

  if (detail.isPending) return <Spinner />;
  if (detail.isError) return <ErrorBox error={detail.error} />;
  const { exam, description, sections } = detail.data;

  const onStart = () => {
    if (!user) {
      navigate(`/login?next=${encodeURIComponent(`/tests/${slug}`)}`);
      return;
    }
    start.mutate();
  };

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <div>
        <Link to="/tests" className="text-sm text-ink-soft hover:text-ink">
          ← All tests
        </Link>
        <div className="mt-4 text-xs font-semibold uppercase tracking-wider text-accent">
          {exam.examType} · {exam.skill.toLowerCase()}
        </div>
        <h1 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">{exam.title}</h1>
        <p className="mt-3 text-ink-soft">
          ⏱ {exam.durationMinutes} minutes · {exam.questionCount} questions · {exam.attemptCount.toLocaleString()} attempts
        </p>
        {description && <p className="mt-5 max-w-2xl leading-relaxed">{description}</p>}
        <AdSlot format="rectangle" slot={import.meta.env.VITE_ADSENSE_SLOT_DETAIL} className="mt-6 max-w-md" />
        <div className="mt-8">
          <Reviews targetType="EXAM" slug={slug} />
        </div>

        <h2 className="mt-8 mb-3 text-xl font-semibold">Sections</h2>
        <ol className="card divide-y divide-ink/10">
          {sections.map((s) => (
            <li key={s.id} className="flex items-center justify-between px-5 py-3">
              <span>{s.title}</span>
              <span className="text-sm text-ink-soft">{s.questionCount} questions</span>
            </li>
          ))}
        </ol>

        {user && history.data && history.data.items.length > 0 && (
          <>
            <h2 className="mt-8 mb-3 text-xl font-semibold">Your attempts</h2>
            <ul className="card divide-y divide-ink/10">
              {history.data.items.map((a) => (
                <li key={a.id} className="flex items-center justify-between px-5 py-3 text-sm">
                  <span>{formatDate(a.startedAt)}</span>
                  {a.status === 'IN_PROGRESS' ? (
                    <Link to={`/attempts/${a.id}`} className="font-semibold text-accent">
                      Continue →
                    </Link>
                  ) : (
                    <Link to={`/attempts/${a.id}/result`} className="font-semibold hover:text-accent">
                      {a.correctCount}/{a.totalCount} · {formatScore(exam.examType, a.scaledScore)} →
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {/* Phones/tablets: the start panel comes first so "Start test" is on the first screen */}
      <aside className="card order-first h-fit p-5 lg:sticky lg:top-6 lg:order-none">
        <div className="mb-4 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Mode">
          {(['FULL', 'PRACTICE'] as const).map((m) => (
            <button key={m} role="radio" aria-checked={mode === m} className={mode === m ? 'chip-on' : 'chip-off'} onClick={() => setMode(m)}>
              {m === 'FULL' ? 'Full test' : 'Practice'}
            </button>
          ))}
        </div>

        {mode === 'FULL' ? (
          <p className="mb-5 text-sm text-ink-soft">
            Real exam conditions: all sections, {exam.durationMinutes}-minute timer, audio plays once.
          </p>
        ) : (
          <div className="mb-5 space-y-4">
            <fieldset>
              <legend className="label">Sections (none selected = all)</legend>
              {sections.map((s) => (
                <label key={s.id} className="flex items-center gap-2 py-1 text-sm">
                  <input
                    type="checkbox"
                    checked={chosen.includes(s.id)}
                    onChange={(e) =>
                      setChosen((prev) => (e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)))
                    }
                  />
                  {s.title}
                </label>
              ))}
            </fieldset>
            <div>
              <label className="label" htmlFor="limit">
                Time limit
              </label>
              <select
                id="limit"
                className="input"
                value={timeLimit}
                onChange={(e) => setTimeLimit(e.target.value ? Number(e.target.value) : '')}
              >
                <option value="">No limit</option>
                {[10, 15, 20, 30, 40, 60].map((m) => (
                  <option key={m} value={m}>
                    {m} minutes
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {start.error && (
          <div className="mb-3">
            <ErrorBox error={start.error} />
          </div>
        )}
        <button className="btn-primary w-full py-3" onClick={onStart} disabled={start.isPending}>
          {start.isPending ? 'Starting…' : user ? 'Start test' : 'Log in to start'}
        </button>
      </aside>
    </div>
  );
}
