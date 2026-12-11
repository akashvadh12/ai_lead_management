'use client';

import { Loader2, LogIn } from 'lucide-react';
import { usePathname, useSearchParams } from 'next/navigation';
import { createContext, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react';

import { useAuth } from '@/features/auth/useAuth';
import { useOrg } from '@/features/organizations/useOrg';
import { postEmbedEvent, safeParentOrigin } from '@/lib/pdfdoc/editor/embed';

const PARENT_KEY = 'briefly_embed_parent_origin';

interface EmbedContextValue {
  parentOrigin: string | null;
}

const EmbedContext = createContext<EmbedContextValue>({ parentOrigin: null });

export const useEmbed = (): EmbedContextValue => useContext(EmbedContext);

/** The parent frame origin allowed to receive bridge messages (from ?parentOrigin=, kept for the session). */
function useParentOrigin(): string | null {
  const params = useSearchParams();
  const fromQuery = safeParentOrigin(params.get('parentOrigin'));
  return useMemo(() => {
    if (typeof window === 'undefined') return fromQuery;
    try {
      if (fromQuery) sessionStorage.setItem(PARENT_KEY, fromQuery);
      return fromQuery ?? safeParentOrigin(sessionStorage.getItem(PARENT_KEY));
    } catch {
      return fromQuery;
    }
  }, [fromQuery]);
}

export function EmbedMessage({ title, body, icon }: { title: string; body?: string; icon?: ReactNode }) {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center p-6">
      <div className="max-w-sm text-center">
        {icon}
        <h1 className="mt-3 text-base font-semibold">{title}</h1>
        {body && <p className="mt-2 text-sm text-[var(--text-muted)]">{body}</p>}
      </div>
    </div>
  );
}

/**
 * Chrome-less wrapper for the editor inside the mobile app (WebView) or a frame: waits for the
 * Firebase session, switches to the ?org= organisation and tells the host when sign-in is needed.
 */
export function EmbedShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const parentOrigin = useParentOrigin();
  const { user, loading: authLoading } = useAuth();
  const { memberships, activeOrgId, setActiveOrgId, can, loading: orgLoading } = useOrg();
  const wantOrg = params.get('org');
  const isAuthPage = pathname === '/embed/auth';
  const toldHost = useRef(false);

  useEffect(() => {
    if (isAuthPage || authLoading || user || toldHost.current) return;
    toldHost.current = true;
    postEmbedEvent(window as never, { type: 'auth-required' }, parentOrigin);
  }, [isAuthPage, authLoading, user, parentOrigin]);

  const isMember = !!wantOrg && memberships.some((m) => m.orgId === wantOrg && m.status === 'active');
  useEffect(() => {
    if (wantOrg && isMember && activeOrgId !== wantOrg) setActiveOrgId(wantOrg);
  }, [wantOrg, isMember, activeOrgId, setActiveOrgId]);

  const value = useMemo(() => ({ parentOrigin }), [parentOrigin]);
  let body: ReactNode = children;
  if (!isAuthPage) {
    if (authLoading || (user && orgLoading)) {
      body = <EmbedMessage title="Opening the PDF editor…" icon={<Loader2 className="mx-auto h-6 w-6 animate-spin text-[#2563eb]" />} />;
    } else if (!user) {
      body = (
        <EmbedMessage
          title="Sign-in needed"
          body="Your session has expired. Close this screen and open the editor again from the app."
          icon={<LogIn className="mx-auto h-6 w-6 text-amber-500" />}
        />
      );
    } else if (wantOrg && !isMember) {
      body = <EmbedMessage title="No access" body="You are not a member of the organisation this document belongs to." />;
    } else if (activeOrgId && activeOrgId === (wantOrg ?? activeOrgId) && !can('documents.view')) {
      body = <EmbedMessage title="Documents access restricted" body="Your role does not include permission to open PDF documents." />;
    } else if (wantOrg && activeOrgId !== wantOrg) {
      body = <EmbedMessage title="Opening the PDF editor…" icon={<Loader2 className="mx-auto h-6 w-6 animate-spin text-[#2563eb]" />} />;
    }
  }
  return (
    <EmbedContext.Provider value={value}>
      <div className="min-h-[100dvh] bg-[var(--bg-page,#f8fafc)] text-[var(--text-primary)]" data-embed="1">
        {body}
      </div>
    </EmbedContext.Provider>
  );
}
