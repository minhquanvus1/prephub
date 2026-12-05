import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { ThemeToggle } from '../lib/theme';
import { LangToggle, useT } from '../lib/i18n';
import NotificationBell from './NotificationBell';
import CookieConsent from './CookieConsent';

export default function Layout() {
  const { t } = useT();

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <CookieConsent />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:py-8">
        <Outlet />
      </main>
      <footer className="mt-16 border-t border-ink/10 bg-card">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <div className="font-display text-xl font-bold">
              Go<span className="text-accent">IELTS</span>
            </div>
            <p className="mt-2 text-sm text-ink-soft">{t('Free IELTS and TOEIC practice for all four skills, with instant scoring and band feedback.')}</p>
          </div>
          <FooterCol
            title="Practise"
            links={[
              ['Listening tests', '/tests?skill=LISTENING'],
              ['Reading tests', '/tests?skill=READING'],
              ['Writing tasks', '/tests?skill=WRITING'],
              ['Speaking tasks', '/tests?skill=SPEAKING'],
              ['Dictation & shadowing', '/dictation'],
              ['Shorts', '/shorts'],
              ['Vocabulary games', '/games'],
              ['Success stories', '/stories'],
              ['Community forum', '/forum'],
              ['Live classroom games', '/live'],
              ['Premium', '/premium'],
            ]}
          />
          <FooterCol
            title="Luyện thi"
            links={[
              ['Học IELTS từ đầu', '/hoc-ielts'],
              ['Learn IELTS online', '/learn-ielts'],
              ['Luyện thi IELTS online', '/luyen-thi-ielts'],
              ['Đề IELTS Reading có đáp án', '/de-thi-ielts-reading'],
              ['Luyện nghe IELTS Listening', '/de-thi-ielts-listening'],
              ['IELTS Writing Task 1 & 2', '/bai-mau-ielts-writing'],
              ['Luyện nói IELTS Speaking', '/ielts-speaking'],
              ['Luyện thi TOEIC', '/luyen-thi-toeic'],
            ]}
          />
          <FooterCol
            title="Your account"
            links={[
              ['My results', '/me'],
              ['Sign up free', '/register'],
              ['Log in', '/login'],
              ['Terms of service', '/terms'],
              ['Privacy policy', '/privacy'],
            ]}
          />
          <div>
            <div className="mb-3 text-sm font-semibold">{t('Need help?')}</div>
            <p className="text-sm text-ink-soft">{t('Click “Ask GoIELTS AI” at the bottom right for tips, study plans and help using the site.')}</p>
          </div>
        </div>
        <div className="border-t border-ink/10 px-4 py-5 text-center text-xs text-ink-faint">
          {t('© GoIELTS · Practice content is original sample material; scores are estimates. IELTS is a registered trademark of the University of Cambridge, the British Council and IDP Education Australia. TOEIC is a registered trademark of ETS. This site is not affiliated with or endorsed by them.')}
        </div>
      </footer>
    </div>
  );
}

