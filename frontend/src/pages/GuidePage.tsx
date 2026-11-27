import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { guideApi } from '../api/endpoints';
import { ErrorBox, Spinner } from '../components/Feedback';
import { ApiError } from '../api/client';
import { usePageMeta } from '../lib/usePageMeta';
import NotFoundPage from './NotFoundPage';

/** Vietnamese guide pages (/luyen-thi-ielts, /de-thi-ielts-reading…). The server renders the same text for Google. */
export default function GuidePage() {
  const { guide = '' } = useParams();
  const q = useQuery({ queryKey: ['guide', guide], queryFn: () => guideApi.get(guide), retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2, staleTime: 10 * 60_000 });
  usePageMeta(q.data?.guide.title.replace(/ \| GoIELTS$/, ''), q.data?.guide.description);

  if (q.isLoading) return <Spinner label="Loading…" />;
  // Only a real 404 is "not found"; a network or server error must not look like a missing page (Google reads it as a soft 404).
  if (q.isError && !(q.error instanceof ApiError && q.error.status === 404)) return <ErrorBox error={q.error} />;
  if (!q.data) return <NotFoundPage />;
  const g = q.data.guide;
  const vi = g.lang === 'vi';

  return (
    <article lang={g.lang} className="mx-auto max-w-3xl space-y-8">
      <header className="space-y-3">
        <nav className="text-sm text-ink-soft">
          <Link to="/" className="hover:underline">
            GoIELTS
          </Link>{' '}
          › {g.h1}
        </nav>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">{g.h1}</h1>
        <p className="text-lg text-ink-soft">{g.description}</p>
      </header>
      <div className="space-y-4 leading-relaxed">
        {g.paragraphs.map((p, i) => (
          // Trusted text written by the GoIELTS team (may contain <b>/<i>).
          <p key={i} dangerouslySetInnerHTML={{ __html: p }} />
        ))}
      </div>
      {q.data.related.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">{vi ? 'Bài luyện tập' : 'Practice'}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {q.data.related.map((r) => (
              <Link key={r.href} to={r.href} className="card pressable flex items-center justify-between gap-3 p-4 hover:shadow-md">
                <span className="font-medium">{r.title}</span>
                <span aria-hidden>→</span>
              </Link>
            ))}
          </div>
        </section>
      )}
      {g.faq.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-bold">{vi ? 'Câu hỏi thường gặp' : 'Frequently asked questions'}</h2>
          <div className="space-y-2">
            {g.faq.map((f) => (
              <details key={f.q} className="card p-4">
                <summary className="cursor-pointer font-semibold">{f.q}</summary>
                <p className="mt-2 text-ink-soft">{f.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}
      <div className="card flex flex-wrap items-center justify-between gap-3 bg-accent/5 p-6">
        <div>
          <div className="font-bold">{vi ? 'Bắt đầu luyện ngay — miễn phí' : 'Start practising now — free'}</div>
          <div className="text-sm text-ink-soft">{vi ? 'Làm một đề đầy đủ để biết band điểm hiện tại của bạn.' : 'Take one full test to find your current band.'}</div>
        </div>
        <Link to="/tests" className="btn-primary">
          {vi ? 'Xem tất cả đề thi' : 'See all tests'}
        </Link>
      </div>
    </article>
  );
}
