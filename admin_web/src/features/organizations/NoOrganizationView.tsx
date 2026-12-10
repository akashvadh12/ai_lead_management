'use client';

import { Building2, Check, Mail, Plus, RefreshCw, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';

import { AppConfig } from '@/app/config';
import { Badge } from '@/components/ui/badge';
import { BrandLogo } from '@/components/ui/brand-logo';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/useAuth';
import { apiPost } from '@/lib/api/client';
import { getMeCached, invalidateMeCache } from '@/lib/api/meCache';
import { ROLE_LABELS, type OrgRoleKey } from '@/lib/permissions';
import { notifySql } from '@/lib/sqlSync';

interface PendingInvite {
  id: string;
  orgId: string;
  organizationName: string;
  role: OrgRoleKey;
  invitedByName: string;
}

export function NoOrganizationView() {
  const { user, signOut, resendVerification, refreshVerification } = useAuth();
  const { toast } = useToast();
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [orgName, setOrgName] = useState('');
  const [industry, setIndustry] = useState('');
  const [creating, setCreating] = useState(false);
  const creatingRef = useRef(false);
  const [busyInvite, setBusyInvite] = useState<string | null>(null);
  const [sendingVerification, setSendingVerification] = useState(false);
  const [checkingVerification, setCheckingVerification] = useState(false);

  const loadInvites = useCallback(async (force = false) => {
    if (!user?.email) return;
    try {
      const me = await getMeCached({ force });
      setInvites(
        (me.pendingInvitations ?? []).map((i) => ({
          id: i.id,
          orgId: i.organizationId,
          organizationName: i.organizationName,
          role: i.role ?? 'viewer',
          invitedByName: i.invitedByName,
        })),
      );
    } catch {
      setInvites([]);
    }
  }, [user]);

  useEffect(() => {
    void loadInvites();
  }, [loadInvites]);

  async function handleCreateOrg(e: FormEvent) {
    e.preventDefault();
    if (creatingRef.current || !orgName.trim()) return;
    creatingRef.current = true;
    setCreating(true);
    try {
      await apiPost('/organizations', {
        name: orgName.trim(),
        industry: industry.trim(),
      });
      toast('Organization created!', 'success');
      setOrgName('');
      setIndustry('');
      notifySql('organizations', 'team');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create organization', 'error');
    } finally {
      creatingRef.current = false;
      setCreating(false);
    }
  }

  async function respondInvite(inv: PendingInvite, accept: boolean) {
    setBusyInvite(inv.id);
    try {
      await apiPost(`/invitations/${inv.id}/${accept ? 'accept' : 'decline'}`);
      toast(accept ? `Joined ${inv.organizationName}` : 'Invitation declined', 'success');
      invalidateMeCache();
      notifySql('organizations', 'team');
      await loadInvites(true);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Invitation update failed', 'error');
    } finally {
      setBusyInvite(null);
    }
  }

  async function handleResendVerification() {
    setSendingVerification(true);
    try {
      await resendVerification();
      toast(`Verification email sent to ${user?.email}. Check your spam or promotions folder too.`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not send the verification email.', 'error');
    } finally {
      setSendingVerification(false);
    }
  }

  async function handleCheckVerification() {
    setCheckingVerification(true);
    try {
      const verified = await refreshVerification();
      toast(verified ? 'Email verified. Refreshing your access…' : 'Email is not verified yet. Open the link from your inbox, then try again.', verified ? 'success' : 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not check email verification.', 'error');
    } finally {
      setCheckingVerification(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-8">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <BrandLogo size="md" decorative />
          <div>
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">Welcome to {AppConfig.appName}</h1>
            <p className="text-sm text-[var(--text-muted)]">
              Signed in as {user?.email}. Create an organization or accept an invitation to start.
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => void signOut()}>
          Sign out
        </Button>
      </div>

      {!user?.emailVerified && (
        <Card className="border-amber-500/40">
          <CardContent className="p-4 text-sm text-amber-700 dark:text-amber-300">
            <p>Verify {user?.email} to create an organization or accept team invitations. Check your spam or promotions folder if the message is missing.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => void handleResendVerification()} disabled={sendingVerification}>
                <Mail className="h-3.5 w-3.5" />
                {sendingVerification ? 'Sending…' : 'Resend verification email'}
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => void handleCheckVerification()} disabled={checkingVerification}>
                <RefreshCw className={`h-3.5 w-3.5 ${checkingVerification ? 'animate-spin' : ''}`} />
                {checkingVerification ? 'Checking…' : 'I verified my email'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {invites.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-brand" />
              Pending Invitations ({invites.length})
            </CardTitle>
            <CardDescription>Invitations sent to {user?.email}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {invites.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-3.5"
              >
                <div>
                  <div className="font-semibold text-[var(--text-primary)]">{inv.organizationName}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span>Invited by {inv.invitedByName}</span>
                    <Badge tone="brand">{ROLE_LABELS[inv.role] ?? inv.role}</Badge>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busyInvite === inv.id || !user?.emailVerified}
                    title={!user?.emailVerified ? 'Verify your email first' : undefined}
                    onClick={() => void respondInvite(inv, false)}
                  >
                    <X className="h-3.5 w-3.5" />
                    Decline
                  </Button>
                  <Button
                    size="sm"
                    disabled={busyInvite === inv.id || !user?.emailVerified}
                    title={!user?.emailVerified ? 'Verify your email first' : undefined}
                    onClick={() => void respondInvite(inv, true)}
                  >
                    <Check className="h-3.5 w-3.5" />
                    Accept
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-brand" />
            Create New Organization
          </CardTitle>
          <CardDescription>Launch a workspace for your agency or sales team.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreateOrg} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-muted)]" htmlFor="new-org-name">
                Organization Name
              </label>
              <Input
                id="new-org-name"
                required
                placeholder="Acme Software Studio"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[var(--text-muted)]" htmlFor="new-org-ind">
                Industry (optional)
              </label>
              <Input
                id="new-org-ind"
                placeholder="Software & IT Services"
                value={industry}
                onChange={(e) => setIndustry(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={creating || !user?.emailVerified}>
              <Plus className="h-4 w-4" />
              {creating ? 'Creating…' : 'Create Organization'}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
