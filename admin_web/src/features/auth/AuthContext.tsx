'use client';

import type { User } from 'firebase/auth';
import {
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

import { auth } from '@/app/firebase';
import { useTheme } from '@/app/theme';
import { clearAiSettingsCache, syncAiSettingsFromSql } from '@/lib/ai/settings';
import { apiDelete, apiPost } from '@/lib/api/client';
import { getMeCached, invalidateMeCache } from '@/lib/api/meCache';
import { subscribeSql } from '@/lib/sqlSync';
import { AuthContext, type AuthContextValue } from './useAuth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const { syncFromSql } = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [isSuperadmin, setIsSuperadmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const sessionRef = useRef<{ token: string; request: Promise<unknown> } | null>(null);
  const sessionUidRef = useRef<string | null>(null);

  // The auth listener and the sign-in actions both need the session cookie; they share one request.
  const establishSession = useCallback((idToken: string) => {
    if (sessionRef.current?.token !== idToken) {
      const request = apiPost('/auth/session', { idToken }).then(
        () => setSessionError(null),
        (err: unknown) => {
          sessionRef.current = null;
          setSessionError(err instanceof Error ? err.message : 'Could not start your session.');
          throw err;
        },
      );
      sessionRef.current = { token: idToken, request };
    }
    return sessionRef.current.request;
  }, []);

  useEffect(() => {
    const unsubProfile = subscribeSql('profile', () => {
      invalidateMeCache();
      void syncFromSql();
    });
    const unsubAuth = onIdTokenChanged(auth, async (next) => {
      // A newly signed-in user is still loading until the session cookie exists, otherwise
      // the login page redirects too early and the middleware bounces it back.
      if (next && next.uid !== sessionUidRef.current) setLoading(true);
      setUser(next);
      if (!next) {
        sessionRef.current = null;
        sessionUidRef.current = null;
        setSessionError(null);
        setIsSuperadmin(false);
        clearAiSettingsCache();
        invalidateMeCache();
        void syncFromSql();
        setLoading(false);
        return;
      }
      try {
        const token = await next.getIdTokenResult();
        const claimSuperadmin = token.claims.superadmin === true;
        if (claimSuperadmin) setIsSuperadmin(true);
        await establishSession(token.token)
          .then(() => {
            sessionUidRef.current = next.uid;
          })
          .catch(() => {});
        const [me] = await Promise.all([
          getMeCached().catch(() => null),
          syncFromSql(),
          syncAiSettingsFromSql(),
        ]);
        setIsSuperadmin(Boolean(me?.user?.superadmin || claimSuperadmin));
      } catch {
        setIsSuperadmin(false);
      } finally {
        setLoading(false);
      }
    });
    return () => {
      unsubAuth();
      unsubProfile();
    };
  }, [syncFromSql, establishSession]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isSuperadmin,
      loading,
      sessionError,
      signIn: async (email, password) => {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const idToken = await cred.user.getIdToken();
        await establishSession(idToken).catch(() => {});
      },
      signUp: async ({ name, email, password }) => {
        const cleanEmail = email.trim().toLowerCase();
        const cleanName = name.trim();
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: cleanName });
        await sendEmailVerification(cred.user);
        const idToken = await cred.user.getIdToken(true);
        await establishSession(idToken).catch(() => {});
      },
      sendPasswordReset: async (email) => {
        await sendPasswordResetEmail(auth, email.trim());
      },
      resendVerification: async () => {
        const current = auth.currentUser;
        if (!current) throw new Error('Sign in again before requesting a verification email.');
        await sendEmailVerification(current);
      },
      refreshVerification: async () => {
        const current = auth.currentUser;
        if (!current) return false;
        await reload(current);
        const idToken = await current.getIdToken(true);
        await establishSession(idToken).catch(() => {});
        return auth.currentUser?.emailVerified ?? false;
      },
      refreshClaims: async () => {
        if (!auth.currentUser) return false;
        const [res, me] = await Promise.all([
          auth.currentUser.getIdTokenResult(true),
          getMeCached({ force: true }).catch(() => null),
        ]);
        const flag = Boolean(res.claims.superadmin === true || me?.user?.superadmin);
        setIsSuperadmin(flag);
        return flag;
      },
      signOut: async () => {
        sessionRef.current = null;
        invalidateMeCache();
        await apiDelete('/auth/session').catch(() => {});
        await firebaseSignOut(auth);
      },
    }),
    [user, isSuperadmin, loading, sessionError, establishSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
