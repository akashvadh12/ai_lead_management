'use client';

import { signInWithCustomToken } from 'firebase/auth';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import { auth } from '@/app/firebase';
import { ApiClientError, apiPost } from '@/lib/api/client';
import { embedEditorPath, parseEmbedAuthFragment, parseEmbedOpenParams, postEmbedEvent } from '@/lib/pdfdoc/editor/embed';
import { DocumentEditorPage } from '../DocumentEditorPage';
import { openDocumentVariant } from '../openers';
import { EmbedMessage, useEmbed } from './EmbedShell';

const spinner = <Loader2 className="mx-auto h-6 w-6 animate-spin text-[#2563eb]" />;
const warn = <AlertTriangle className="mx-auto h-6 w-6 text-amber-500" />;

/**
 * Sign-in handoff from the mobile app: `/embed/auth#token=<Firebase custom token>&next=<editor path>`.
 * The token sits in the fragment (never sent to the server or logged), is removed from the address
 * bar at once, signs in the Firebase SDK, sets the session cookie, then opens `next`.
 */
export function EmbeddedAuth() {
  const { parentOrigin } = useEmbed();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const { token, next } = parseEmbedAuthFragment(window.location.hash);
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
    void (async () => {
      if (!token) {
        setError('The sign-in link is missing its token. Open the editor again from the app.');
        postEmbedEvent(window as never, { type: 'auth-required' }, parentOrigin);
        return;
      }
      try {
        const cred = await signInWithCustomToken(auth, token);
        const idToken = await cred.user.getIdToken();
        await apiPost('/auth/session', { idToken });
        window.location.replace(next);
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Sign-in failed.';
        setError('Could not sign you in. Close this screen and try again.');
        postEmbedEvent(window as never, { type: 'error', message }, parentOrigin);
      }
    })();
  }, [parentOrigin]);

  return error ? <EmbedMessage title="Sign-in failed" body={error} icon={warn} /> : <EmbedMessage title="Signing you in…" icon={spinner} />;
}

/** Finds the saved document for a meeting / project / plan version, or builds it the first time. */
export function EmbeddedDocumentOpener() {
  const params = useSearchParams();
  const router = useRouter();
  const { parentOrigin } = useEmbed();
  const [error, setError] = useState<string | null>(null);
  const key = params.toString();
  const started = useRef<string | null>(null);
  const valid = parseEmbedOpenParams(params) !== null;

  useEffect(() => {
    const p = parseEmbedOpenParams(params);
    if (!p || started.current === key) return;
    started.current = key;
    openDocumentVariant({ orgId: p.orgId, scope: { kind: p.scope, id: p.scopeId }, projectId: p.projectId, audience: p.audience, language: p.language })
      .then((docId) => {
        postEmbedEvent(window as never, { type: 'navigate', docId }, parentOrigin);
        router.replace(embedEditorPath(p.orgId, docId));
      })
      .catch((err: unknown) => {
        const base = err instanceof Error ? err.message : 'Could not prepare the PDF.';
        const message = err instanceof ApiClientError ? base + ' (' + err.code + ', HTTP ' + err.status + ')' : base;
        setError(message);
        postEmbedEvent(window as never, { type: 'error', message }, parentOrigin);
      });
  }, [key, params, parentOrigin, router]);

  if (!valid) return <EmbedMessage title="Could not open the PDF" body="This link is missing the document details." icon={warn} />;
  return error ? <EmbedMessage title="Could not open the PDF" body={error} icon={warn} /> : <EmbedMessage title="Preparing your PDF…" body="The first time, the document is built from the AI notes." icon={spinner} />;
}

export function EmbeddedDocumentEditor({ docId }: { docId: string }) {
  const { parentOrigin } = useEmbed();
  return <DocumentEditorPage docId={docId} embedded={{ parentOrigin }} />;
}
