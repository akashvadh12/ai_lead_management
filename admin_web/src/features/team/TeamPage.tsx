'use client';

import { MailPlus, Trash2, UserCheck, UserMinus, X } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Select } from '@/components/ui/input';
import { Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/useAuth';
import type { OrgMemberDoc } from '@/features/organizations/types';
import { useOrg } from '@/features/organizations/useOrg';
import { apiDelete, apiGet, apiPatch, apiPost } from '@/lib/api/client';
import { formatDate } from '@/lib/formatters';
import { ROLE_LABELS, ROLE_RANKS, type OrgRoleKey } from '@/lib/permissions';
import { notifySql, subscribeSql } from '@/lib/sqlSync';

interface InvitationRow {
  id: string;
  email: string;
  role: OrgRoleKey;
  status: string;
  invitedByName: string;
  createdAt?: string | null;
}

const ROLE_KEYS = Object.keys(ROLE_LABELS) as OrgRoleKey[];

export function TeamPage() {
  const { user } = useAuth();
  const { activeOrgId, member, isInspectingAsSuperadmin, can } = useOrg();
  const { toast } = useToast();

  const [members, setMembers] = useState<OrgMemberDoc[]>([]);
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<OrgRoleKey>('sales');
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmRemoveMember, setConfirmRemoveMember] = useState<OrgMemberDoc | null>(null);
  const [confirmRevokeInvite, setConfirmRevokeInvite] = useState<InvitationRow | null>(null);

  const canInvite = can('members.invite');
  const canManage = can('members.manage');

  const load = useCallback(async () => {
    if (!activeOrgId) {
      setMembers([]);
      setInvitations([]);
      return;
    }
    try {
      const res = await apiGet<{
        members: Array<{
          userId: string;
          name: string;
          email: string;
          role: OrgRoleKey;
          status: OrgMemberDoc['status'];
          joinedAt?: string | null;
        }>;
        invitations: InvitationRow[];
      }>(`/organizations/${activeOrgId}/members`);
      setMembers(
        (res.members ?? []).map((m) => ({
          id: m.userId,
          userId: m.userId,
          name: m.name,
          email: m.email,
          role: m.role ?? 'viewer',
          status: m.status ?? 'active',
          joinedAt: m.joinedAt ? new Date(m.joinedAt) : null,
        })),
      );
      setInvitations(canInvite ? (res.invitations ?? []) : []);
    } catch {
      setMembers([]);
      setInvitations([]);
    }
  }, [activeOrgId, canInvite]);

  useEffect(() => {
    void load();
    return subscribeSql('team', () => void load());
  }, [load]);

  const actorRank = isInspectingAsSuperadmin ? -1 : member ? ROLE_RANKS[member.role] : 99;
  const assignableRoles = useMemo(
    () => ROLE_KEYS.filter((r) => r !== 'owner' && ROLE_RANKS[r] > actorRank),
    [actorRank],
  );

  function canManageTarget(target: OrgMemberDoc): boolean {
    if (!canManage) return false;
    if (target.role === 'owner' || target.userId === user?.uid) return false;
    return isInspectingAsSuperadmin || ROLE_RANKS[target.role] > actorRank;
  }

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    if (!activeOrgId || !inviteEmail.trim()) return;
    setSubmitting(true);
    try {
      await apiPost(`/organizations/${activeOrgId}/invitations`, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      toast(`Invitation sent to ${inviteEmail.trim()}`, 'success');
      setInviteEmail('');
      setInviteOpen(false);
      notifySql('team');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Invitation failed', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRoleChange(target: OrgMemberDoc, nextRole: OrgRoleKey) {
    if (!activeOrgId || nextRole === target.role) return;
    setBusyId(target.userId);
    try {
      await apiPatch(`/organizations/${activeOrgId}/members/${target.userId}`, {
        role: nextRole,
      });
      toast(`Updated ${target.name || target.email} to ${ROLE_LABELS[nextRole]}`, 'success');
      notifySql('team');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Role update failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleStatus(target: OrgMemberDoc) {
    if (!activeOrgId) return;
    const nextStatus = target.status === 'active' ? 'inactive' : 'active';
    setBusyId(target.userId);
    try {
      await apiPatch(`/organizations/${activeOrgId}/members/${target.userId}`, {
        status: nextStatus,
      });
      toast(`Member ${nextStatus === 'active' ? 'activated' : 'deactivated'}`, 'success');
      notifySql('team');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Status update failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(target: OrgMemberDoc) {
    if (!activeOrgId) return;
    setBusyId(target.userId);
    try {
      await apiDelete(`/organizations/${activeOrgId}/members/${target.userId}`);
      toast('Member removed', 'success');
      setConfirmRemoveMember(null);
      notifySql('team', 'leads', 'projects');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Remove failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRevokeInvite(inv: InvitationRow) {
    if (!activeOrgId) return;
    setBusyId(inv.id);
    try {
      await apiDelete(`/organizations/${activeOrgId}/invitations/${inv.id}`);
      toast('Invitation revoked', 'success');
      setConfirmRevokeInvite(null);
      notifySql('team');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not revoke invitation', 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Team Members</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Manage members, role assignments, invitations, and account activation.
          </p>
        </div>
        {canInvite && assignableRoles.length > 0 && !isInspectingAsSuperadmin && (
          <Button size="sm" onClick={() => setInviteOpen(true)}>
            <MailPlus className="h-3.5 w-3.5" />
            Invite Member
          </Button>
        )}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Members ({members.length})</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
              <tr>
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Role</th>
                <th className="py-2 pr-4">Status</th>
                <th className="py-2 pr-4">Joined</th>
                <th className="py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {members.map((m) => {
                const manageable = canManageTarget(m);
                const busy = busyId === m.userId;
                return (
                  <tr key={m.id} className="hover:bg-[var(--bg-elevated)]/40">
                    <td className="py-3 pr-4 font-semibold text-[var(--text-primary)]">{m.name || '—'}</td>
                    <td className="py-3 pr-4 text-[var(--text-muted)]">{m.email}</td>
                    <td className="py-3 pr-4">
                      {manageable ? (
                        <Select
                          className="h-8 w-44 text-xs"
                          disabled={busy}
                          value={m.role}
                          onChange={(e) => void handleRoleChange(m, e.target.value as OrgRoleKey)}
                        >
                          {assignableRoles.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <Badge tone={m.role === 'owner' ? 'magenta' : 'brand'}>
                          {ROLE_LABELS[m.role] ?? m.role}
                        </Badge>
                      )}
                    </td>
                    <td className="py-3 pr-4">
                      <Badge tone={m.status === 'active' ? 'success' : 'neutral'}>{m.status}</Badge>
                    </td>
                    <td className="py-3 pr-4 text-xs text-[var(--text-muted)]">{formatDate(m.joinedAt)}</td>
                    <td className="py-3 text-right">
                      {manageable && (
                        <div className="inline-flex items-center gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => void handleToggleStatus(m)}
                            title={m.status === 'active' ? 'Deactivate' : 'Activate'}
                          >
                            {m.status === 'active' ? (
                              <UserMinus className="h-3.5 w-3.5" />
                            ) : (
                              <UserCheck className="h-3.5 w-3.5" />
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => setConfirmRemoveMember(m)}
                            title="Remove member"
                            aria-label={`Remove ${m.name || m.email}`}
                            className="text-[#d42a4f]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {canInvite && invitations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Pending Invitations ({invitations.length})</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-subtle)]">
            {invitations.map((inv) => (
              <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="font-medium text-[var(--text-primary)]">{inv.email}</div>
                  <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <Badge tone="brand">{ROLE_LABELS[inv.role] ?? inv.role}</Badge>
                    <span>Invited by {inv.invitedByName || 'Admin'}</span>
                    <span>· {formatDate(inv.createdAt)}</span>
                  </div>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyId === inv.id}
                  onClick={() => setConfirmRevokeInvite(inv)}
                >
                  <X className="h-3.5 w-3.5" />
                  Revoke
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <Modal
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite Team Member"
        subtitle="Send an organization invitation by email with a role."
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor="invite-email" className="text-xs font-medium text-[var(--text-muted)]">Email *</label>
            <Input
              id="invite-email"
              type="email"
              required
              placeholder="teammate@company.com"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="invite-role" className="text-xs font-medium text-[var(--text-muted)]">Role *</label>
            <Select id="invite-role" value={inviteRole} onChange={(e) => setInviteRole(e.target.value as OrgRoleKey)}>
              {assignableRoles.map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABELS[r]}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Inviting…' : 'Send Invitation'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(confirmRemoveMember)}
        onClose={() => setConfirmRemoveMember(null)}
        title="Remove team member?"
        description={
          confirmRemoveMember
            ? `Remove ${confirmRemoveMember.name || confirmRemoveMember.email} from this organization? They will lose access immediately and be unassigned from leads and projects.`
            : ''
        }
        confirmLabel="Remove member"
        busy={Boolean(confirmRemoveMember && busyId === confirmRemoveMember.userId)}
        onConfirm={async () => {
          if (confirmRemoveMember) await handleRemove(confirmRemoveMember);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmRevokeInvite)}
        onClose={() => setConfirmRevokeInvite(null)}
        title="Revoke invitation?"
        description={
          confirmRevokeInvite
            ? `Revoke the pending invitation for ${confirmRevokeInvite.email}? They will no longer be able to join using this invitation.`
            : ''
        }
        confirmLabel="Revoke invitation"
        busy={Boolean(confirmRevokeInvite && busyId === confirmRevokeInvite.id)}
        onConfirm={async () => {
          if (confirmRevokeInvite) await handleRevokeInvite(confirmRevokeInvite);
        }}
      />
    </div>
  );
}
