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
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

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
  const syncedTokenRef = useRef<string | null>(null);

  useEffect(() => {
    const unsubProfile = subscribeSql('profile', () => {
      invalidateMeCache();
      void syncFromSql();
    });
    const unsubAuth = onIdTokenChanged(auth, async (next) => {
      setUser(next);
      if (!next) {
        syncedTokenRef.current = null;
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
        if (syncedTokenRef.current !== token.token) {
          syncedTokenRef.current = token.token;
          await apiPost('/auth/session', { idToken: token.token }).catch(() => {
            syncedTokenRef.current = null;
          });
        }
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
  }, [syncFromSql]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isSuperadmin,
      loading,
      signIn: async (email, password) => {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const idToken = await cred.user.getIdToken();
        syncedTokenRef.current = idToken;
        await apiPost('/auth/session', { idToken }).catch(() => {
          syncedTokenRef.current = null;
        });
      },
      signUp: async ({ name, email, password }) => {
        const cleanEmail = email.trim().toLowerCase();
        const cleanName = name.trim();
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: cleanName });
        await sendEmailVerification(cred.user);
        const idToken = await cred.user.getIdToken(true);
        syncedTokenRef.current = idToken;
        await apiPost('/auth/session', { idToken }).catch(() => {
          syncedTokenRef.current = null;
        });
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
        syncedTokenRef.current = idToken;
        await apiPost('/auth/session', { idToken }).catch(() => {
          syncedTokenRef.current = null;
        });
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
        syncedTokenRef.current = null;
        invalidateMeCache();
        await apiDelete('/auth/session').catch(() => {});
        await firebaseSignOut(auth);
      },
    }),
    [user, isSuperadmin, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
