import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { attemptApi } from '../api/endpoints';
import type { ExamSummary, InsightsView, Recommendation, SkillPrediction, TaskSummary } from '../api/schemas';
import { useAuth } from '../lib/auth';
import { favouriteSkill, readViews } from '../lib/behavior';
import { askAssistant } from '../lib/lookup';
import Tilt3D from './Tilt3D';

const ICON: Record<string, string> = { LISTENING: '🎧', READING: '📖', WRITING: '✍️', SPEAKING: '🎤' };
const nice = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();

/** "For you": predicted band + personal recommendations for members; behaviour-based picks for guests. */
export default function ForYou({ exams, tasks }: { exams: ExamSummary[]; tasks: TaskSummary[] }) {
  const { user } = useAuth();
  return user ? <MemberInsights /> : <GuestPicks exams={exams} tasks={tasks} />;
}

function SectionHead({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mb-6">
      <div className="text-xs font-semibold uppercase tracking-wider text-accent">For you</div>
      <h2 className="mt-1 text-2xl font-bold sm:text-3xl">{title}</h2>
      <p className="mt-1 text-sm text-ink-soft">{sub}</p>
    </div>
  );
}

// ------------------------------------------------------------------ members

function MemberInsights() {
  const { data, isPending, isError } = useQuery({ queryKey: ['insights'], queryFn: attemptApi.insights, staleTime: 60_000 });
  if (isError) return null;
  if (isPending)
    return (
      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <div className="card h-80 animate-pulse bg-ink/5" />
        <div className="card h-80 animate-pulse bg-ink/5" />
      </div>
    );
  return (
    <section>
      <SectionHead title="Your progress & next steps" sub="Predicted from your results so far, and updated every time you practise." />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr]">
        <PredictionCard data={data} />
        <div className="space-y-3">
          {data.recommendations.map((r, i) => (
            <RecCard key={r.link + i} rec={r} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

function PredictionCard({ data }: { data: InsightsView }) {
  const hasAny = data.skills.some((s) => s.current !== null);
  const up = data.overallProjected !== null && data.overallCurrent !== null && data.overallProjected > data.overallCurrent;
  return (
    <Tilt3D className="card p-6" max={6}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="text-xs uppercase tracking-wider text-ink-soft">Estimated IELTS band</div>
          {data.overallCurrent !== null ? (
            <div className="mt-2 flex items-end gap-3">
              <span className="font-display text-6xl font-bold">{data.overallCurrent.toFixed(1)}</span>
              {data.overallProjected !== null && data.overallProjected !== data.overallCurrent && (
                <span className={`mb-2 text-sm font-semibold ${up ? 'text-ok' : 'text-accent'}`}>
                  {up ? '↗' : '↘'} {data.overallProjected.toFixed(1)} in {data.weeksAhead} weeks
                </span>
              )}
            </div>
          ) : (
            <p className="mt-2 max-w-xs text-sm text-ink-soft">
              {hasAny ? 'Practise at least two skills to see your overall band.' : 'Take a test or task to get your first estimate.'}
            </p>
          )}
        </div>
        <div className="text-right text-xs text-ink-soft">
          {data.streakDays > 0 && <div className="mb-1 rounded-full bg-warn/15 px-2 py-1 font-semibold text-ink">🔥 {data.streakDays}-day streak</div>}
          <div>{data.activeDaysLast7}/7 days active</div>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {data.skills.map((s) => (
          <SkillBar key={s.skill} s={s} />
        ))}
      </div>

      {data.coachNote && (
        <div className="mt-6 rounded-xl bg-paper-deep p-4 text-sm leading-relaxed">
          <div className="mb-1 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-soft">
            {data.aiCoach ? '🤖 AI coach' : '🧭 Coach tips'}
          </div>
          <p className="whitespace-pre-line">{data.coachNote}</p>
        </div>
      )}
      {data.weakTypes[0] && data.weakTypes[0].accuracy < 70 && (
        <button
          className="mt-3 text-sm font-semibold text-accent hover:underline"
          onClick={() => askAssistant(`My accuracy on ${data.weakTypes[0].label} questions is ${data.weakTypes[0].accuracy}%. Teach me a strategy and give me 2 practice questions.`)}
        >
          💬 Get help with {data.weakTypes[0].label} questions →
        </button>
      )}
      <p className="mt-4 text-[11px] text-ink-faint">Practice estimates from a trend model of your results — not an official score.</p>
    </Tilt3D>
  );
}

function SkillBar({ s }: { s: SkillPrediction }) {
  const pct = (b: number | null) => `${((b ?? 0) / 9) * 100}%`;
  return (
    <div>
      <div className="flex items-center justify-between text-sm">
        <span>
          {ICON[s.skill]} {nice(s.skill)}
        </span>
        {s.current === null ? (
          <Link to={`/tests?skill=${s.skill}`} className="text-xs font-semibold text-accent">
            Not tried — start →
          </Link>
        ) : (
          <span className="tabular-nums">
            <b>{s.current.toFixed(1)}</b>
            {s.trendPerWeek !== 0 && (
              <span className={`ml-1 text-xs ${s.trendPerWeek > 0 ? 'text-ok' : 'text-accent'}`}>
                {s.trendPerWeek > 0 ? '▲' : '▼'}
              </span>
            )}
            <span className="ml-2 text-[10px] uppercase text-ink-faint" title={`${s.samples} result(s)`}>
              {s.confidence}
            </span>
          </span>
        )}
      </div>
      <div className="relative mt-1.5 h-2 rounded-full bg-ink/10">
        {s.projected !== null && <div className="absolute inset-y-0 left-0 rounded-full bg-ok/30" style={{ width: pct(s.projected) }} />}
        <div className="absolute inset-y-0 left-0 rounded-full bg-ink transition-[width] duration-700" style={{ width: pct(s.current) }} />
      </div>
    </div>
  );
}

function RecCard({ rec, index }: { rec: Recommendation; index: number }) {
  const resume = rec.kind === 'RESUME';
  return (
    <Link
      to={rec.link}
      className={`card animate-rise group flex items-center gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-lg ${resume ? 'border-accent/50 bg-accent/5' : ''}`}
      style={{ animationDelay: `${index * 50}ms` }}
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-paper-deep text-2xl transition group-hover:scale-110">
        {resume ? '⏯️' : ICON[rec.skill] ?? '⭐'}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-semibold">{rec.title}</span>
        <span className="block text-sm text-ink-soft">{rec.reason}</span>
      </span>
      <span className="shrink-0 rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-paper group-hover:bg-accent">{rec.cta} →</span>
    </Link>
  );
}

// ------------------------------------------------------------------ guests

function GuestPicks({ exams, tasks }: { exams: ExamSummary[]; tasks: TaskSummary[] }) {
  const picks = useMemo(() => {
    const views = readViews();
    const seen = new Set(views.map((v) => v.slug));
    const fav = favouriteSkill(views);
    const lastOfFav = views.find((v) => v.skill === fav);
    type Pick = { title: string; link: string; skill: string; reason: string; score: number };
    const all: Pick[] = [
      ...exams.map((e) => ({ title: e.title, link: `/tests/${e.slug}`, skill: e.skill, reason: '', score: Math.log1p(e.attemptCount) * 0.3 })),
      ...tasks.map((t) => ({ title: t.title, link: `/practice/${t.slug}`, skill: t.skill, reason: '', score: 0.2 })),
    ];
    for (const p of all) {
      const slug = p.link.split('/').pop()!;
      if (fav && p.skill === fav && !seen.has(slug)) {
        p.score += 2;
        p.reason = lastOfFav ? `Because you looked at “${lastOfFav.title}”` : `More ${nice(fav)} practice`;
      } else if (seen.has(slug)) {
        p.score += 0.5;
        p.reason = 'You viewed this — ready to start?';
      } else if (p.score > 0.3) p.reason = 'Popular with learners';
      else p.reason = `Try ${nice(p.skill)}`;
    }
    return { fav, items: all.sort((a, b) => b.score - a.score).slice(0, 4) };
  }, [exams, tasks]);

  if (!picks.items.length) return null;
  return (
    <section>
      <SectionHead
        title={picks.fav ? `Picked for you: more ${nice(picks.fav)}` : 'Popular places to start'}
        sub={picks.fav ? 'Based on what you have looked at on this device.' : 'Sign up to get a predicted band and a personal plan.'}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        {picks.items.map((p, i) => (
          <RecCard key={p.link} index={i} rec={{ kind: 'EXAM', title: p.title, reason: p.reason, link: p.link, skill: p.skill, cta: 'Open' }} />
        ))}
      </div>
      <p className="mt-4 text-sm text-ink-soft">
        <Link to="/register" className="font-semibold text-accent">
          Create a free account
        </Link>{' '}
        to get your predicted band and recommendations based on your results.
      </p>
    </section>
  );
}
