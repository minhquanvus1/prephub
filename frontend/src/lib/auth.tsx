import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { refreshSession, setAccessToken, subscribeAuth } from '../api/client';
import { authApi } from '../api/endpoints';
import { track } from './analytics';
import type { AuthResponse, UserView } from '../api/schemas';

type AuthState = {
  user: UserView | null;
  /** False until the first silent refresh finishes, so pages don't flash "logged out". */
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, displayName: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Use a sign-in the server already issued (password reset, password change). */
  setAuth: (auth: AuthResponse) => void;
  /** Update the signed-in user's details (e.g. after confirming their email). */
  updateUser: (user: UserView) => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserView | null>(null);
  const [ready, setReady] = useState(false);

  const apply = useCallback((auth: AuthResponse | null) => {
    setAccessToken(auth?.accessToken ?? null);
    setUser(auth?.user ?? null);
  }, []);

  useEffect(() => {
    subscribeAuth((auth) => setUser(auth?.user ?? null));
    refreshSession().finally(() => setReady(true));
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      ready,
      login: async (email, password) => {
        apply(await authApi.login(email, password));
        track('login', { method: 'email' });
      },
      register: async (email, password, displayName) => {
        apply(await authApi.register(email, password, displayName));
        track('sign_up', { method: 'email' });
      },
      logout: async () => {
        await authApi.logout().catch(() => undefined);
        apply(null);
      },
      setAuth: (auth) => apply(auth),
      updateUser: (u) => setUser((cur) => (cur && cur.id === u.id ? u : cur)),
    }),
    [user, ready, apply],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
