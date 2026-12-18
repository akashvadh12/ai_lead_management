'use client';

import { useState, type FormEvent } from 'react';
import { AppConfig } from '@/app/config';
import { useTheme } from '@/app/theme';
import { BrandLogo } from '@/components/ui/brand-logo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ThemeModeToggle } from '@/components/ui/ThemeModeToggle';
import { useAuth } from './useAuth';

type AuthMode = 'signin' | 'signup' | 'forgot';

export function LoginPage() {
  const { signIn, signUp, sendPasswordReset, sessionError } = useAuth();
  const { preference, resolved, setPreference } = useTheme();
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
      <ThemeModeToggle
        value={preference}
        onChange={setPreference}
        resolvedTheme={resolved}
        size="compact"
        className="fixed top-4 right-4 z-20"
      />

      <Card className="relative z-10 w-full max-w-md">
        <CardHeader className="space-y-3 text-center">
          <BrandLogo size="lg" className="mx-auto" decorative />
          <div>
            <CardTitle className="text-xl">{AppConfig.appName}</CardTitle>
            <p className="mt-1 text-sm text-[var(--text-muted)]">
              {mode === 'signin'
                ? 'Sign in to your workspace'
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

            {(error || sessionError) && (
              <p className="rounded-xl border border-[#d42a4f]/30 bg-[#fde3e8] px-3 py-2 text-xs text-[#8d142f] dark:bg-[#4f1625] dark:text-[#f89dad]">
                {error || sessionError}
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

          <div className="mt-5 border-t border-[var(--border-subtle)] pt-3 text-center text-[11px] text-[var(--text-muted)]">
            <a href="/privacy-policy" className="hover:text-[var(--text-primary)] hover:underline">
              Privacy Policy
            </a>
            <span aria-hidden="true" className="mx-2">
              ·
            </span>
            <a href="/terms-and-conditions" className="hover:text-[var(--text-primary)] hover:underline">
              Terms &amp; Conditions
            </a>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
