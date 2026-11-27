import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { Spinner } from './Feedback';

/** Logged-in users only; with role="ADMIN", admins only (others see a 403 message). */
export default function RequireAuth({ children, role }: { children: ReactNode; role?: 'ADMIN' }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Spinner />;
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  if (role && user.role !== role) {
    return (
      <div className="py-24 text-center">
        <h1 className="text-3xl font-bold">Admins only</h1>
        <p className="mt-2 text-ink-soft">Your account doesn't have access to this page.</p>
      </div>
    );
  }
  return <>{children}</>;
}
