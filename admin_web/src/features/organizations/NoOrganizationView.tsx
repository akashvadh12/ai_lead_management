import { httpsCallable } from 'firebase/functions';
import { Building2, Check, Mail, Plus, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';

import { dataConnect, functions } from '@/app/firebase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { listMyPendingInvitations } from '@/dataconnect-generated';
import { useAuth } from '@/features/auth/useAuth';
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
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [orgName, setOrgName] = useState('');
  const [industry, setIndustry] = useState('');
  const [creating, setCreating] = useState(false);
  const [busyInvite, setBusyInvite] = useState<string | null>(null);

  const loadInvites = useCallback(async () => {
    if (!user?.email || !user?.emailVerified) return;
    try {
      const res = await listMyPendingInvitations(dataConnect);
      setInvites(
        res.data.invitations.map((i) => ({
          id: i.id,
          orgId: i.organizationId,
          organizationName: i.organizationName,
          role: (i.role as OrgRoleKey) ?? 'viewer',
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
    if (!orgName.trim()) return;
    setCreating(true);
    try {
      await httpsCallable(functions, 'createOrganization')({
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
      setCreating(false);
    }
  }

  async function respondInvite(inv: PendingInvite, accept: boolean) {
    setBusyInvite(inv.id);
    try {
      await httpsCallable(functions, accept ? 'acceptInvitation' : 'declineInvitation')({
        organizationId: inv.orgId,
        invitationId: inv.id,
      });
      toast(accept ? `Joined ${inv.organizationName}` : 'Invitation declined', 'success');
      notifySql('organizations', 'team');
      await loadInvites();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Invitation update failed', 'error');
    } finally {
      setBusyInvite(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 py-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Welcome to Resiliencesoft Leads AI</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Signed in as {user?.email}. Create an organization or accept an invitation to start.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void signOut()}>
          Sign out
        </Button>
      </div>

      {!user?.emailVerified && (
        <Card className="border-amber-500/40">
          <CardContent className="p-4 text-sm text-amber-700 dark:text-amber-300">
            Verify your email address first to create an organization or accept team invitations.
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
                    disabled={busyInvite === inv.id}
                    onClick={() => void respondInvite(inv, false)}
                  >
                    <X className="h-3.5 w-3.5" />
                    Decline
                  </Button>
                  <Button
                    size="sm"
                    disabled={busyInvite === inv.id}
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
