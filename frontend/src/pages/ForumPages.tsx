import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { forumApi } from '../api/endpoints';
import { ErrorBox, Spinner } from '../components/Feedback';
import { useAuth } from '../lib/auth';
import { formatDate } from '../lib/format';
import { usePageMeta } from '../lib/usePageMeta';

const ICON: Record<string, string> = {
  listening: '🎧', reading: '📖', writing: '✍️', speaking: '🎤', grammar: '🧩', vocabulary: '🔤', 'study-plans': '🗺️', 'exam-day': '📝',
};
const ORDER = ['listening', 'reading', 'writing', 'speaking', 'grammar', 'vocabulary', 'study-plans', 'exam-day'];

const RULES = [
  'Only questions and discussion about learning English, IELTS or TOEIC.',
  'No advertising, phone numbers, Zalo/Telegram links or selling.',
  'Be kind. Explain, don’t mock — everyone is learning.',
  'Don’t post copyrighted tests or answer keys.',
];

function timeAgo(iso: string) {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return formatDate(iso);
}

export function ForumPage() {
  usePageMeta('Community forum', 'Ask questions and discuss IELTS, TOEIC and English with other learners. Every post is checked by our moderators.');
  const [params, setParams] = useSearchParams();
  const category = params.get('c') ?? '';
  const page = Number(params.get('page') ?? 0);
  const [q, setQ] = useState('');
  const [writing, setWriting] = useState(false);
  const { user } = useAuth();
  const { pathname } = useLocation();
  const cats = useQuery({ queryKey: ['forum-cats'], queryFn: forumApi.categories, staleTime: Infinity });
  const list = useQuery({ queryKey: ['forum', category, q, page], queryFn: () => forumApi.threads(category, q, page), placeholderData: keepPreviousData });

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
      <div className="min-w-0 space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold">Community forum</h1>
            <p className="mt-1 text-ink-soft">Ask about IELTS, TOEIC and English. Moderated, friendly, on-topic.</p>
          </div>
          {user ? (
            <button className="btn-primary" onClick={() => setWriting(true)}>
              + Ask a question
            </button>
          ) : (
            <Link className="btn-primary" to={`/login?next=${encodeURIComponent(pathname)}`}>
              Log in to post
            </Link>
          )}
        </div>

        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          <button className={!category ? 'chip-on shrink-0' : 'chip-off shrink-0'} onClick={() => setParams({})}>
            All topics
          </button>
          {ORDER.filter((c) => cats.data?.[c]).map((c) => (
            <button key={c} className={`${category === c ? 'chip-on' : 'chip-off'} shrink-0`} onClick={() => setParams({ c })}>
              {ICON[c]} {cats.data?.[c]}
            </button>
          ))}
        </div>
        <input className="input" placeholder="Search questions…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the forum" />

        {writing && cats.data && <NewThread categories={cats.data} initial={category} onClose={() => setWriting(false)} />}

        {list.isError && <ErrorBox error={list.error} />}
        {list.isPending ? (
          <Spinner />
        ) : list.data?.items.length === 0 ? (
          <div className="card p-10 text-center text-ink-soft">No questions here yet. Be the first to ask!</div>
        ) : (
          <ul className="card divide-y divide-ink/10">
            {list.data?.items.map((t) => (
              <li key={t.id}>
                <Link to={`/forum/${t.id}`} className="flex gap-4 p-4 transition hover:bg-ink/[0.03] sm:p-5">
                  <span className="mt-0.5 hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-paper-deep text-xl sm:flex">{ICON[t.category] ?? '💬'}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-snug">{t.title}</span>
                    <span className="mt-1 line-clamp-2 block text-sm text-ink-soft">{t.excerpt}</span>
                    <span className="mt-2 block text-xs text-ink-faint">
                      {cats.data?.[t.category]} · {t.author} · {timeAgo(t.lastActivityAt)}
                    </span>
                  </span>
                  <span className="shrink-0 text-center">
                    <span className="block font-display text-xl font-bold">{t.replyCount}</span>
                    <span className="text-[10px] uppercase tracking-wider text-ink-faint">replies</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {list.data && list.data.totalPages > 1 && (
          <div className="flex justify-center gap-3">
            <button className="btn-ghost" disabled={page === 0} onClick={() => setParams({ ...(category ? { c: category } : {}), page: String(page - 1) })}>
              ← Newer
            </button>
            <button className="btn-ghost" disabled={page + 1 >= list.data.totalPages} onClick={() => setParams({ ...(category ? { c: category } : {}), page: String(page + 1) })}>
              Older →
            </button>
          </div>
        )}
      </div>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <div className="card p-5">
          <h2 className="font-semibold">📜 Forum rules</h2>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            {RULES.map((r) => (
              <li key={r} className="flex gap-2">
                <span className="text-ok">✓</span>
                {r}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-ink-faint">New posts are checked automatically and by a moderator before they appear.</p>
        </div>
      </aside>
    </div>
  );
}

function NewThread({ categories, initial, onClose }: { categories: Record<string, string>; initial: string; onClose: () => void }) {
  const [category, setCategory] = useState(initial || 'writing');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const send = useMutation({ mutationFn: () => forumApi.create(category, title, body) });

  if (send.isSuccess) {
    return (
      <div className={`card p-5 ${send.data.status === 'REJECTED' ? 'border-accent/40' : 'border-ok/40'}`}>
        <p className="font-semibold">{send.data.status === 'REJECTED' ? 'Not posted' : 'Sent for review ✓'}</p>
        <p className="mt-1 text-sm text-ink-soft">{send.data.message}</p>
        <div className="mt-3 flex gap-2">
          {send.data.status !== 'REJECTED' && (
            <Link to={`/forum/${send.data.id}`} className="btn-ghost">
              View my post
            </Link>
          )}
          <button className="btn-ghost" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="card animate-rise space-y-3 p-5"
      onSubmit={(e) => {
        e.preventDefault();
        send.mutate();
      }}
    >
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Ask a question</h2>
        <button type="button" className="text-sm text-ink-soft" onClick={onClose}>
          Cancel
        </button>
      </div>
      <select className="input" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Topic">
        {ORDER.filter((c) => categories[c]).map((c) => (
          <option key={c} value={c}>
            {ICON[c]} {categories[c]}
          </option>
        ))}
      </select>
      <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} minLength={10} maxLength={160} required placeholder="Your question in one line, e.g. “How do I write an overview for a process diagram?”" />
      <textarea className="input min-h-[140px]" value={body} onChange={(e) => setBody(e.target.value)} minLength={20} maxLength={5000} required placeholder="Add details: what you tried, an example sentence, your target band…" />
      {send.isError && <ErrorBox error={send.error} />}
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs text-ink-faint">Checked by a moderator before it’s published.</span>
        <button className="btn-primary" disabled={send.isPending || title.trim().length < 10 || body.trim().length < 20}>
          {send.isPending ? 'Sending…' : 'Post question'}
        </button>
      </div>
    </form>
  );
}

export function ForumThreadPage() {
  const id = Number(useParams().id);
  const { user } = useAuth();
  const { pathname } = useLocation();
  const qc = useQueryClient();
  const { data, isPending, error } = useQuery({ queryKey: ['forum-thread', id], queryFn: () => forumApi.thread(id) });
  const [body, setBody] = useState('');
  const reply = useMutation({
    mutationFn: () => forumApi.reply(id, body),
    onSuccess: () => {
      setBody('');
      qc.invalidateQueries({ queryKey: ['forum-thread', id] });
    },
  });
  usePageMeta(data?.title);
  if (isPending) return <Spinner />;
  if (error) return <ErrorBox error={error} />;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to="/forum" className="text-sm text-ink-soft hover:text-ink">
        ← Forum
      </Link>
      <article className="card p-5 sm:p-6">
        {data.status !== 'APPROVED' && (
          <p className="mb-3 rounded-lg bg-warn/15 px-3 py-2 text-sm">⏳ Waiting for a moderator — only you can see this post for now.</p>
        )}
        <div className="text-xs font-semibold uppercase tracking-wider text-accent">
          {ICON[data.category]} {data.category.replace('-', ' ')}
        </div>
        <h1 className="mt-2 text-2xl font-bold leading-snug">{data.title}</h1>
        <div className="mt-1 text-sm text-ink-soft">
          {data.author} · {formatDate(data.createdAt)}
        </div>
        <p className="mt-4 whitespace-pre-line leading-relaxed">{data.body}</p>
      </article>

      <h2 className="text-lg font-semibold">{data.replies.filter((r) => r.status === 'APPROVED').length} replies</h2>
      <ul className="space-y-3">
        {data.replies.map((r) => (
          <li key={r.id} className={`card p-4 ${r.status !== 'APPROVED' ? 'opacity-70' : ''}`}>
            <div className="flex items-center gap-2 text-sm">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent/15 font-semibold text-accent-dark">{r.author.charAt(0)}</span>
              <span className="font-semibold">{r.author}</span>
              <span className="text-ink-faint">· {timeAgo(r.createdAt)}</span>
              {r.status !== 'APPROVED' && <span className="ml-auto rounded bg-warn/20 px-2 text-xs">pending review</span>}
            </div>
            <p className="mt-2 whitespace-pre-line pl-10 leading-relaxed">{r.body}</p>
          </li>
        ))}
      </ul>

      {data.status === 'APPROVED' &&
        (user ? (
          <form
            className="card space-y-3 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              reply.mutate();
            }}
          >
            <textarea className="input min-h-[110px]" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write a helpful answer…" maxLength={3000} required />
            {reply.data && <p className="text-sm text-ink-soft">{reply.data.message}</p>}
            {reply.isError && <ErrorBox error={reply.error} />}
            <div className="flex justify-end">
              <button className="btn-primary" disabled={reply.isPending || body.trim().length < 2}>
                {reply.isPending ? 'Sending…' : 'Reply'}
              </button>
            </div>
          </form>
        ) : (
          <p className="card p-5 text-sm">
            <Link to={`/login?next=${encodeURIComponent(pathname)}`} className="font-semibold text-accent">
              Log in
            </Link>{' '}
            to reply.
          </p>
        ))}
    </div>
  );
}
