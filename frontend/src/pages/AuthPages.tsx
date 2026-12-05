import { useQuery } from '@tanstack/react-query';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { refreshSession } from '../api/client';
import { socialApi } from '../api/endpoints';
import { ErrorBox, Spinner } from '../components/Feedback';
import { translate, useLang } from '../lib/i18n';
import { useAuth } from '../lib/auth';

/** Only allow same-site redirects after login. */
function useNext() {
  const [params] = useSearchParams();
  const next = params.get('next') ?? '/';
  return next.startsWith('/') && !next.startsWith('//') ? next : '/';
}

export function LoginPage() {
  useLang(); // re-render when the language changes
  const { login } = useAuth();
  const navigate = useNavigate();
  const next = useNext();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title="Welcome back">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
        <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" />
        <div className="-mt-2 text-right">
          <Link to="/forgot-password" className="text-sm font-medium text-accent hover:underline">
            {translate('Forgot password?')}
          </Link>
        </div>
        {error !== null && <ErrorBox error={error} />}
        <button className="btn-primary w-full py-3" disabled={busy}>
          {busy ? translate('Logging in…') : translate('Log in')}
        </button>
      </form>
      <SocialButtons next={next} />
      <p className="mt-6 text-center text-sm text-ink-soft">
        {translate('New here?')}{' '}
        <Link to={`/register?next=${encodeURIComponent(next)}`} className="font-semibold text-accent">
          {translate('Create an account')}
        </Link>
      </p>
    </AuthCard>
  );
}

export function RegisterPage() {
  useLang(); // re-render when the language changes
  const { register } = useAuth();
  const navigate = useNavigate();
  const next = useNext();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!agree) {
      setError(new Error(translate('Please accept the Terms of Service and Privacy Policy.')));
      return;
    }
    if (password.length < 8) {
      setError(new Error(translate('Password must be at least 8 characters')));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await register(email, password, displayName);
      navigate(next, { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title="Create your account">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="Name" value={displayName} onChange={setDisplayName} autoComplete="name" />
        <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
        <Field label="Password (8+ characters)" type="password" value={password} onChange={setPassword} autoComplete="new-password" />
        <label className="flex items-start gap-3 text-sm text-ink-soft">
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-accent" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span>
            {translate('I agree to the')}{' '}
            <Link to="/terms" target="_blank" className="font-semibold text-accent underline">
              {translate('Terms of Service')}
            </Link>{' '}
            {translate('and')}{' '}
            <Link to="/privacy" target="_blank" className="font-semibold text-accent underline">
              {translate('Privacy Policy')}
            </Link>
            {translate(', including how my practice data is processed.')}
          </span>
        </label>
        {error !== null && <ErrorBox error={error} />}
        <button className="btn-primary w-full py-3" disabled={busy}>
          {busy ? translate('Creating account…') : translate('Sign up')}
        </button>
      </form>
      <SocialButtons next={next} />
      <p className="mt-3 text-center text-xs text-ink-faint">
        {translate('Continuing with Google or Facebook means you accept the')} <Link to="/terms" className="underline">{translate('Terms')}</Link> {translate('and')}{' '}
        <Link to="/privacy" className="underline">{translate('Privacy Policy')}</Link>.
      </p>
      <p className="mt-6 text-center text-sm text-ink-soft">
        {translate('Already have an account?')}{' '}
        <Link to={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-accent">
          {translate('Log in')}
        </Link>
      </p>
    </AuthCard>
  );
}

export function AuthCard({ title, children }: { title: string; children: ReactNode }) {
  useLang(); // re-render when the language changes
  return (
    <div className="mx-auto max-w-md py-4 sm:py-8">
      <div className="card p-6 sm:p-8">
        <h1 className="mb-6 text-2xl font-bold">{translate(title)}</h1>
        {children}
      </div>
    </div>
  );
}

export function Field(props: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
  autoComplete?: string;
}) {
  useLang(); // re-render when the language changes
  const id = props.label.toLowerCase().replace(/\W+/g, '-');
  return (
    <div>
      <label htmlFor={id} className="label">
        {translate(props.label)}
      </label>
      <input
        id={id}
        className="input"
        type={props.type ?? 'text'}
        value={props.value}
        onChange={(e) => props.onChange(e.target.value)}
        autoComplete={props.autoComplete}
        required
      />
    </div>
  );
}

/** "Continue with Google / Facebook": shown only for providers the server has switched on. */
function SocialButtons({ next }: { next: string }) {
  useLang(); // re-render when the language changes
  const { data } = useQuery({ queryKey: ['providers'], queryFn: socialApi.providers, staleTime: Infinity, retry: false });
  const [params] = useSearchParams();
  const err = params.get('social');
  if (!data || (!data.google && !data.facebook)) return null;
  const go = (p: string) => {
    try {
      sessionStorage.setItem('goielts-after-login', next);
    } catch {
      // ignore
    }
    window.location.href = `/oauth2/authorization/${p}`;
  };
  return (
    <div className="mt-5 space-y-2">
      <div className="flex items-center gap-3 text-xs text-ink-faint">
        <span className="h-px flex-1 bg-ink/10" /> {translate('or')} <span className="h-px flex-1 bg-ink/10" />
      </div>
      {err && (
        <p className="rounded-lg bg-accent/10 px-3 py-2 text-sm text-accent-dark">
          {err === 'noemail' ? translate('We need your email address — please allow email access, or sign up with email.') : translate('Social login failed. Please try again.')}
        </p>
      )}
      {data.google && (
        <button type="button" className="btn-ghost w-full" onClick={() => go('google')}>
          <svg viewBox="0 0 48 48" className="h-5 w-5" aria-hidden><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
          {translate('Continue with Google')}
        </button>
      )}
      {data.facebook && (
        <button type="button" className="btn w-full bg-[#1877F2] text-white hover:bg-[#166fe5]" onClick={() => go('facebook')}>
          <span className="font-bold">f</span> {translate('Continue with Facebook')}
        </button>
      )}
    </div>
  );
}

/** Landing page after Google/Facebook: the server has set the session cookie; log in silently and continue. */
export function SocialCallbackPage() {
  useLang(); // re-render when the language changes
  const navigate = useNavigate();
  useEffect(() => {
    refreshSession().then((auth) => {
      let next = '/';
      try {
        next = sessionStorage.getItem('goielts-after-login') ?? '/';
        sessionStorage.removeItem('goielts-after-login');
      } catch {
        // ignore
      }
      navigate(auth ? (next.startsWith('/') && !next.startsWith('//') ? next : '/') : '/login?social=failed', { replace: true });
    });
  }, [navigate]);
  return <Spinner label={translate('Signing you in…')} />;
}
