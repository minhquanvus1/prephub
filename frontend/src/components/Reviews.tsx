import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { reviewApi, type ReviewTarget } from '../api/endpoints';
import { useAuth } from '../lib/auth';
import { formatDate } from '../lib/format';
import { ErrorBox } from './Feedback';

export function Stars({ value, size = 'text-base' }: { value: number; size?: string }) {
  return (
    <span className={`inline-flex ${size}`} aria-label={`${value.toFixed(1)} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="relative text-ink/15">
          ★
          <span className="absolute inset-0 overflow-hidden text-warn" style={{ width: `${Math.max(0, Math.min(1, value - i + 1)) * 100}%` }}>
            ★
          </span>
        </span>
      ))}
    </span>
  );
}

/** Ratings, rating breakdown, the learner's own review form, and everyone's comments. */
export default function Reviews({ targetType, slug }: { targetType: ReviewTarget; slug: string }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const qc = useQueryClient();
  const [page, setPage] = useState(0);
  const key = ['reviews', targetType, slug, page, !!user];
  const { data, error } = useQuery({ queryKey: key, queryFn: () => reviewApi.list(targetType, slug, page), placeholderData: keepPreviousData });
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    if (data?.mine) {
      setRating(data.mine.rating);
      setComment(data.mine.comment ?? '');
    }
  }, [data?.mine]);

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['reviews', targetType, slug] });
    qc.invalidateQueries({ queryKey: ['exams'] });
  };
  const save = useMutation({
    mutationFn: () => reviewApi.save(targetType, slug, rating, comment),
    onSuccess: () => {
      setEditing(false);
      refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (id: number) => reviewApi.remove(id),
    onSuccess: () => {
      setRating(0);
      setComment('');
      refresh();
    },
  });

  if (error) return null;
  const showForm = user && (!data?.mine || editing);

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="reviews-title">
      <h2 id="reviews-title" className="text-xl font-semibold">
        Learner reviews
      </h2>

      <div className="mt-4 grid gap-6 sm:grid-cols-[180px_1fr]">
        <div className="text-center sm:text-left">
          <div className="font-display text-5xl font-bold">{data && data.count ? data.average.toFixed(1) : '—'}</div>
          <Stars value={data?.average ?? 0} size="text-xl" />
          <div className="mt-1 text-sm text-ink-soft">
            {data?.count ?? 0} rating{data?.count === 1 ? '' : 's'}
          </div>
        </div>
        <div className="space-y-1.5">
          {[5, 4, 3, 2, 1].map((s) => {
            const n = data?.distribution[s - 1] ?? 0;
            const pct = data?.count ? (n / data.count) * 100 : 0;
            return (
              <div key={s} className="flex items-center gap-2 text-xs">
                <span className="w-6 text-right">{s}★</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10">
                  <div className="h-full rounded-full bg-warn transition-[width] duration-700" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-6 text-ink-soft">{n}</span>
              </div>
            );
          })}
        </div>
      </div>

      {!user && (
        <p className="mt-5 rounded-xl bg-paper-deep p-4 text-sm">
          <Link to={`/login?next=${encodeURIComponent(pathname)}`} className="font-semibold text-accent">
            Log in
          </Link>{' '}
          to rate this {targetType === 'EXAM' ? 'test' : 'task'} and share tips with other learners.
        </p>
      )}

      {user && data?.mine && !editing && (
        <div className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-ok/10 p-4 text-sm">
          <span>
            You rated this <Stars value={data.mine.rating} />
          </span>
          <button className="font-semibold text-accent" onClick={() => setEditing(true)}>
            Edit
          </button>
        </div>
      )}

      {showForm && (
        <form
          className="mt-5 space-y-3 rounded-xl border border-ink/10 p-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (rating) save.mutate();
          }}
        >
          <div className="flex items-center gap-3">
            <span className="text-sm font-medium">Your rating</span>
            <div className="flex text-3xl" onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((i) => (
                <button
                  key={i}
                  type="button"
                  role="radio"
                  aria-checked={rating === i}
                  aria-label={`${i} star${i > 1 ? 's' : ''}`}
                  onMouseEnter={() => setHover(i)}
                  onClick={() => setRating(i)}
                  className={`transition hover:scale-125 ${(hover || rating) >= i ? 'text-warn' : 'text-ink/15'}`}
                >
                  ★
                </button>
              ))}
            </div>
          </div>
          <textarea
            className="input min-h-[90px]"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={1000}
            placeholder="Optional: was it the right level? Any tips for other learners? (Please don't post answers.)"
            aria-label="Comment"
          />
          {save.isError && <ErrorBox error={save.error} />}
          <div className="flex items-center justify-end gap-2">
            {editing && (
              <button type="button" className="btn-ghost" onClick={() => setEditing(false)}>
                Cancel
              </button>
            )}
            <button className="btn-primary" disabled={!rating || save.isPending}>
              {save.isPending ? 'Saving…' : data?.mine ? 'Update review' : 'Post review'}
            </button>
          </div>
        </form>
      )}

      <ul className="mt-6 divide-y divide-ink/10">
        {data?.items.map((r) => (
          <li key={r.id} className="py-4">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/15 font-semibold text-accent-dark">{r.author.charAt(0)}</span>
              <div className="flex-1">
                <div className="text-sm font-semibold">
                  {r.author} {r.mine && <span className="ml-1 rounded bg-ink/10 px-1.5 text-[10px] uppercase">You</span>}
                </div>
                <div className="flex items-center gap-2 text-xs text-ink-soft">
                  <Stars value={r.rating} size="text-sm" /> {formatDate(r.updatedAt)}
                </div>
              </div>
              {(r.mine || user?.role === 'ADMIN') && (
                <button
                  className="text-xs text-ink-faint hover:text-accent"
                  onClick={() => window.confirm('Delete this review?') && remove.mutate(r.id)}
                  aria-label="Delete review"
                >
                  Delete
                </button>
              )}
            </div>
            {r.comment && <p className="mt-2 whitespace-pre-line pl-12 text-sm leading-relaxed">{r.comment}</p>}
          </li>
        ))}
        {data && data.count === 0 && <li className="py-6 text-center text-sm text-ink-soft">No reviews yet — be the first.</li>}
      </ul>

      {data && data.totalPages > 1 && (
        <div className="mt-2 flex items-center justify-center gap-3 text-sm">
          <button className="btn-ghost" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            ← Newer
          </button>
          <span className="text-ink-soft">
            {page + 1} / {data.totalPages}
          </span>
          <button className="btn-ghost" disabled={page + 1 >= data.totalPages} onClick={() => setPage((p) => p + 1)}>
            Older →
          </button>
        </div>
      )}
    </section>
  );
}