function FooterCol({ title, links }: { title: string; links: [string, string][] }) {
  const { t } = useT();
  return (
    <div>
      <div className="mb-3 text-sm font-semibold">{t(title)}</div>
      <ul className="space-y-2 text-sm">
        {links.map(([label, to]) => (
          <li key={label}>
            <Link to={to} className="text-ink-soft hover:text-accent">
              {t(label)}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

type NavItem = { to: string; label: string; icon: string; end?: boolean };
const PRIMARY: NavItem[] = [
  { to: '/tests', label: 'Tests', icon: '📚', end: true },
  { to: '/dictation', label: 'Dictation', icon: '✍️' },
  { to: '/games', label: 'Games', icon: '🎮' },
  { to: '/shorts', label: 'Shorts', icon: '🎬' },
  { to: '/forum', label: 'Forum', icon: '💬' },
  { to: '/live', label: 'Live', icon: '📡' },
];
const MORE: NavItem[] = [
  { to: '/tests?skill=LISTENING', label: 'Listening', icon: '🎧' },
  { to: '/tests?skill=READING', label: 'Reading', icon: '📖' },
  { to: '/tests?skill=WRITING', label: 'Writing', icon: '✍️' },
  { to: '/tests?skill=SPEAKING', label: 'Speaking', icon: '🎤' },
  { to: '/stories', label: 'Success stories', icon: '🏆' },
  { to: '/premium', label: 'Premium', icon: '⭐' },
];

/**
 * Header that fits every screen: full menu on laptops/desktops, a compact bar + slide-down menu on phones and tablets.
 */
function SiteHeader() {
  const { t } = useT();
  const { user, ready, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [menu, setMenu] = useState(false);
  const [more, setMore] = useState(false);
  const [account, setAccount] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  // Close menus on navigation and on outside click / Escape.
  useEffect(() => {
    setMenu(false);
    setMore(false);
    setAccount(false);
  }, [pathname, search]);
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (!moreRef.current?.contains(e.target as Node)) setMore(false);
      if (!accountRef.current?.contains(e.target as Node)) setAccount(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (setMore(false), setAccount(false), setMenu(false));
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, []);
  useEffect(() => {
    document.body.style.overflow = menu ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [menu]);

  const accountLinks: NavItem[] = user
    ? [
        { to: '/me', label: 'My results', icon: '📈' },
        { to: '/account', label: 'Account & password', icon: '⚙️' },
        ...(user.role === 'TUTOR' || user.role === 'ADMIN' ? [{ to: '/tutor', label: 'Tutor workspace', icon: '🧑‍🏫' }] : []),
        ...(user.role === 'ADMIN' ? [{ to: '/admin', label: 'Admin', icon: '🛠️' }] : []),
      ]
    : [];
  const doLogout = async () => {
    await logout();
    navigate('/');
  };
  const link = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap rounded-lg px-2.5 py-2 text-sm font-medium transition xl:px-3 ${isActive ? 'bg-ink/5 text-ink' : 'text-ink-soft hover:bg-ink/5 hover:text-ink'}`;

  return (
    <header className="sticky top-0 z-30 border-b border-ink/10 bg-paper/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-2 px-4">
        <Link to="/" className="flex shrink-0 items-center gap-2 font-display text-xl font-bold tracking-tight">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-base text-white">G</span>
          <span className="hidden min-[380px]:inline">
            Go<span className="text-accent">IELTS</span>
          </span>
        </Link>

        {/* Laptop / desktop */}
        <nav className="ml-4 hidden items-center gap-1 lg:flex" aria-label="Main">
          {PRIMARY.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={link}>
              {t(n.label)}
            </NavLink>
          ))}
          <div className="relative" ref={moreRef}>
            <button className="whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium text-ink-soft hover:bg-ink/5 hover:text-ink" onClick={() => setMore((v) => !v)} aria-expanded={more}>
              {t('More')} ▾
            </button>
            {more && (
              <div className="animate-rise absolute left-0 top-full mt-2 w-56 rounded-2xl border border-ink/10 bg-card p-2 shadow-xl">
                {MORE.map((n) => (
                  <Link key={n.to} to={n.to} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-ink/5">
                    <span>{n.icon}</span>
                    {t(n.label)}
                  </Link>
                ))}
              </div>
            )}
          </div>
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link to="/premium" className="hidden whitespace-nowrap rounded-full bg-gradient-to-r from-amber-400 to-orange-500 px-3 py-1.5 text-xs font-bold text-white shadow sm:inline-flex">
            ⭐ Premium
          </Link>
          <LangToggle />
          <ThemeToggle />
          <NotificationBell />
          {!ready ? null : user ? (
            <div className="relative hidden lg:block" ref={accountRef}>
              <button
                className="flex items-center gap-2 rounded-full border border-ink/10 py-1 pl-1 pr-3 text-sm hover:border-ink/30"
                onClick={() => setAccount((v) => !v)}
                aria-expanded={account}
                aria-label={t('Account menu')}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent font-semibold text-white">{user.displayName.charAt(0).toUpperCase()}</span>
                <span className="max-w-[120px] truncate">{user.displayName}</span>
              </button>
              {account && (
                <div className="animate-rise absolute right-0 top-full mt-2 w-56 rounded-2xl border border-ink/10 bg-card p-2 shadow-xl">
                  {accountLinks.map((n) => (
                    <Link key={n.to} to={n.to} className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm hover:bg-ink/5">
                      <span>{n.icon}</span>
                      {t(n.label)}
                    </Link>
                  ))}
                  <button onClick={doLogout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm text-accent hover:bg-accent/5">
                    <span>↩</span> {t('Log out')}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link to="/login" className="btn-ghost">
                {t('Log in')}
              </Link>
              <Link to="/register" className="btn-primary">
                {t('Sign up free')}
              </Link>
            </div>
          )}
          <button
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-ink/15 text-xl lg:hidden"
            onClick={() => setMenu((v) => !v)}
            aria-label={menu ? t('Close menu') : t('Open menu')}
            aria-expanded={menu}
          >
            {menu ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {/* Phones & tablets: full-height menu (portalled to <body>: the header's backdrop blur would otherwise trap a fixed panel) */}
      {menu && createPortal(
        <div className="animate-rise fixed inset-x-0 bottom-0 top-16 z-40 overflow-y-auto border-t border-ink/10 bg-paper px-4 pb-10 pt-4 lg:hidden">
          {!user && ready && (
            <div className="mb-4 grid grid-cols-2 gap-2">
              <Link to="/login" className="btn-ghost">
                {t('Log in')}
              </Link>
              <Link to="/register" className="btn-primary">
                {t('Sign up free')}
              </Link>
            </div>
          )}
          {user && (
            <div className="mb-4 flex items-center gap-3 rounded-2xl bg-card p-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent font-semibold text-white">{user.displayName.charAt(0).toUpperCase()}</span>
              <span className="flex-1 font-semibold">{user.displayName}</span>
              <button onClick={doLogout} className="text-sm text-accent">
                {t('Log out')}
              </button>
            </div>
          )}
          <MenuGroup title="Practise" items={[{ to: '/', label: 'Home', icon: '🏠', end: true }, ...PRIMARY]} />
          <MenuGroup title="Skills" items={MORE.slice(0, 4)} grid />
          <MenuGroup title="More" items={[...MORE.slice(4), ...accountLinks]} />
        </div>,
        document.body,
      )}
    </header>
  );
}

function MenuGroup({ title, items, grid }: { title: string; items: NavItem[]; grid?: boolean }) {
  const { t } = useT();
  return (
    <div className="mb-5">
      <div className="mb-2 px-1 text-xs font-semibold uppercase tracking-wider text-ink-faint">{t(title)}</div>
      <div className={grid ? 'grid grid-cols-2 gap-2 sm:grid-cols-4' : 'grid gap-1 sm:grid-cols-2'}>
        {items.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) =>
              `flex min-h-[48px] items-center gap-3 rounded-xl px-4 text-base ${grid ? 'bg-card shadow-sm' : ''} ${isActive ? 'bg-ink/5 font-semibold' : 'hover:bg-ink/5'}`
            }
          >
            <span className="text-xl">{n.icon}</span>
            {t(n.label)}
          </NavLink>
        ))}
      </div>
    </div>
  );
}
