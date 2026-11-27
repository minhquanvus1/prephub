import type { z } from 'zod';
import { AuthResponse } from './schemas';

const BASE = '/api/v1';

/** Access token lives in memory only. The refresh token is an httpOnly cookie the browser sends to /api/v1/auth. */
let accessToken: string | null = null;
let onAuthChange: ((auth: AuthResponse | null) => void) | null = null;
let refreshing: Promise<AuthResponse | null> | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export function subscribeAuth(listener: (auth: AuthResponse | null) => void) {
  onAuthChange = listener;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** One refresh at a time, shared by all requests that got a 401. */
export function refreshSession(): Promise<AuthResponse | null> {
  refreshing ??= fetch(`${BASE}/auth/refresh`, { method: 'POST', credentials: 'include' })
    .then(async (res) => {
      if (!res.ok) return null;
      return AuthResponse.parse(await res.json());
    })
    .catch(() => null)
    .then((auth) => {
      setAccessToken(auth?.accessToken ?? null);
      onAuthChange?.(auth);
      return auth;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

type Options = { method?: string; body?: unknown; retry?: boolean };

async function send(path: string, { method = 'GET', body, retry = true }: Options): Promise<Response> {
  const headers: Record<string, string> = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  if (res.status === 401 && retry && !path.startsWith('/auth/')) {
    const auth = await refreshSession();
    if (auth) return send(path, { method, body, retry: false });
  }
  if (!res.ok) {
    let message = res.statusText || 'Request failed';
    try {
      const problem = await res.json();
      message = problem.detail ?? problem.title ?? message;
    } catch {
      // not JSON
    }
    throw new ApiError(res.status, message);
  }
  return res;
}

export async function api<S extends z.ZodTypeAny>(path: string, schema: S, options: Options = {}): Promise<z.infer<S>> {
  const res = await send(path, options);
  return schema.parse(await res.json());
}

export async function apiNoContent(path: string, options: Options = {}): Promise<void> {
  await send(path, options);
}
