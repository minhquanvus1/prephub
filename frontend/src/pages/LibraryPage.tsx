import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { examApi, practiceApi } from '../api/endpoints';
import type { ExamSummary, TaskSummary } from '../api/schemas';
import { ErrorBox, Spinner } from '../components/Feedback';
import { usePageMeta } from '../lib/usePageMeta';
import AdSlot from '../components/AdSlot';
import { translate, useLang } from '../lib/i18n';
import Tilt3D from '../components/Tilt3D';

const TYPES = [
  { value: '', label: 'All exams' },
  { value: 'IELTS', label: 'IELTS' },
  { value: 'TOEIC', label: 'TOEIC' },
];
const SKILLS = [
  { value: '', label: 'All skills', icon: '✨' },
  { value: 'LISTENING', label: 'Listening', icon: '🎧' },
  { value: 'READING', label: 'Reading', icon: '📖' },
  { value: 'WRITING', label: 'Writing', icon: '✍️' },
  { value: 'SPEAKING', label: 'Speaking', icon: '🎤' },
];

export default function LibraryPage() {
  useLang(); // re-render when the language changes
  // Filters live in the URL so results can be shared and survive a refresh.
  const [params, setParams] = useSearchParams();
  const type = params.get('type') ?? '';
  const skill = params.get('skill') ?? '';
  const tag = params.get('tag') ?? '';
  const q = params.get('q') ?? '';
  const page = Number(params.get('page') ?? '0');
  const [search, setSearch] = useState(q);
  usePageMeta(
    type ? `Free ${type} practice tests online` : 'Free IELTS & TOEIC practice tests online',
    'Take timed IELTS and TOEIC Listening and Reading practice tests with instant scoring and answer explanations.',
  );

  // Always start from the latest URL (the debounced search could otherwise undo a filter clicked meanwhile).
  const update = (patch: Record<string, string>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
      if (!('page' in patch)) next.delete('page');
      return next;
    });

  // Debounce the search box.
  useEffect(() => {
    if (search === q) return;
    const t = setTimeout(() => update({ q: search.trim() }), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const taskSkill = skill === 'WRITING' || skill === 'SPEAKING' ? skill : undefined;
  // Writing & Speaking tasks are IELTS-only. They show under their own skill tab, and under "All skills"
  // on the first page when no TOEIC/tag filter is set — never under Listening or Reading.
  const showTasks = taskSkill ? type !== 'TOEIC' : !skill && type !== 'TOEIC' && !tag && page === 0;
  const { data, isPending, error } = useQuery({
    queryKey: ['exams', { type, skill, tag, q, page }],
    queryFn: () => examApi.list({ type, skill, tag, q, page }),
    placeholderData: keepPreviousData,
    enabled: !taskSkill,
  });
  // Writing & Speaking tasks show under "All skills" too (IELTS only), and alone under their own tab.
  const tasks = useQuery({
    queryKey: ['tasks', taskSkill ?? 'all'],
    queryFn: () => practiceApi.list(taskSkill),
    enabled: showTasks,
  });
  const part = params.get('part') ?? '';
  const cat = params.get('cat') ?? '';
  const parts = [...new Set((tasks.data ?? []).filter((t) => t.skill === taskSkill).map((t) => t.part))].sort();
  const cats = [...new Set((tasks.data ?? []).filter((t) => t.skill === taskSkill).map((t) => t.category).filter(Boolean))] as string[];
  const shownTasks = (showTasks ? tasks.data ?? [] : []).filter(
    (t) =>
      (!q || t.title.toLowerCase().includes(q.toLowerCase())) &&
      (!taskSkill || ((!part || t.part === part) && (!cat || t.category === cat))),
  );

  return (
    <div>
      <section className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{translate('Test library')}</h1>
        <p className="mt-2 max-w-2xl text-ink-soft">
          {translate('All four skills. Listening and Reading are scored instantly with explanations; Writing and Speaking get band feedback on every criterion.')}
        </p>
      </section>

      <div className="mb-6 flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          {TYPES.map((t) => (
            <button key={t.value} className={type === t.value ? 'chip-on' : 'chip-off'} onClick={() => update({ type: t.value })}>
              {translate(t.label)}
            </button>
          ))}
          <span className="mx-2 hidden w-px bg-ink/10 sm:block" />
          {SKILLS.map((s) => (
            <button key={s.value} className={skill === s.value ? 'chip-on' : 'chip-off'} onClick={() => update({ skill: s.value, part: '', cat: '' })}>
              <span aria-hidden>{s.icon}</span> {translate(s.label)}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <input
            className="input w-full sm:max-w-sm"
            placeholder={translate('Search tests…')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label={translate('Search tests')}
          />
          {tag && (
            <button className="chip-on" onClick={() => update({ tag: '' })}>
              #{tag} ✕
            </button>
          )}
        </div>
      </div>

      {taskSkill && parts.length > 1 && (
        <div className="mb-6 space-y-2 rounded-2xl border border-ink/10 bg-card p-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="w-20 text-xs font-semibold uppercase tracking-wider text-ink-soft">{translate('Part')}</span>
            {['', ...parts].map((p) => (
              <button key={p || 'all'} className={part === p ? 'chip-on' : 'chip-off'} onClick={() => update({ part: p })}>
                {p || translate('All')}
              </button>
            ))}
          </div>
          {cats.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-20 text-xs font-semibold uppercase tracking-wider text-ink-soft">{translate('Topic')}</span>
              {['', ...cats].map((c) => (
                <button key={c || 'all'} className={cat === c ? 'chip-on' : 'chip-off'} onClick={() => update({ cat: c })}>
                  {c || translate('All')}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      {shownTasks.length > 0 && (
        <section className="mb-10">
          {!taskSkill && <h2 className="mb-4 text-xl font-semibold">{translate('Writing & Speaking')}</h2>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {shownTasks.map((t) => (
              <TaskCard key={t.id} task={t} />
            ))}
          </div>
        </section>
      )}
      {taskSkill ? (
        type === 'TOEIC' ? (
          <div className="py-16 text-center">
            <p className="text-ink-soft">{translate('Writing and Speaking practice is for IELTS.')}</p>
            <button className="btn-ghost mt-4" onClick={() => update({ type: 'IELTS' })}>
              {translate('Show IELTS')} {translate(taskSkill === 'WRITING' ? 'Writing' : 'Speaking')}
            </button>
          </div>
        ) : tasks.isPending ? (
          <Spinner />
        ) : tasks.isError ? (
          <ErrorBox error={tasks.error} />
        ) : (
          shownTasks.length === 0 && <p className="py-16 text-center text-ink-soft">{translate('No tasks match these filters.')}</p>
        )
      ) : (
      <>
      {!skill && shownTasks.length > 0 && <h2 className="mb-4 text-xl font-semibold">{translate('Listening & Reading tests')}</h2>}
      {error && <ErrorBox error={error} />}
      {isPending ? (
        <Spinner />
      ) : data && data.items.length === 0 ? (
        <p className="py-16 text-center text-ink-soft">{translate('No tests match these filters.')}</p>
      ) : (
        data && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.items.map((exam) => (
                <ExamCard key={exam.id} exam={exam} onTag={(t) => update({ tag: t })} />
              ))}
            </div>
            <AdSlot format="infeed" slot={import.meta.env.VITE_ADSENSE_SLOT_LIBRARY} className="mt-8" />
            {data.totalPages > 1 && (
              <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
                <button className="btn-ghost" disabled={page <= 0} onClick={() => update({ page: String(page - 1) })}>
                  ← Previous
                </button>
                <span className="text-sm text-ink-soft">
                  Page {page + 1} of {data.totalPages}
                </span>
                <button
                  className="btn-ghost"
                  disabled={page + 1 >= data.totalPages}
                  onClick={() => update({ page: String(page + 1) })}
                >
                  Next →
                </button>
              </div>
            )}
          </>
        )
      )}
      </>
      )}
    </div>
  );
}

export function TaskCard({ task }: { task: TaskSummary }) {
  useLang(); // re-render when the language changes
  const writing = task.skill === 'WRITING';
  return (
    <Tilt3D className="h-full rounded-2xl" max={8}>
    <article className="card group relative flex h-full flex-col overflow-hidden p-5 transition hover:shadow-xl">
      <div className={`absolute inset-x-0 top-0 h-1 ${writing ? 'bg-accent' : 'bg-ok'}`} />
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
        <span className={writing ? 'text-accent' : 'text-ok'}>{writing ? '✍️ Writing' : '🎤 Speaking'}</span>
        <span className="text-ink-faint">·</span>
        <span className="text-ink-soft">{task.part}</span>
      </div>
      <h3 className="mb-2 font-display text-lg font-semibold leading-snug">
        <Link to={`/practice/${task.slug}`} className="after:absolute after:inset-0 group-hover:text-accent">
          {task.title}
        </Link>
      </h3>
      {task.description && <p className="mb-4 line-clamp-2 text-sm text-ink-soft">{task.description}</p>}
      <div className="mt-auto flex items-center justify-between text-sm text-ink-soft">
        <span>
          {task.questionCount ? `🗨️ ${task.questionCount} ${translate('questions')}` : `⏱ ${task.durationMinutes} ${translate('min')}`}
          {task.minWords ? ` · ${task.minWords}+ ${translate('words')}` : ''}
          {task.category ? ` · ${task.category}` : ''}
        </span>
        <span className="rounded-full bg-ok/10 px-2 py-0.5 text-xs font-semibold text-ok">{translate('Band feedback')}</span>
      </div>
    </article>
    </Tilt3D>
  );
}

export function ExamCard({ exam, onTag }: { exam: ExamSummary; onTag?: (tag: string) => void }) {
  useLang(); // re-render when the language changes
  const queryClient = useQueryClient();
  // Start loading the detail page as soon as the learner points at (or focuses) a card, so the click feels instant.
  const prefetch = () =>
    queryClient.prefetchQuery({ queryKey: ['exam', exam.slug], queryFn: () => examApi.detail(exam.slug), staleTime: 60_000 });
  return (
    <Tilt3D className="h-full rounded-2xl" max={8}>
    <article
      className="card group flex h-full flex-col p-5 transition [transform-style:preserve-3d] hover:shadow-xl"
      onMouseEnter={prefetch}
      onFocus={prefetch}
      onTouchStart={prefetch}
    >
      <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider">
        <span className={exam.examType === 'IELTS' ? 'text-accent' : 'text-ok'}>{exam.examType}</span>
        <span className="text-ink-faint">·</span>
        <span className="text-ink-soft">{exam.skill === 'LISTENING' ? '🎧 Listening' : '📖 Reading'}</span>
      </div>
      <h2 className="z-pop-1 mb-3 font-display text-lg font-semibold leading-snug">
        <Link to={`/tests/${exam.slug}`} className="hover:text-accent">
          {exam.title}
        </Link>
      </h2>
      <dl className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft">
        <div>
          <dt className="sr-only">Duration</dt>
          <dd>⏱ {exam.durationMinutes} {translate('min')}</dd>
        </div>
        <div>
          <dt className="sr-only">Questions</dt>
          <dd>📝 {exam.questionCount} {translate('questions')}</dd>
        </div>
        <div>
          <dt className="sr-only">Times taken</dt>
          <dd>👥 {exam.attemptCount.toLocaleString()}</dd>
        </div>
        {!!exam.ratingCount && (
          <div>
            <dt className="sr-only">Rating</dt>
            <dd>
              <span className="text-warn">★</span> {exam.ratingAvg?.toFixed(1)} <span className="text-ink-faint">({exam.ratingCount})</span>
            </dd>
          </div>
        )}
      </dl>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {exam.tags.map((t) =>
          onTag ? (
            <button key={t} onClick={() => onTag(t)} className="rounded bg-paper-deep px-2 py-0.5 text-xs text-ink-soft hover:text-ink">
              #{t}
            </button>
          ) : (
            <span key={t} className="rounded bg-paper-deep px-2 py-0.5 text-xs text-ink-soft">
              #{t}
            </span>
          ),
        )}
      </div>
      <Link to={`/tests/${exam.slug}`} className="btn-ghost mt-auto w-full group-hover:border-accent group-hover:text-accent">
        View test →
      </Link>
    </article>
    </Tilt3D>
  );
}
