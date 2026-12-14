/**
 * Embedded editor (Flutter WebView / iframe): URL helpers and the message bridge (pure, with
 * the browser window passed in so it can be tested).
 *
 * Messages are JSON objects `{ source: 'briefly-pdf-editor', version: 1, type, ... }` delivered to:
 *  - `window.BrieflyEditor.postMessage(json)` (webview_flutter JavaScriptChannel),
 *  - `window.flutter_inappwebview.callHandler('BrieflyEditor', message)` (flutter_inappwebview),
 *  - `window.parent.postMessage(message, parentOrigin)` when framed by a known parent origin.
 *
 * The host can call back through `window.brieflyEditorBridge` (see [EmbedBridgeApi]).
 */

export const EMBED_SOURCE = 'briefly-pdf-editor';
export const EMBED_VERSION = 1;
/** Name of the webview_flutter JavaScript channel / flutter_inappwebview handler. */
export const EMBED_CHANNEL = 'BrieflyEditor';

export type EmbedSaveStatus = 'saved' | 'dirty' | 'saving' | 'error' | 'conflict';

export type EmbedEvent =
  | { type: 'ready'; docId: string; orgId: string; title: string; audience: string; language: string; revision: number; canEdit: boolean; canExport: boolean }
  | { type: 'save'; status: EmbedSaveStatus; revision: number; savedAt: string | null }
  | { type: 'close'; revision: number | null }
  | { type: 'export'; docId: string; orgId: string; revision: number; title: string }
  | { type: 'navigate'; docId: string }
  /** A new read-only share link: the app copies it and offers its share sheet (WebView clipboards are unreliable). */
  | { type: 'share'; url: string; title: string }
  | { type: 'auth-required' }
  | { type: 'error'; message: string };

export type EmbedMessage = EmbedEvent & { source: typeof EMBED_SOURCE; version: typeof EMBED_VERSION };

/** Commands the host app may call (e.g. on the Android back button). */
export interface EmbedBridgeApi {
  /** Saves pending edits, then sends `close`. */
  requestClose: () => Promise<void>;
  /** Saves pending edits; resolves with the saved revision. */
  flush: () => Promise<number | null>;
  /** Sends `export` for the saved revision (after saving). */
  requestExport: () => Promise<void>;
}

interface ChannelLike {
  postMessage: (message: string) => void;
}
interface WindowLike {
  BrieflyEditor?: ChannelLike;
  flutter_inappwebview?: { callHandler: (name: string, ...args: unknown[]) => unknown };
  parent?: unknown;
  self?: unknown;
  brieflyEditorBridge?: EmbedBridgeApi;
}

/** Whether a host app is listening (Flutter channel, InAppWebView or a framing page). */
export function hasEmbedHost(win: WindowLike, parentOrigin?: string | null): boolean {
  return !!win.BrieflyEditor?.postMessage || !!win.flutter_inappwebview?.callHandler || (!!parentOrigin && win.parent !== undefined && win.parent !== win.self);
}

/** Sends [event] to the host; returns how many transports delivered it. Never throws. */
export function postEmbedEvent(win: WindowLike, event: EmbedEvent, parentOrigin?: string | null): number {
  const message: EmbedMessage = { ...event, source: EMBED_SOURCE, version: EMBED_VERSION };
  let sent = 0;
  try {
    if (win.BrieflyEditor?.postMessage) {
      win.BrieflyEditor.postMessage(JSON.stringify(message));
      sent++;
    }
  } catch {
    // Host channel gone: ignore.
  }
  try {
    if (win.flutter_inappwebview?.callHandler) {
      void win.flutter_inappwebview.callHandler(EMBED_CHANNEL, message);
      sent++;
    }
  } catch {
    // ignore
  }
  try {
    const parent = win.parent as { postMessage?: (m: unknown, origin: string) => void } | undefined;
    if (parentOrigin && parent && win.parent !== win.self && parent.postMessage) {
      parent.postMessage(message, parentOrigin);
      sent++;
    }
  } catch {
    // ignore
  }
  return sent;
}

interface ClipboardWindow extends WindowLike {
  navigator?: { clipboard?: { writeText: (text: string) => Promise<void> } };
}

