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
import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { auth } from '@/app/firebase';
import { useTheme } from '@/app/theme';
import { apiDelete, apiPost } from '@/lib/api/client';
import { clearAiSettingsCache, syncAiSettingsFromSql } from '@/lib/ai/settings';
import { AuthContext, type AuthContextValue } from './useAuth';

export function AuthProvider({ children }: { children: ReactNode }) {
  const { syncFromSql } = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [isSuperadmin, setIsSuperadmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    return onIdTokenChanged(auth, async (next) => {
      setUser(next);
      if (!next) {
        setIsSuperadmin(false);
        clearAiSettingsCache();
        void syncFromSql();
        setLoading(false);
        return;
      }
      try {
        const token = await next.getIdTokenResult();
        setIsSuperadmin(token.claims.superadmin === true);
        await apiPost('/auth/session', { idToken: token.token });
        await Promise.all([syncFromSql(), syncAiSettingsFromSql()]);
      } catch {
        setIsSuperadmin(false);
      } finally {
        setLoading(false);
      }
    });
  }, [syncFromSql]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isSuperadmin,
      loading,
      signIn: async (email, password) => {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        const idToken = await cred.user.getIdToken();
        await apiPost('/auth/session', { idToken });
      },
      signUp: async ({ name, email, password }) => {
        const cleanEmail = email.trim().toLowerCase();
        const cleanName = name.trim();
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: cleanName });
        const idToken = await cred.user.getIdToken();
        await apiPost('/auth/session', { idToken });
        await sendEmailVerification(cred.user);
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
        await current.getIdToken(true);
        return auth.currentUser?.emailVerified ?? false;
      },
      refreshClaims: async () => {
        if (!auth.currentUser) return false;
        const res = await auth.currentUser.getIdTokenResult(true);
        await apiPost('/auth/session', { idToken: res.token });
        const flag = res.claims.superadmin === true;
        setIsSuperadmin(flag);
        return flag;
      },
      signOut: async () => {
        await apiDelete('/auth/session?revoke=true').catch(() => {});
        await firebaseSignOut(auth);
      },
    }),
    [user, isSuperadmin, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
