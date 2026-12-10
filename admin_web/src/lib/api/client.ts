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

export async function apiRequest<T>(
  path: string,
  init: RequestInit & { json?: unknown } = {},
): Promise<{ data: T; meta: { requestId?: string; nextCursor?: string | null; total?: number } }> {
  const currentUser = auth.currentUser;
  const url = path.startsWith('/api/') ? path : `/api/v1${path.startsWith('/') ? path : `/${path}`}`;
  const send = async (forceRefresh: boolean) => {
    const headers = new Headers(init.headers);
    if (init.json !== undefined) headers.set('Content-Type', 'application/json');
    if (currentUser) {
      headers.set('Authorization', `Bearer ${await currentUser.getIdToken(forceRefresh)}`);
    } else {
      headers.delete('Authorization');
    }
    return fetch(url, {
      ...init,
      headers,
      credentials: 'same-origin',
      body: init.json !== undefined ? JSON.stringify(init.json) : init.body,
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

export async function apiGet<T>(path: string): Promise<T> {
  const res = await apiRequest<T>(path, { method: 'GET' });
  return res.data;
}

export async function apiPost<T>(path: string, json?: unknown): Promise<T> {
  const res = await apiRequest<T>(path, { method: 'POST', json });
  return res.data;
}

export async function apiPatch<T>(path: string, json?: unknown): Promise<T> {
  const res = await apiRequest<T>(path, { method: 'PATCH', json });
  return res.data;
}

export async function apiPut<T>(path: string, json?: unknown): Promise<T> {
  const res = await apiRequest<T>(path, { method: 'PUT', json });
  return res.data;
}

export async function apiDelete<T>(path: string): Promise<T> {
  const res = await apiRequest<T>(path, { method: 'DELETE' });
  return res.data;
}
