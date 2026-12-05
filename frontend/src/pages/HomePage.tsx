import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { attemptApi, examApi, practiceApi } from '../api/endpoints';
import { useAuth } from '../lib/auth';
import { formatScore } from '../lib/format';
import { askAssistant } from '../lib/lookup';
import { usePageMeta } from '../lib/usePageMeta';
import { useT } from '../lib/i18n';
import AdSlot from '../components/AdSlot';
import Carousel from '../components/Carousel';
import ForYou from '../components/ForYou';
import { STORY_FOOTNOTE, StoryCard } from '../components/StoryCards';
import { storyApi } from '../api/endpoints';
import HeroSlider from '../components/HeroSlider';
import { RevealSection } from '../components/Reveal';
import Tilt3D from '../components/Tilt3D';
import { ExamCard, TaskCard } from './LibraryPage';

const SKILLS = [
  { skill: 'LISTENING', icon: '🎧', title: 'Listening', text: 'Real-test timing, audio that plays once, form and multiple-choice questions.', tone: 'from-sky-500/15' },
  { skill: 'READING', icon: '📖', title: 'Reading', text: 'Passage on the left, questions on the right. Highlight and look up words.', tone: 'from-amber-500/15' },
  { skill: 'WRITING', icon: '✍️', title: 'Writing', text: 'Task 1 charts and Task 2 essays with a band for every criterion.', tone: 'from-rose-500/15' },
  { skill: 'SPEAKING', icon: '🎤', title: 'Speaking', text: 'Cue cards with a real timer. Speak into your mic and get feedback.', tone: 'from-emerald-500/15' },
];

const PATH = [
  { n: 1, title: 'Take a mini test', text: 'Start with any 10-minute Reading or Listening test to see where you are.' },
  { n: 2, title: 'Review every mistake', text: 'Each answer has an explanation, and your results show accuracy by question type.' },
  { n: 3, title: 'Practise your weak spots', text: 'Write one essay and record one cue card a week. Act on the feedback.' },
  { n: 4, title: 'Go full test', text: 'Switch to Full test mode: strict timer, audio plays once, just like test day.' },
];

const FAQ: [string, string][] = [
  ['Is GoIELTS free?', 'Yes. Every test and task on the site is free. An account (also free) saves your results and unlocks Writing and Speaking feedback.'],
  ['How is my Writing scored?', 'Your essay is scored on the four official criteria: Task Achievement/Response, Coherence and Cohesion, Lexical Resource, and Grammatical Range and Accuracy. With AI switched on you also get sentence corrections and an improved paragraph. All scores are practice estimates.'],
  ['How does Speaking practice work?', 'You get the real Part 2 timing: one minute to prepare and up to two minutes to speak. The browser turns your speech into text (Chrome or Edge work best), and you can listen back to your recording before submitting.'],
  ['What is the difference between Full test and Practice mode?', 'Full test mode is strict: one timer, audio plays once, and the test submits when time runs out. Practice mode lets you choose parts, pause the audio, see the transcript and use the dictionary.'],
  ['How accurate is the band score for Listening and Reading?', 'It uses the usual raw-score-to-band tables. Mini tests have fewer than 40 questions, so the band is scaled and less precise than a full test.'],
  ['Can I use it on my phone?', 'Yes. Every page works on phones and tablets; in the exam room you switch between the passage and the questions with one tap.'],
];

