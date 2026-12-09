import { useState, type FormEvent } from 'react';
import { Moon, Sun } from 'lucide-react';

import logoImg from '@/assets/logo.png';
import { AppConfig } from '@/app/config';
import { useTheme } from '@/app/theme';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useAuth } from './useAuth';

type AuthMode = 'signin' | 'signup' | 'forgot';

export function LoginPage() {
  const { signIn, signUp, sendPasswordReset } = useAuth();
  const { resolved, setPreference } = useTheme();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await signIn(email, password);
      } else if (mode === 'signup') {
        await signUp({ name, email, password });
        setNotice('Account created. Check your inbox to verify your email.');
      } else {
        await sendPasswordReset(email);
        setNotice('Password reset link sent to your email.');
        setMode('signin');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center bg-[var(--bg-ground)] p-4">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 -right-32 h-96 w-96 rounded-full bg-[#6a2de0]/15 blur-3xl" />
        <div className="absolute -bottom-40 -left-32 h-96 w-96 rounded-full bg-[#bd2da6]/15 blur-3xl" />
      </div>

      <button
        type="button"
        onClick={() => setPreference(resolved === 'dark' ? 'light' : 'dark')}
        className="surface-card fixed top-4 right-4 flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text-primary)]"
        aria-label="Toggle theme"
      >
        {resolved === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
      </button>

      <Card className="relative z-10 w-full max-w-md shadow-xl">
        <CardHeader className="space-y-3 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[#0e0a18] p-1.5 shadow-md">
            <img src={logoImg} alt={AppConfig.appName} className="h-full w-full object-contain" />
          </div>
          <div>
            <CardTitle className="text-xl">{AppConfig.appName}</CardTitle>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {mode === 'signin'
                ? 'Sign in to Superadmin & Organization Workspace'
                : mode === 'signup'
                  ? 'Create your workspace account'
                  : 'Reset your password'}
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-muted)]" htmlFor="name">
                  Full Name
                </label>
                <Input
                  id="name"
                  type="text"
                  required
                  placeholder="Alex Sharma"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            )}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-muted)]" htmlFor="email">
                Email
              </label>
              <Input
                id="email"
                type="email"
                required
                autoComplete="email"
                placeholder="you@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {mode !== 'forgot' && (
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-[var(--text-muted)]" htmlFor="password">
                  Password
                </label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            )}

            {error && (
              <p className="rounded-xl border border-[#d42a4f]/30 bg-[#fde3e8] px-3 py-2 text-xs text-[#8d142f] dark:bg-[#4f1625] dark:text-[#f89dad]">
                {error}
              </p>
            )}
            {notice && (
              <p className="rounded-xl border border-emerald-500/30 bg-emerald-50 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                {notice}
              </p>
            )}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting
                ? 'Please wait…'
                : mode === 'signin'
                  ? 'Sign in'
                  : mode === 'signup'
                    ? 'Create account'
                    : 'Send reset email'}
            </Button>
          </form>

          <div className="mt-4 flex items-center justify-between text-xs text-[var(--text-muted)]">
            {mode === 'signin' ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError(null);
                  }}
                  className="hover:text-[var(--text-primary)]"
                >
                  Forgot password?
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                  }}
                  className="font-semibold text-brand hover:underline"
                >
                  Create account
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMode('signin');
                  setError(null);
                }}
                className="font-semibold text-brand hover:underline"
              >
                Back to sign in
              </button>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
