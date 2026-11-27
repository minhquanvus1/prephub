import { useMutation, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { storyApi } from '../api/endpoints';
import { ErrorBox, Spinner } from '../components/Feedback';
import { STORY_FOOTNOTE, StoryCard } from '../components/StoryCards';
import { useAuth } from '../lib/auth';
import { usePageMeta } from '../lib/usePageMeta';

/** Learner success stories (approved by an admin) and the form to share your own. */
export default function StoriesPage() {
  usePageMeta('Success stories', 'Real GoIELTS learners share how they reached their IELTS and TOEIC goals.');
  const { user } = useAuth();
  const { data, isPending } = useQuery({ queryKey: ['stories'], queryFn: storyApi.published });
  const [examType, setExamType] = useState<'IELTS' | 'TOEIC'>('IELTS');
  const [score, setScore] = useState('');
  const [quote, setQuote] = useState('');
  const [consent, setConsent] = useState(false);
  const send = useMutation({ mutationFn: () => storyApi.submit(examType, score ? Number(score) : null, quote) });

  return (
    <div className="space-y-10">
      <section className="rounded-3xl bg-gradient-to-br from-amber-400/20 via-paper-deep to-accent/15 p-8 sm:p-12">
        <h1 className="text-4xl font-bold">Success stories</h1>
        <p className="mt-3 max-w-2xl text-ink-soft">Real learners, in their own words. Every story is written by a GoIELTS member and checked by our team before it appears.</p>
      </section>

      {isPending ? (
        <Spinner />
      ) : data && data.length > 0 ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((s) => (
              <StoryCard key={s.id} story={s} />
            ))}
          </div>
          <p className="text-xs text-ink-faint">{STORY_FOOTNOTE}</p>
        </>
      ) : (
        <p className="card p-8 text-center text-ink-soft">No stories yet — yours could be the first!</p>
      )}

      <section className="card mx-auto max-w-2xl p-6">
        <h2 className="text-2xl font-semibold">Share your story</h2>
        <p className="mt-1 text-sm text-ink-soft">Did GoIELTS help you? Tell other learners what worked. We'll publish it after a quick check.</p>
        {!user ? (
          <p className="mt-4 text-sm">
            <Link to="/login?next=/stories" className="font-semibold text-accent">
              Log in
            </Link>{' '}
            to share your story.
          </p>
        ) : send.isSuccess ? (
          <p className="mt-4 rounded-xl bg-ok/10 p-4 text-sm text-ok">Thank you! Your story is waiting for review and will appear here once approved.</p>
        ) : (
          <form
            className="mt-4 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              send.mutate();
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="exam">
                  Exam
                </label>
                <select id="exam" className="input" value={examType} onChange={(e) => setExamType(e.target.value as 'IELTS' | 'TOEIC')}>
                  <option>IELTS</option>
                  <option>TOEIC</option>
                </select>
              </div>
              <div>
                <label className="label" htmlFor="score">
                  Your official score (optional)
                </label>
                <input
                  id="score"
                  className="input"
                  type="number"
                  step={examType === 'IELTS' ? 0.5 : 5}
                  min={0}
                  max={examType === 'IELTS' ? 9 : 990}
                  value={score}
                  onChange={(e) => setScore(e.target.value)}
                  placeholder={examType === 'IELTS' ? 'e.g. 7.0' : 'e.g. 850'}
                />
              </div>
            </div>
            <div>
              <label className="label" htmlFor="quote">
                Your story
              </label>
              <textarea
                id="quote"
                className="input min-h-[120px]"
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                minLength={20}
                maxLength={600}
                placeholder="What did you practise, what helped most, and what result did you get?"
                required
              />
              <div className="mt-1 text-right text-xs text-ink-faint">{quote.length}/600</div>
            </div>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1 accent-accent" checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
              I agree that GoIELTS may publish my story with my first name and last initial.
            </label>
            {send.isError && <ErrorBox error={send.error} />}
            <button className="btn-primary" disabled={!consent || quote.trim().length < 20 || send.isPending}>
              {send.isPending ? 'Sending…' : 'Submit story'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