export default function HomePage() {
  const { user } = useAuth();
  const { t } = useT();
  usePageMeta('Free IELTS & TOEIC practice — all four skills', 'Practise IELTS Listening, Reading, Writing and Speaking online with instant scoring, band feedback and an AI study assistant.');
  const latest = useQuery({ queryKey: ['exams', { page: 0 }], queryFn: () => examApi.list({ page: 0 }) });
  const tasks = useQuery({ queryKey: ['tasks', 'all'], queryFn: () => practiceApi.list() });
  const stats = useQuery({ queryKey: ['stats'], queryFn: attemptApi.stats, enabled: !!user });
  // Latest real result (skip tests that timed out with nothing answered).
  const last = stats.data?.trend.filter((t) => t.correctCount > 0).at(-1);

  return (
    <div className="space-y-16 sm:space-y-20">
      {/* Hero */}
      <section
        className="relative -mx-4 overflow-hidden rounded-none px-4 py-12 sm:mx-0 sm:rounded-3xl sm:px-10 sm:py-16"
        onPointerMove={(e) => {
          if (e.pointerType !== 'mouse') return;
          const r = e.currentTarget.getBoundingClientRect();
          e.currentTarget.style.setProperty('--mx', String((e.clientX - r.left) / r.width - 0.5));
          e.currentTarget.style.setProperty('--my', String((e.clientY - r.top) / r.height - 0.5));
        }}
      >
        <div className="absolute inset-0 -z-10 bg-gradient-to-br from-accent/15 via-paper-deep to-ok/10" />
        {/* Depth layers: farther blobs move less than nearer ones (mouse parallax) */}
        <div className="parallax-far absolute -right-24 -top-24 -z-10 h-80 w-80 rounded-full bg-accent/25 blur-3xl" />
        <div className="parallax-mid absolute -bottom-32 left-1/4 -z-10 h-72 w-72 rounded-full bg-ok/20 blur-3xl" />
        <div className="parallax-near absolute right-1/3 top-10 -z-10 h-24 w-24 rounded-3xl bg-gradient-to-br from-sky-400/40 to-violet-500/30 blur-sm" />
        <div className="parallax-near absolute bottom-12 right-10 -z-10 h-14 w-14 rounded-full bg-gradient-to-br from-amber-300/60 to-accent/40" />
        <HeroSlider
          slides={[
            <div key="welcome">
        <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
          <div className="animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full bg-card px-3 py-1 text-xs font-semibold shadow-sm">
              <span className="h-2 w-2 rounded-full bg-ok" /> {t('Free · No credit card · 4 skills')}
            </span>
            <h1 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">
              {user ? (
                <>
                  {t('Welcome back,')} <span className="text-accent">{user.displayName.split(' ')[0]}</span>.
                </>
              ) : (
                <>
                  {t("Practise IELTS like it's")} <span className="text-accent">{t('test day')}</span>.
                </>
              )}
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-soft">
              {t('Real-format tests with instant scoring, band feedback on your writing and speaking, and a study assistant that answers in English or Vietnamese.')}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/tests" className="btn-primary px-6 py-3 text-base">
                {user ? t('Continue practising') : t('Take a free test')} →
              </Link>
              <Link to="/tests?tag=mini-test" className="btn-ghost px-6 py-3 text-base">
                🧭 {t('Check my level')}
              </Link>
              <button className="btn-ghost px-6 py-3 text-base" onClick={() => askAssistant('Make me a 4-week IELTS study plan. My target band is 6.5.')}>
                💬 {t('Get a study plan')}
              </button>
            </div>
          </div>

          {/* Right: progress card for members, a preview card for guests — tilts in 3D under the mouse */}
          <div className="relative [perspective:1200px]">
          <Tilt3D className="card animate-rise p-6 shadow-2xl [animation-delay:120ms]" max={16}>
            {/* Chips that float in front of the card and move with the tilt */}
            <span className="z-pop-3 animate-float absolute -left-6 -top-5 hidden rounded-2xl bg-card px-3 py-2 text-xs font-semibold shadow-xl ring-1 ring-ink/10 sm:block">
              ⏱ {t('Real exam timing')}
            </span>
            <span className="z-pop-2 animate-float absolute -right-6 top-[62%] hidden rounded-2xl bg-ink px-3 py-2 text-xs font-semibold text-paper shadow-xl [animation-delay:1.2s] sm:block">
              ⭐ {t('Band for every criterion')}
            </span>
            <span className="z-pop-3 animate-float absolute -bottom-5 left-8 hidden rounded-2xl bg-accent px-3 py-2 text-xs font-semibold text-white shadow-xl [animation-delay:2.4s] sm:block">
              📖 {t('Dictionary built in')}
            </span>
            {user && last ? (
              <>
                <div className="text-xs uppercase tracking-wider text-ink-soft">{t('Your latest result')}</div>
                <div className="mt-2 font-display text-xl font-semibold">{last.examTitle}</div>
                <div className="mt-4 flex items-end gap-4">
                  <div className="font-display text-6xl font-bold text-accent">{formatScore(last.examType, last.scaledScore)}</div>
                  <div className="pb-2 text-sm text-ink-soft">
                    {last.correctCount}/{last.totalCount} {t('correct')}
                  </div>
                </div>
                <Sparkline values={stats.data!.trend.map((t) => (t.totalCount ? t.correctCount / t.totalCount : 0))} />
                <Link to="/me" className="mt-4 inline-block text-sm font-semibold text-accent">
                  {t('See all results')} →
                </Link>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <div className="text-xs uppercase tracking-wider text-ink-soft">{t('Sample feedback')}</div>
                  <span className="rounded-full bg-ok/10 px-2 py-0.5 text-xs font-semibold text-ok">Writing Task 2</span>
                </div>
                <div className="mt-4 flex items-center gap-5">
                  <div className="flex h-24 w-24 items-center justify-center rounded-full border-[6px] border-accent font-display text-3xl font-bold">6.5</div>
                  <ul className="flex-1 space-y-2 text-sm">
                    {[
                      ['Task Response', 7],
                      ['Coherence', 6.5],
                      ['Vocabulary', 6.5],
                      ['Grammar', 6],
                    ].map(([n, b]) => (
                      <li key={n}>
                        <div className="flex justify-between text-xs">
                          <span>{t(String(n))}</span>
                          <b>{Number(b).toFixed(1)}</b>
                        </div>
                        <div className="mt-1 h-1.5 rounded-full bg-ink/10">
                          <div className="h-full rounded-full bg-ink" style={{ width: `${(Number(b) / 9) * 100}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
                <p className="mt-4 rounded-xl bg-paper-deep p-3 text-sm">
                  🎯 <b>{t('Next time:')}</b> {t('give each body paragraph one clear main idea and support it with an example.')}
                </p>
              </>
            )}
          </Tilt3D>
          </div>
        </div>
            </div>,
            <PromoSlide key="w" {...SLIDES[0]} />,
            <PromoSlide key="s" {...SLIDES[1]} />,
            <PromoSlide key="l" {...SLIDES[2]} />,
          ]}
        />
      </section>

      <ForYou exams={latest.data?.items ?? []} tasks={tasks.data ?? []} />

      {/* Four skills */}
      <RevealSection>
        <SectionTitle eyebrow="Choose a skill" title="Everything you need for all four papers" />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SKILLS.map((s, i) => (
            <Tilt3D key={s.skill} className="card animate-rise rounded-2xl" max={14}>
            <Link
              to={`/tests?skill=${s.skill}`}
              className={`group block h-full rounded-2xl bg-gradient-to-br ${s.tone} to-transparent p-6 [transform-style:preserve-3d]`}
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="text-4xl transition [transform:translateZ(40px)] group-hover:scale-110">{s.icon}</div>
              <h3 className="mt-4 text-xl font-semibold">{t(s.title)}</h3>
              <p className="mt-2 text-sm text-ink-soft">{t(s.text)}</p>
              <span className="mt-4 inline-block text-sm font-semibold text-accent">{t('Practise {skill}', { skill: t(s.title).toLowerCase() })} →</span>
            </Link>
            </Tilt3D>
          ))}
        </div>
      </RevealSection>

      <AdSlot format="leaderboard" slot={import.meta.env.VITE_ADSENSE_SLOT_HOME} />

      {/* Latest tests */}
      <RevealSection>
        <SectionTitle eyebrow="New" title="Latest tests" action={<Link to="/tests" className="text-sm font-semibold text-accent">{t('View all')} →</Link>} />
        {latest.isPending ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }, (_, i) => (
              <div key={i} className="card h-52 animate-pulse bg-ink/5" />
            ))}
          </div>
        ) : (
          <Carousel label="Latest tests" coverflow autoplayMs={4500} itemClassName="w-[270px] sm:w-[300px]">
            {latest.data?.items.slice(0, 10).map((e) => <ExamCard key={e.id} exam={e} />) ?? []}
          </Carousel>
        )}
      </RevealSection>

      {/* Writing & speaking */}
      {!!tasks.data?.length && (
        <RevealSection>
          <SectionTitle eyebrow="Band feedback" title="Writing & Speaking practice" action={<Link to="/tests?skill=WRITING" className="text-sm font-semibold text-accent">{t('All tasks')} →</Link>} />
          <Carousel label="Writing and Speaking tasks">
            {tasks.data.slice(0, 9).map((t) => (
              <TaskCard key={t.id} task={t} />
            ))}
          </Carousel>
        </RevealSection>
      )}

      {/* Study path */}
      <RevealSection className="rounded-3xl bg-ink px-6 py-10 text-paper sm:px-10">
        <div className="text-xs font-semibold uppercase tracking-wider text-accent">{t('How to use GoIELTS')}</div>
        <h2 className="mt-2 text-3xl font-bold">{t('A simple path to your target band')}</h2>
        <ol className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {PATH.map((p) => (
            <li key={p.n} className="[perspective:800px]">
              <Tilt3D className="h-full rounded-2xl border border-paper/10 bg-paper/5 p-5" max={18}>
                <div className="z-pop-2 flex h-11 w-11 items-center justify-center rounded-xl bg-accent font-display text-lg font-bold shadow-lg shadow-accent/40">
                  {p.n}
                </div>
                <h3 className="z-pop-1 mt-4 text-lg font-semibold">{t(p.title)}</h3>
                <p className="mt-1 text-sm text-paper/70">{t(p.text)}</p>
              </Tilt3D>
            </li>
          ))}
        </ol>
      </RevealSection>

      {/* Features */}
      <RevealSection className="grid items-center gap-10 lg:grid-cols-2">
        <div>
          <SectionTitle eyebrow="Built for learners" title="Feels like the real computer test — with superpowers" />
          <ul className="space-y-4">
            {[
              ['🖍️', 'Highlight the passage', 'Five colours and underline, kept while you move between parts.'],
              ['📖', 'Instant dictionary', 'Select a word in practice mode for meaning, pronunciation and Cambridge Anh–Việt.'],
              ['⏱️', 'Real timing', 'Full test mode auto-submits when time is up; practice mode lets you pause.'],
              ['💬', 'Study assistant', 'Ask about grammar, vocabulary or strategy at any time, in English or Vietnamese.'],
              ['🌙', 'Light and dark mode', 'Easy on the eyes for late-night revision.'],
            ].map(([icon, title, text]) => (
              <li key={title} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-card text-xl shadow-sm">{icon}</span>
                <div>
                  <div className="font-semibold">{t(title)}</div>
                  <div className="text-sm text-ink-soft">{t(text)}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
        {/* A small, non-interactive preview of the exam room */}
        <div className="[perspective:1400px]" aria-hidden>
        <div className="card rotate-preview overflow-hidden shadow-2xl">
          <div className="flex items-center gap-2 border-b border-ink/10 px-4 py-2 text-xs">
            <span className="font-semibold">Reading · Passage 1</span>
            <span className="ml-auto rounded bg-ink/5 px-2 py-0.5 font-mono">18:42</span>
          </div>
          <div className="grid grid-cols-2 text-[11px] leading-relaxed">
            <div className="border-r border-ink/10 p-4">
              <b className="text-sm">The Return of the Night Train</b>
              <p className="mt-2">
                For much of the late twentieth century, <mark className="hl hl-yellow">overnight passenger trains</mark> in Europe appeared to be in{' '}
                <mark className="hl hl-green">terminal decline</mark>. Cheap flights and faster daytime lines drew travellers away…
              </p>
            </div>
            <div className="space-y-2 p-4">
              <div className="font-semibold">1. Night trains were popular in the 1990s.</div>
              {['TRUE', 'FALSE', 'NOT GIVEN'].map((o, i) => (
                <div key={o} className={`rounded border px-2 py-1 ${i === 1 ? 'border-ink bg-ink/5' : 'border-ink/10'}`}>
                  {o}
                </div>
              ))}
            </div>
          </div>
        </div>
        </div>
      </RevealSection>

      <StoriesStrip />

      {/* FAQ */}
      <RevealSection className="mx-auto max-w-3xl">
        <SectionTitle eyebrow="FAQ" title="Questions learners ask" />
        <div className="space-y-3">
          {FAQ.map(([q, a]) => (
            <details key={q} className="card group p-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                {t(q)}
                <span className="text-xl text-accent transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-ink-soft">{t(a)}</p>
            </details>
          ))}
        </div>
        <p className="mt-4 text-center text-sm text-ink-soft">
          {t('Still unsure?')}{' '}
          <button className="font-semibold text-accent" onClick={() => askAssistant('I have a question about using GoIELTS.')}>
            {t('Ask the assistant')}
          </button>
        </p>
      </RevealSection>

      {/* Call to action */}
      {!user && (
        <RevealSection className="card flex flex-col items-center gap-4 bg-gradient-to-r from-accent/10 to-ok/10 p-10 text-center">
          <h2 className="text-3xl font-bold">{t('Start free in 30 seconds')}</h2>
          <p className="max-w-xl text-ink-soft">{t('Create an account to save your results, track your band over time and get feedback on writing and speaking.')}</p>
          <Link to="/register" className="btn-primary px-8 py-3 text-base">
            {t('Create my free account')}
          </Link>
        </RevealSection>
      )}
    </div>
  );
}

type Slide = { eyebrow: string; title: string; text: string; cta: string; to: string; visual: 'essay' | 'mic' | 'audio' };
const SLIDES: Slide[] = [
  { eyebrow: '✍️ Writing', title: 'Know your band before test day', text: 'Write a Task 1 report or Task 2 essay against the clock. Get a band for every criterion, corrections and a model answer.', cta: 'Write an essay', to: '/tests?skill=WRITING', visual: 'essay' },
  { eyebrow: '🎤 Speaking', title: 'Talk for two minutes. Then improve.', text: 'Real Part 2 cue cards: one minute to prepare, two to speak. See your words appear and listen back to yourself.', cta: 'Start speaking', to: '/tests?skill=SPEAKING', visual: 'mic' },
  { eyebrow: '🎧 Listening', title: 'Hear it once, like the real exam', text: 'Booking forms, maps and multiple choice. Full test mode plays the recording once; practice mode lets you replay and read the transcript.', cta: 'Try Listening', to: '/tests?skill=LISTENING', visual: 'audio' },
];

function PromoSlide({ eyebrow, title, text, cta, to, visual }: Slide) {
  const { t } = useT();
  return (
    <div className="grid items-center gap-10 lg:grid-cols-[1.2fr_1fr]">
      <div>
        <span className="inline-flex rounded-full bg-card px-3 py-1 text-xs font-semibold shadow-sm">{t(eyebrow)}</span>
        <h2 className="mt-5 text-4xl font-bold leading-[1.1] tracking-tight sm:text-5xl">{t(title)}</h2>
        <p className="mt-5 max-w-xl text-lg text-ink-soft">{t(text)}</p>
        <Link to={to} className="btn-primary mt-8 px-6 py-3 text-base">
          {t(cta)} →
        </Link>
      </div>
      <div className="relative [perspective:1200px]">
        <Tilt3D className="card p-6 shadow-2xl" max={16}>
          {visual === 'essay' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-ink-soft">
                <span>Task 2 · 38:12 left</span>
                <span className="font-semibold text-ok">262 words ✓</span>
              </div>
              {[100, 92, 97, 60, 95, 88, 70].map((w, i) => (
                <div key={i} className="h-2.5 rounded-full bg-ink/10" style={{ width: `${w}%` }} />
              ))}
              <div className="z-pop-3 absolute -right-5 -top-6 rounded-2xl bg-accent px-4 py-3 text-white shadow-xl">
                <div className="text-[10px] uppercase tracking-wider text-white/80">Band</div>
                <div className="font-display text-3xl font-bold">6.5</div>
              </div>
              <div className="z-pop-2 absolute -bottom-6 left-6 rounded-xl bg-card px-3 py-2 text-xs shadow-xl ring-1 ring-ink/10">
                <s className="text-ink-faint">a lot of</s> → <b className="text-ok">a significant number of</b>
              </div>
            </div>
          )}
          {visual === 'mic' && (
            <div className="flex flex-col items-center gap-4 py-4">
              <div className="relative flex h-24 w-24 items-center justify-center">
                <span className="absolute inset-0 animate-ping rounded-full bg-accent/25" />
                <span className="relative flex h-20 w-20 items-center justify-center rounded-full bg-accent text-4xl text-white shadow-xl">🎙️</span>
              </div>
              <div className="flex h-10 items-end gap-1" aria-hidden>
                {[12, 28, 18, 36, 22, 30, 14, 26, 34, 16, 24, 20].map((h, i) => (
                  <span key={i} className="eq-bar w-1.5 rounded-full bg-ink/70" style={{ height: h, animationDelay: `${i * 0.08}s` }} />
                ))}
              </div>
              <div className="font-mono text-2xl font-bold">01:24</div>
              <div className="z-pop-2 absolute -left-5 top-6 rounded-xl bg-card px-3 py-2 text-xs shadow-xl ring-1 ring-ink/10">“Describe a skill you learned…”</div>
            </div>
          )}
          {visual === 'audio' && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 rounded-xl bg-ink p-3 text-paper">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent">▶</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-paper/20">
                  <div className="h-full w-2/3 rounded-full bg-accent" />
                </div>
                <span className="text-xs">Plays once</span>
              </div>
              {['Family name: Okafor', 'Day: Thursday', 'Room: 12'].map((t, i) => (
                <div key={t} className="flex items-center justify-between rounded-lg border border-ink/10 px-3 py-2 text-sm">
                  <span>
                    {i + 1}. {t.split(':')[0]}
                  </span>
                  <b className="text-ok">{t.split(': ')[1]} ✓</b>
                </div>
              ))}
              <div className="z-pop-3 absolute -right-4 -top-5 rounded-2xl bg-ok px-3 py-2 text-sm font-semibold text-white shadow-xl">6/6 correct</div>
            </div>
          )}
        </Tilt3D>
      </div>
    </div>
  );
}

function SectionTitle({ eyebrow, title, action }: { eyebrow: string; title: string; action?: React.ReactNode }) {
  const { t } = useT();
  return (
    <div className="mb-6 flex items-end justify-between gap-4">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-accent">{t(eyebrow)}</div>
        <h2 className="mt-1 text-2xl font-bold sm:text-3xl">{t(title)}</h2>
      </div>
      {action}
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return null;
  const w = 260;
  const h = 56;
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - v * (h - 6) - 3}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="mt-4 h-14 w-full" aria-label="Accuracy trend">
      <polyline points={pts} fill="none" stroke="rgb(var(--accent))" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Approved learner stories; hidden entirely until there are some. */
function StoriesStrip() {
  const { data } = useQuery({ queryKey: ['stories'], queryFn: storyApi.published, staleTime: 5 * 60_000 });
  if (!data?.length) return null;
  return (
    <RevealSection>
      <SectionTitle eyebrow="Success stories" title="Learners who reached their goal" action={<Link to="/stories" className="text-sm font-semibold text-accent">All stories →</Link>} />
      <Carousel label="Success stories" autoplayMs={6000}>
        {data.slice(0, 9).map((s) => (
          <StoryCard key={s.id} story={s} />
        ))}
      </Carousel>
      <p className="mt-2 text-xs text-ink-faint">{STORY_FOOTNOTE}</p>
    </RevealSection>
  );
}
