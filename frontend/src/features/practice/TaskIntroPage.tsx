import { useQuery } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { practiceApi } from '../../api/endpoints';
import { ErrorBox, Spinner } from '../../components/Feedback';
import { useAuth } from '../../lib/auth';
import { formatDate } from '../../lib/format';
import { recordView } from '../../lib/behavior';
import { usePageMeta } from '../../lib/usePageMeta';
import { speak } from '../../lib/examiner';
import Reviews from '../../components/Reviews';
import TaskPromptView from './TaskPrompt';

export default function TaskIntroPage() {
  const { slug = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const detail = useQuery({ queryKey: ['task', slug], queryFn: () => practiceApi.detail(slug) });
  const mine = useQuery({ queryKey: ['submissions'], queryFn: () => practiceApi.mine(0), enabled: !!user });
  const quota = useQuery({ queryKey: ['ai-quota'], queryFn: practiceApi.quota, enabled: !!user });
  usePageMeta(detail.data?.task.title, detail.data?.task.description ?? undefined);
  useEffect(() => {
    const t = detail.data?.task;
    if (t) recordView({ kind: 'task', slug: t.slug, title: t.title, skill: t.skill });
  }, [detail.data]);

  if (detail.isPending) return <Spinner />;
  if (detail.isError) return <ErrorBox error={detail.error} />;
  const { task, prompt } = detail.data;
  const writing = task.skill === 'WRITING';
  const past = mine.data?.items.filter((s) => s.taskSlug === slug) ?? [];
  const start = () => (user ? navigate(`/practice/${slug}/do`) : navigate(`/login?next=${encodeURIComponent(`/practice/${slug}/do`)}`));

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
      <div className="min-w-0">
        <Link to={`/tests?skill=${task.skill}`} className="text-sm text-ink-soft hover:text-ink">
          ← {writing ? 'Writing' : 'Speaking'} tasks
        </Link>
        <div className={`mt-4 text-xs font-semibold uppercase tracking-wider ${writing ? 'text-accent' : 'text-ok'}`}>
          IELTS {writing ? 'Writing' : 'Speaking'} · {task.part}
        </div>
        <h1 className="mt-2 text-2xl font-bold leading-tight sm:text-3xl">{task.title}</h1>
        {task.description && <p className="mt-3 max-w-2xl text-ink-soft">{task.description}</p>}
        <h2 className="mb-3 mt-8 text-lg font-semibold">The task</h2>
        <TaskPromptView prompt={prompt} minWords={task.minWords} />
        {prompt.kind === 'questions' && !!prompt.questions?.length && (
          <div className="mt-4">
            <div className="mb-2 text-sm font-semibold">Practise one question at a time</div>
            <ul className="divide-y divide-ink/10 rounded-2xl border border-ink/10">
              {prompt.questions.map((q, i) => (
                <li key={q} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="font-mono text-ink-soft">Q{i + 1}</span>
                  <span className="flex-1">{q}</span>
                  <button className="rounded-full px-2 py-1 text-ink-soft hover:bg-ink/5" onClick={() => speak(q)} title="Hear the examiner" aria-label={`Hear question ${i + 1}`}>
                    🔊
                  </button>
                  <button
                    className="rounded-full border border-ok/40 px-3 py-1 text-xs font-semibold text-ok hover:bg-ok/10"
                    onClick={() => (user ? navigate(`/practice/${slug}/do?q=${i}`) : navigate(`/login?next=${encodeURIComponent(`/practice/${slug}/do?q=${i}`)}`))}
                  >
                    Practise
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-8">
          <Reviews targetType="TASK" slug={slug} />
        </div>
      </div>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <div className="card p-5">
          <ul className="space-y-2 text-sm">
            <li>
              ⏱{' '}
              {writing
                ? `${task.durationMinutes} minutes`
                : prompt.kind === 'questions'
                  ? `${prompt.questions?.length ?? 0} questions, about ${prompt.answerSeconds ?? 35}s each`
                  : prompt.kind === 'custom'
                    ? 'Any question you type, up to 2 minutes to answer'
                    : `${prompt.prepSeconds ?? 60}s to prepare, up to ${Math.round((prompt.speakSeconds ?? 120) / 60)} min to speak`}
            </li>
            {!writing && <li>🔊 The examiner reads the questions aloud (choose British, American or Australian)</li>}
            {writing ? <li>📝 At least {task.minWords} words</li> : <li>🎙️ Speak into your microphone, or type what you'd say</li>}
            <li>⭐ Band score for each IELTS criterion</li>
            <li>💾 Your draft is saved on this device as you go</li>
          </ul>
          <button className="btn-primary mt-5 w-full py-3 text-base" onClick={start}>
            {user ? (writing ? 'Start writing' : 'Start speaking') : 'Log in to start'}
          </button>
          {quota.data?.aiEnabled && (
            <p className={`mt-3 rounded-lg px-3 py-2 text-center text-xs ${quota.data.remaining > 0 ? 'bg-ok/10 text-ok' : 'bg-warn/15 text-ink'}`}>
              {quota.data.remaining > 0
                ? `🤖 ${quota.data.remaining} of ${quota.data.limit} free AI scorings left today`
                : '⚡ Free AI scorings used for today — you still get a quick rule-based check. Resets at midnight.'}
            </p>
          )}
          <p className="mt-3 text-center text-xs text-ink-faint">Scores are practice estimates, not official IELTS results.</p>
        </div>
        {past.length > 0 && (
          <div className="card p-5">
            <h3 className="mb-3 font-semibold">Your attempts</h3>
            <ul className="space-y-2 text-sm">
              {past.map((s) => (
                <li key={s.id} className="flex items-center justify-between">
                  <span className="text-ink-soft">{formatDate(s.createdAt)}</span>
                  <Link to={`/submissions/${s.id}`} className="font-semibold text-accent">
                    Band {s.band?.toFixed(1) ?? '—'} →
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}
