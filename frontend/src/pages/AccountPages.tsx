import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { accountApi } from '../api/endpoints';
import { ErrorBox, Spinner } from '../components/Feedback';
import { useAuth } from '../lib/auth';
import { usePageMeta } from '../lib/usePageMeta';
import { AuthCard, Field } from './AuthPages';

export function ForgotPasswordPage() {
  usePageMeta('Forgot password', 'Reset your GoIELTS password.');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await accountApi.forgot(email.trim());
      setSent(true);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title="Forgot your password?">
      {sent ? (
        <div className="space-y-4">
          <div className="rounded-xl bg-ok/10 p-4 text-sm">
            📬 If <b>{email}</b> has a GoIELTS account, we've sent a link to choose a new password. It works for 30 minutes. Check your spam folder too.
          </div>
          <Link to="/login" className="btn-ghost w-full">
            Back to log in
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <p className="text-sm text-ink-soft">Enter the email you signed up with and we'll send you a reset link.</p>
          <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="email" />
          {error !== null && <ErrorBox error={error} />}
          <button className="btn-primary w-full py-3" disabled={busy}>
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
          <p className="text-center text-sm">
            <Link to="/login" className="font-semibold text-accent">
              Back to log in
            </Link>
          </p>
        </form>
      )}
    </AuthCard>
  );
}

export function ResetPasswordPage() {
  usePageMeta('Choose a new password', 'Set a new GoIELTS password.');
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { setAuth } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError(new Error('Password must be at least 8 characters.'));
    if (password !== confirm) return setError(new Error("The two passwords don't match."));
    setBusy(true);
    setError(null);
    try {
      setAuth(await accountApi.reset(token, password));
      navigate('/me', { replace: true });
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  if (!token)
    return (
      <AuthCard title="Link not valid">
        <p className="text-sm text-ink-soft">This page needs the link from your email.</p>
        <Link to="/forgot-password" className="btn-primary mt-4 w-full">
          Send a new link
        </Link>
      </AuthCard>
    );

  return (
    <AuthCard title="Choose a new password">
      <form onSubmit={onSubmit} className="space-y-4">
        <Field label="New password (8+ characters)" type="password" value={password} onChange={setPassword} autoComplete="new-password" />
        <Field label="Repeat new password" type="password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
        {error !== null && <ErrorBox error={error} />}
        <button className="btn-primary w-full py-3" disabled={busy}>
          {busy ? 'Saving…' : 'Save and log in'}
        </button>
        <p className="text-xs text-ink-faint">For your security, you'll be logged out on your other devices.</p>
      </form>
    </AuthCard>
  );
}

export function VerifyEmailPage() {
  usePageMeta('Confirm email', 'Confirm your GoIELTS email address.');
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { updateUser } = useAuth();
  const [state, setState] = useState<'working' | 'done' | 'failed'>(token ? 'working' : 'failed');
  const [error, setError] = useState<unknown>(null);
  const once = useRef(false);

  useEffect(() => {
    if (!token || once.current) return;
    once.current = true; // the token is single-use: don't send it twice in React strict mode
    accountApi
      .verify(token)
      .then((u) => {
        updateUser(u);
        setState('done');
      })
      .catch((err) => {
        setError(err);
        setState('failed');
      });
  }, [token, updateUser]);

  return (
    <AuthCard title="Confirm your email">
      {state === 'working' && <Spinner label="Confirming…" />}
      {state === 'done' && (
        <div className="space-y-4">
          <div className="rounded-xl bg-ok/10 p-4 text-sm">✅ Your email is confirmed. Thanks!</div>
          <Link to="/tests" className="btn-primary w-full">
            Start practising
          </Link>
        </div>
      )}
      {state === 'failed' && (
        <div className="space-y-4">
          {error !== null ? <ErrorBox error={error} /> : <p className="text-sm text-ink-soft">This page needs the link from your email.</p>}
          <Link to="/account" className="btn-ghost w-full">
            Send a new link from your account
          </Link>
        </div>
      )}
    </AuthCard>
  );
}

/** Account settings: email confirmation status and password change. */
export function AccountPage() {
  usePageMeta('Account', 'Your GoIELTS account settings.');
  const { user, setAuth } = useAuth();
  const [sent, setSent] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [resendError, setResendError] = useState<unknown>(null);
  if (!user) return null;

  const resend = async () => {
    setResendError(null);
    try {
      await accountApi.resendVerification();
      setSent(true);
    } catch (err) {
      setResendError(err);
    }
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (next.length < 8) return setError(new Error('New password must be at least 8 characters.'));
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      setAuth(await accountApi.changePassword(current, next));
      setSaved(true);
      setCurrent('');
      setNext('');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <h1 className="text-3xl font-bold">Account</h1>
      <section className="card space-y-3 p-6">
        <div className="text-sm text-ink-soft">Signed in as</div>
        <div className="text-lg font-semibold">{user.displayName}</div>
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span>{user.email}</span>
          {user.emailVerified ? (
            <span className="rounded-full bg-ok/15 px-2 py-0.5 text-xs font-semibold text-ok">Confirmed</span>
          ) : (
            <span className="rounded-full bg-warn/20 px-2 py-0.5 text-xs font-semibold">Not confirmed</span>
          )}
        </div>
        {!user.emailVerified && (
          <div className="rounded-xl bg-warn/10 p-4 text-sm">
            Confirm your email so you can reset your password if you forget it.
            <div className="mt-3">
              {sent ? (
                <span className="font-semibold">📬 Sent — check your inbox (and spam).</span>
              ) : (
                <button className="btn-primary" onClick={resend}>
                  Send confirmation email
                </button>
              )}
            </div>
            {resendError !== null && <div className="mt-2"><ErrorBox error={resendError} /></div>}
          </div>
        )}
      </section>
      <section className="card p-6">
        <h2 className="mb-4 text-lg font-bold">Change password</h2>
        <form onSubmit={onSubmit} className="space-y-4">
          <Field label="Current password" type="password" value={current} onChange={setCurrent} autoComplete="current-password" />
          <Field label="New password (8+ characters)" type="password" value={next} onChange={setNext} autoComplete="new-password" />
          {error !== null && <ErrorBox error={error} />}
          {saved && <div className="rounded-lg bg-ok/10 px-3 py-2 text-sm">✅ Password changed. Your other devices have been logged out.</div>}
          <button className="btn-primary" disabled={busy}>
            {busy ? 'Saving…' : 'Change password'}
          </button>
          <p className="text-xs text-ink-faint">
            Signed up with Google or Facebook? Use{' '}
            <Link to="/forgot-password" className="underline">
              Forgot password
            </Link>{' '}
            to set one.
          </p>
        </form>
      </section>
    </div>
  );
}
