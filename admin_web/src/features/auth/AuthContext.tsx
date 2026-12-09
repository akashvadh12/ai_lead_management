import type { User } from 'firebase/auth';
import {
  createUserWithEmailAndPassword,
  onIdTokenChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import { useEffect, useMemo, useState, type ReactNode } from 'react';

import { auth, dataConnect } from '@/app/firebase';
import { useTheme } from '@/app/theme';
import { upsertMyProfile } from '@/dataconnect-generated';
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
        await upsertMyProfile(dataConnect, {
          name: next.displayName || (next.email ?? '').split('@')[0] || 'User',
          email: (next.email ?? '').toLowerCase(),
          phone: '',
        }).catch(() => {});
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
        await signInWithEmailAndPassword(auth, email.trim(), password);
      },
      signUp: async ({ name, email, password }) => {
        const cleanEmail = email.trim().toLowerCase();
        const cleanName = name.trim();
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: cleanName });
        await upsertMyProfile(dataConnect, {
          name: cleanName,
          email: cleanEmail,
          phone: '',
        });
        await sendEmailVerification(cred.user);
      },
      sendPasswordReset: async (email) => {
        await sendPasswordResetEmail(auth, email.trim());
      },
      refreshClaims: async () => {
        if (!auth.currentUser) return false;
        const res = await auth.currentUser.getIdTokenResult(true);
        const flag = res.claims.superadmin === true;
        setIsSuperadmin(flag);
        return flag;
      },
      signOut: () => firebaseSignOut(auth),
    }),
    [user, isSuperadmin, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
