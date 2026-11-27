import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { notificationApi } from '../api/endpoints';
import type { AppNotification } from '../api/schemas';
import { useAuth } from '../lib/auth';
import { live, useLive } from '../lib/live';

const ICONS: Record<string, string> = { FORUM: '💬', TUTOR: '🧑‍🏫', PAYMENT: '💳', STORY: '🏆', PREMIUM: '⭐', STREAK: '🔥', WEEKLY: '📈' };

function ago(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return `${Math.floor(s / 86400)} d ago`;
}

/** Bell with unread count. New notifications arrive instantly over the live socket. */
export default function NotificationBell() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [toast, setToast] = useState<AppNotification | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const inbox = useQuery({ queryKey: ['notifications'], queryFn: notificationApi.inbox, enabled: !!user, staleTime: 60_000 });

  // Tell the socket who we are whenever the signed-in user changes.
  useEffect(() => {
    if (user) {
      live.connect();
      live.authenticate();
    }
  }, [user]);

  useLive(['notification'], (m) => {
    qc.invalidateQueries({ queryKey: ['notifications'] });
    setToast(m.notification as AppNotification);
  });

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  if (!user) return null;
  const unread = inbox.data?.unread ?? 0;

  const toggle = () => {
    setOpen((v) => !v);
    if (!open && unread > 0) {
      notificationApi.readAll().then(() => qc.invalidateQueries({ queryKey: ['notifications'] }));
    }
  };

  return (
    <div className="relative" ref={ref}>
      <button
        className="relative flex h-10 w-10 items-center justify-center rounded-lg text-lg hover:bg-ink/5"
        onClick={toggle}
        aria-label={unread ? `Notifications (${unread} unread)` : 'Notifications'}
        aria-expanded={open}
      >
        🔔
        {unread > 0 && (
          <span className="absolute right-1 top-1 min-w-[18px] rounded-full bg-accent px-1 text-center text-[10px] font-bold leading-[18px] text-white">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="animate-rise fixed inset-x-3 top-16 z-50 max-h-[70vh] overflow-y-auto rounded-2xl border border-ink/10 bg-card p-2 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-80">
          <div className="px-3 py-2 text-sm font-semibold">Notifications</div>
          {(inbox.data?.items ?? []).length === 0 ? (
            <p className="px-3 pb-4 pt-1 text-sm text-ink-soft">Nothing yet. We'll tell you when a tutor grades your work or someone answers your question.</p>
          ) : (
            inbox.data!.items.map((n) => (
              <Link
                key={n.id}
                to={n.link ?? '#'}
                onClick={() => setOpen(false)}
                className={`flex gap-3 rounded-xl px-3 py-2.5 hover:bg-ink/5 ${n.read ? '' : 'bg-accent/5'}`}
              >
                <span className="text-lg">{ICONS[n.kind] ?? '🔔'}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{n.title}</span>
                  {n.body && <span className="block text-xs text-ink-soft">{n.body}</span>}
                  <span className="mt-0.5 block text-[11px] text-ink-faint">{ago(n.createdAt)}</span>
                </span>
              </Link>
            ))
          )}
        </div>
      )}
      {toast && (
        <Link
          to={toast.link ?? '#'}
          onClick={() => setToast(null)}
          className="animate-rise fixed bottom-24 left-1/2 z-50 flex w-[min(92vw,380px)] -translate-x-1/2 gap-3 rounded-2xl border border-ink/10 bg-card p-4 shadow-2xl"
          role="status"
        >
          <span className="text-xl">{ICONS[toast.kind] ?? '🔔'}</span>
          <span>
            <span className="block text-sm font-semibold">{toast.title}</span>
            {toast.body && <span className="block text-xs text-ink-soft">{toast.body}</span>}
          </span>
        </Link>
      )}
    </div>
  );
}
