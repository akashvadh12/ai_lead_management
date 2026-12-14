'use client';

import { AlertTriangle, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { useOrg } from '@/features/organizations/useOrg';
import { ApiClientError } from '@/lib/api/client';
import { createApiPersistence } from '@/lib/pdfdoc/editor/api';
import { createApiLibrary } from '@/lib/pdfdoc/editor/library';
import type { DocumentRecord } from '@/lib/pdfdoc/editor/persistence';
import { DocumentEditor, type EditorVersions } from './editor/DocumentEditor';
import { embedEditorPath, postEmbedEvent } from '@/lib/pdfdoc/editor/embed';
import { copyToSibling, openVersionOf } from './siblings';

function backHrefFor(record: DocumentRecord | null): string {
  if (!record) return '/meetings';
  const { kind, id } = record.doc.scope;
  if (kind === 'project') return `/projects/${encodeURIComponent(id)}`;
  return kind === 'plan' ? '/plans' : '/meetings';
}

/** Loads a saved PDF document and opens it in the canvas editor. */
export function DocumentEditorPage({ docId, embedded }: { docId: string; embedded?: { parentOrigin: string | null } }) {
  const params = useSearchParams();
  const router = useRouter();
  const { activeOrgId, can } = useOrg();
  const orgId = params.get('org') || activeOrgId;
  const persistence = useMemo(() => (orgId ? createApiPersistence(orgId, docId) : null), [orgId, docId]);
  const library = useMemo(() => (orgId ? createApiLibrary(orgId) : undefined), [orgId]);
  const [record, setRecord] = useState<DocumentRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadKey, setLoadKey] = useState(0);
  const isEmbedded = !!embedded;
  const hostOrigin = embedded?.parentOrigin ?? null;

  const reload = useCallback(() => {
    setRecord(null);
    setError(null);
    setLoadKey((k) => k + 1);
  }, []);

  useEffect(() => {
    if (!persistence) return;
    let cancelled = false;
    persistence
      .load()
      .then((r) => {
        if (!cancelled) setRecord(r);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        let message: string;
        if (err instanceof ApiClientError && err.status === 404) message = 'This document does not exist or belongs to another organisation.';
        else if (err instanceof ApiClientError && err.status === 403) message = 'You do not have permission to open this document.';
        else if (err instanceof ApiClientError) message = err.message + ' (' + err.code + ', HTTP ' + err.status + ')';
        else message = err instanceof Error ? err.message : 'Could not open the document.';
        setError(message);
        if (isEmbedded) postEmbedEvent(window as never, { type: 'error', message }, hostOrigin);
      });
    return () => {
      cancelled = true;
    };
  }, [persistence, loadKey, isEmbedded, hostOrigin]);

  const sharingTarget = useMemo(() => (orgId ? { orgId, docId } : undefined), [orgId, docId]);
  const versions = useMemo<EditorVersions | undefined>(() => {
    if (!orgId || !record) return undefined;
    const go = (id: string) => {
      if (embedded) {
        postEmbedEvent(window as never, { type: 'navigate', docId: id }, embedded.parentOrigin);
        router.replace(embedEditorPath(orgId, id));
      } else router.push(`/documents/${encodeURIComponent(id)}?org=${encodeURIComponent(orgId)}`);
    };
    return {
      go,
      open: async (audience, language) => go(await openVersionOf(orgId, record.doc, record.projectId, audience, language)),
      copy: (payload, loadAsset) => copyToSibling({ orgId, doc: record.doc, projectId: record.projectId, payload, loadAsset }),
    };
  }, [orgId, record, router, embedded]);

  if (error) {
    return (
      <div className="mx-auto my-16 max-w-md rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-8 text-center">
        <AlertTriangle className="mx-auto h-6 w-6 text-amber-500" />
        <h1 className="mt-3 text-base font-semibold">Could not open this PDF</h1>
        <p className="mt-2 text-sm text-[var(--text-muted)]">{error}</p>
        <div className="mt-5 flex justify-center gap-2">
          <button type="button" onClick={reload} className="h-9 rounded-xl border border-[var(--border-strong)] px-4 text-sm">
            Try again
          </button>
          {embedded ? (
            <button
              type="button"
              onClick={() => postEmbedEvent(window as never, { type: 'close', revision: null }, embedded.parentOrigin)}
              className="inline-flex h-9 items-center rounded-xl bg-[#2563eb] px-4 text-sm font-medium text-white"
            >
              Close
            </button>
          ) : (
            <Link href="/meetings" className="inline-flex h-9 items-center rounded-xl bg-[#2563eb] px-4 text-sm font-medium text-white">
              Back to sessions
            </Link>
          )}
        </div>
      </div>
    );
  }

  if (!persistence || !record) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center gap-2 text-sm text-[var(--text-muted)]">
        <Loader2 className="h-4 w-4 animate-spin" /> Opening the PDF editor…
      </div>
    );
  }

  return (
    <DocumentEditor
      key={`${record.id}:${loadKey}`}
      persistence={persistence}
      initial={record}
      readOnly={!can('documents.edit')}
      canExport={can('documents.export')}
      backHref={backHrefFor(record)}
      onReload={reload}
      versions={versions}
      library={library}
      sharingTarget={sharingTarget}
      embedded={embedded && orgId ? { orgId, parentOrigin: embedded.parentOrigin } : undefined}
    />
  );
}
