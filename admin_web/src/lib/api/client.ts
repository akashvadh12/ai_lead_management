'use client';

import { auth } from '@/app/firebase';

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ApiEnvelope<T> {
  ok: boolean;
  data?: T;
  error?: { code?: string; message?: string; details?: unknown };
  meta?: { requestId?: string; nextCursor?: string | null; total?: number };
}

const DEFAULT_GET_CACHE_TTL_MS = 20_000;

interface CacheEntry {
  data: unknown;
  expiresAt: number;
}

const getCache = new Map<string, CacheEntry>();
const inFlightGets = new Map<string, Promise<unknown>>();

function normalizeUrl(path: string): string {
  return path.startsWith('/api/') ? path : `/api/v1${path.startsWith('/') ? path : `/${path}`}`;
}

function cacheKey(url: string): string {
  const uid = auth.currentUser?.uid ?? 'anon';
  return `${uid}:${url}`;
}

export function invalidateApiCache(pathPrefix?: string): void {
  if (!pathPrefix) {
    getCache.clear();
    return;
  }
  const normalized = normalizeUrl(pathPrefix);
  for (const key of getCache.keys()) {
    if (key.includes(normalized)) {
      getCache.delete(key);
    }
  }
}

export function readApiCache<T>(path: string): T | null {
  const entry = getCache.get(cacheKey(normalizeUrl(path)));
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    getCache.delete(cacheKey(normalizeUrl(path)));
    return null;
  }
  return entry.data as T;
}

function authNetworkMessage(err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err);
  if (/NAME_NOT_RESOLVED|Failed to fetch|NetworkError|ERR_NETWORK|timed out/i.test(msg)) {
    return 'Cannot reach Google Auth (securetoken.googleapis.com). Check DNS / VPN / internet, then refresh and try again.';
  }
  return msg || 'Could not refresh sign-in. Refresh the page and try again.';
}

async function idToken(user: NonNullable<typeof auth.currentUser>, forceRefresh: boolean): Promise<string> {
  // Prefer a still-valid cached token so a temporary DNS blip does not block every request.
  if (!forceRefresh) {
    try {
      const cached = await user.getIdTokenResult(false);
      if (new Date(cached.expirationTime).getTime() - Date.now() > 60_000) {
        return cached.token;
      }
    } catch {
      // Fall through to getIdToken.
    }
  }
  // Firebase Auth can hang when DNS fails; never block the UI forever.
  try {
    return await Promise.race([
      user.getIdToken(forceRefresh),
      new Promise<string>((_, reject) => {
        globalThis.setTimeout(() => reject(new Error('Auth token timed out. Refresh the page and try again.')), 8_000);
      }),
    ]);
  } catch (err) {
    throw new Error(authNetworkMessage(err));
  }
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<{ data: T; meta: { requestId?: string; nextCursor?: string | null; total?: number } }> {
  const currentUser = auth.currentUser;
  const url = normalizeUrl(path);
  const { json, ...rest } = init;
  const send = async (forceRefresh: boolean) => {
    const headers = new Headers(rest.headers);
    if (json !== undefined) headers.set('Content-Type', 'application/json');
    headers.delete('Authorization');
    // Prefer Bearer when Google Auth is reachable; on DNS/network failure fall back to
    // the HttpOnly __session cookie (same-origin) so the UI is not stuck forever.
    if (currentUser) {
      try {
        headers.set('Authorization', `Bearer ${await idToken(currentUser, forceRefresh)}`);
      } catch (err) {
        if (forceRefresh) throw err instanceof Error ? err : new Error(authNetworkMessage(err));
        // First attempt: continue without Bearer and rely on session cookie.
      }
    }
    return fetch(url, {
      ...rest,
      headers,
      credentials: 'same-origin',
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  };
  let res = await send(false);
  if (res.status === 401 && currentUser) res = await send(true);

  if (
    res.status === 401 &&
    typeof window !== 'undefined' &&
    !url.startsWith('/api/v1/auth/session') &&
    !window.location.pathname.startsWith('/login')
  ) {
    getCache.clear();
    void fetch('/api/v1/auth/session', { method: 'DELETE', credentials: 'same-origin' }).catch(() => {});
    if (currentUser) {
      void auth.signOut().catch(() => {});
    }
    const next = `${window.location.pathname}${window.location.search}`;
    const target = next && next !== '/' ? `/login?next=${encodeURIComponent(next)}` : '/login';
    window.location.assign(target);
  }

  const payload = (await res.json().catch(() => ({}))) as ApiEnvelope<T>;
  if (!res.ok || payload.ok === false) {
    throw new ApiClientError(
      res.status,
      payload.error?.code || 'API_ERROR',
      payload.error?.message || `Request failed (${res.status})`,
      payload.error?.details,
    );
  }

  return {
    data: payload.data as T,
    meta: payload.meta ?? {},
  };
}

export async function apiGet<T>(
  path: string,
  opts: { fresh?: boolean; ttlMs?: number } = {},
): Promise<T> {
  const url = normalizeUrl(path);
  const key = cacheKey(url);
  const now = Date.now();

  if (!opts.fresh) {
    const cached = getCache.get(key);
    if (cached && now < cached.expiresAt) {
      return cached.data as T;
    }
    const pending = inFlightGets.get(key);
    if (pending) {
      return pending as Promise<T>;
    }
  }

  const promise = apiRequest<T>(path, { method: 'GET' })
    .then((res) => {
      getCache.set(key, {
        data: res.data,
        expiresAt: Date.now() + (opts.ttlMs ?? DEFAULT_GET_CACHE_TTL_MS),
      });
      return res.data;
    })
    .finally(() => {
      if (inFlightGets.get(key) === promise) {
        inFlightGets.delete(key);
      }
    });

  inFlightGets.set(key, promise);
  return promise;
}

export function prefetchApiGet(path: string): void {
  const url = normalizeUrl(path);
  const key = cacheKey(url);
  const cached = getCache.get(key);
  if (cached && Date.now() < cached.expiresAt) return;
  if (inFlightGets.has(key)) return;
  void apiGet(path).catch(() => undefined);
}

export async function apiPost<T>(path: string, json?: unknown): Promise<T> {
  const res = await apiRequest<T>(path, { method: 'POST', json });
  getCache.clear();
  return res.data;
}

export async function apiPatch<T>(path: string, json?: unknown): Promise<T> {
  const res = await apiRequest<T>(path, { method: 'PATCH', json });
  getCache.clear();
  return res.data;
}

export async function apiPut<T>(path: string, json?: unknown): Promise<T> {
  const res = await apiRequest<T>(path, { method: 'PUT', json });
  getCache.clear();
  return res.data;
}

export async function apiDelete<T>(path: string): Promise<T> {
  const res = await apiRequest<T>(path, { method: 'DELETE' });
  getCache.clear();
  return res.data;
}