/**
 * Copies a share link: handed to the host app when it listens through its native channel
 * (Flutter / InAppWebView, where the browser clipboard is often blocked), otherwise written with
 * the browser clipboard. Resolves true when the link was handed over or copied. Never throws.
 */
export async function shareOrCopyLink(win: ClipboardWindow, url: string, title: string): Promise<boolean> {
  if ((win.BrieflyEditor?.postMessage || win.flutter_inappwebview?.callHandler) && postEmbedEvent(win, { type: 'share', url, title }) > 0) return true;
  const clipboard = win.navigator?.clipboard;
  if (!clipboard) return false;
  try {
    await clipboard.writeText(url);
    return true;
  } catch {
    return false;
  }
}

/** Parses a message from the editor (host side / tests). */
export function parseEmbedMessage(raw: unknown): EmbedMessage | null {
  let v = raw;
  if (typeof raw === 'string') {
    try {
      v = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!v || typeof v !== 'object') return null;
  const m = v as Partial<EmbedMessage>;
  return m.source === EMBED_SOURCE && typeof m.type === 'string' ? (m as EmbedMessage) : null;
}

/** `?embed=1` / `?embed=true`. */
export const isEmbedParam = (value: string | null | undefined): boolean => value === '1' || value === 'true';

/**
 * A safe in-app path to continue to after the embedded sign-in: only editor pages, never an
 * absolute URL, protocol-relative URL or other part of the app.
 */
export function safeEmbedNext(next: string | null | undefined, fallback = '/embed/documents'): string {
  if (!next || typeof next !== 'string') return fallback;
  if (next.length > 2000 || /[\\\s]/.test(next) || /%(2f|5c)/i.test(next.split('?')[0]!)) return fallback;
  if (!next.startsWith('/') || next.startsWith('//')) return fallback;
  const path = next.split(/[?#]/)[0]!;
  if (path.split('/').some((seg) => seg === '..' || seg === '.')) return fallback;
  return /^\/(embed\/)?documents(\/|$)/.test(path) ? next : fallback;
}

/** Only https origins (or http://localhost for development) may frame-message the editor. */
export function safeParentOrigin(origin: string | null | undefined): string | null {
  if (!origin) return null;
  try {
    const u = new URL(origin);
    if (u.origin !== origin) return null;
    if (u.protocol === 'https:' || (u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1'))) return u.origin;
    return null;
  } catch {
    return null;
  }
}

export interface EmbedOpenParams {
  orgId: string;
  scope: 'meeting' | 'project' | 'plan';
  scopeId: string;
  projectId?: string | null;
  audience: 'client' | 'team';
  language: 'en' | 'hi';
}

/** Path of the embedded editor for a saved document. */
export function embedEditorPath(orgId: string, docId: string): string {
  return `/embed/documents/${encodeURIComponent(docId)}?org=${encodeURIComponent(orgId)}`;
}

/** Path that finds or builds the document for a source, then opens the embedded editor. */
export function embedOpenPath(p: EmbedOpenParams): string {
  const q = new URLSearchParams({ org: p.orgId, scope: p.scope, id: p.scopeId, audience: p.audience, language: p.language });
  if (p.projectId) q.set('projectId', p.projectId);
  return `/embed/documents/open?${q.toString()}`;
}

/** Reads and validates the open parameters (null when something is missing or invalid). */
export function parseEmbedOpenParams(q: { get: (k: string) => string | null }): EmbedOpenParams | null {
  const orgId = q.get('org');
  const scope = q.get('scope');
  const scopeId = q.get('id');
  const audience = q.get('audience') ?? 'client';
  const language = q.get('language') ?? 'en';
  if (!orgId || !scopeId || (scope !== 'meeting' && scope !== 'project' && scope !== 'plan')) return null;
  if (audience !== 'client' && audience !== 'team') return null;
  if (language !== 'en' && language !== 'hi') return null;
  if (scope === 'plan' && !q.get('projectId')) return null;
  return { orgId, scope, scopeId, projectId: q.get('projectId'), audience, language };
}

/** The `#token=…&next=…` fragment read by /embed/auth (the fragment never reaches the server). */
export function parseEmbedAuthFragment(hash: string): { token: string | null; next: string } {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  return { token: p.get('token'), next: safeEmbedNext(p.get('next')) };
}
