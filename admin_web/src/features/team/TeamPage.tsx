'use client';

import {
  Check,
  Clock,
  Copy,
  Crown,
  Link2,
  MailPlus,
  RefreshCw,
  Search,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { cn } from '@/lib/utils';

interface InvitationRow {
  id: string;
  email: string;
  role: OrgRoleKey;
  status: string;
  invitedByName: string;
  createdAt?: string | null;
}

const ROLE_KEYS = Object.keys(ROLE_LABELS) as OrgRoleKey[];

function getInitials(label: string): string {
  const clean = label.trim();
  if (!clean) return '?';
  const parts = clean.split(/[\s@._-]+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  return clean.slice(0, 2).toUpperCase();
}

export function TeamPage() {
  const { user } = useAuth();
  const { activeOrgId, organization, member, isInspectingAsSuperadmin, can } = useOrg();
  const { toast } = useToast();

  const [members, setMembers] = useState<OrgMemberDoc[]>([]);
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);
  const [activeTab, setActiveTab] = useState<'all' | 'pending'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('all');

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<OrgRoleKey>('sales');
  const [createdInvite, setCreatedInvite] = useState<{
    id: string;
    email: string;
    role: OrgRoleKey;
    link: string;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingRoleUserId, setEditingRoleUserId] = useState<string | null>(null);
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

  function buildInviteLink(invitationId: string): string {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/?invite=${encodeURIComponent(invitationId)}`;
  }

  async function copyInviteLink(invitationId: string) {
    const url = buildInviteLink(invitationId);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(invitationId);
      toast('Invite link copied to clipboard', 'success');
      window.setTimeout(() => setCopiedId((cur) => (cur === invitationId ? null : cur)), 2000);
    } catch {
      toast('Could not copy link — copy it manually from the input', 'error');
    }
  }

  async function handleInvite(e: FormEvent) {
    e.preventDefault();
    if (!activeOrgId || !inviteEmail.trim()) return;
    setSubmitting(true);
    try {
      const res = await apiPost<{ invitationId: string; email: string; role: OrgRoleKey }>(
        `/organizations/${activeOrgId}/invitations`,
        {
          email: inviteEmail.trim(),
          role: inviteRole,
        },
      );
      const link = buildInviteLink(res.invitationId);
      setCreatedInvite({
        id: res.invitationId,
        email: res.email || inviteEmail.trim(),
        role: res.role || inviteRole,
        link,
      });
      toast(`Invitation created for ${inviteEmail.trim()}`, 'success');
      setInviteEmail('');
      notifySql('team');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Invitation failed', 'error');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResendInvite(inv: InvitationRow) {
    if (!activeOrgId) return;
    setBusyId(inv.id);
    try {
      const res = await apiPost<{ invitationId: string }>(`/organizations/${activeOrgId}/invitations`, {
        email: inv.email,
        role: inv.role,
      });
      await copyInviteLink(res.invitationId || inv.id);
      toast(`Invitation refreshed & link copied for ${inv.email}`, 'success');
      notifySql('team');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not resend invitation', 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRoleChange(target: OrgMemberDoc, nextRole: OrgRoleKey) {
    if (!activeOrgId || nextRole === target.role) {
      setEditingRoleUserId(null);
      return;
    }
    setBusyId(target.userId);
    try {
      await apiPatch(`/organizations/${activeOrgId}/members/${target.userId}`, {
        role: nextRole,
      });
      toast(`Updated ${target.name || target.email} to ${ROLE_LABELS[nextRole]}`, 'success');
      setEditingRoleUserId(null);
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

  const activeMembersCount = useMemo(() => members.filter((m) => m.status === 'active').length, [members]);
  const totalCount = members.length + invitations.length;
  const maxSeats = organization?.usageLimits?.maxMembers ?? 25;
  const usedSeats = members.length + invitations.length;
  const remainingSeats = Math.max(0, maxSeats - usedSeats);
  const seatPct = maxSeats > 0 ? Math.min(100, Math.round((usedSeats / maxSeats) * 100)) : 0;

  const q = searchQuery.trim().toLowerCase();
  const filteredMembers = useMemo(() => {
    if (activeTab === 'pending') return [];
    return members.filter((m) => {
      if (roleFilter !== 'all' && m.role !== roleFilter) return false;
      if (!q) return true;
      return (
        (m.name || '').toLowerCase().includes(q) ||
        (m.email || '').toLowerCase().includes(q) ||
        (ROLE_LABELS[m.role] || m.role).toLowerCase().includes(q)
      );
    });
  }, [members, activeTab, roleFilter, q]);

  const filteredInvitations = useMemo(() => {
    if (!canInvite) return [];
    return invitations.filter((inv) => {
      if (roleFilter !== 'all' && inv.role !== roleFilter) return false;
      if (!q) return true;
      return (
        inv.email.toLowerCase().includes(q) ||
        (inv.invitedByName || '').toLowerCase().includes(q) ||
        (ROLE_LABELS[inv.role] || inv.role).toLowerCase().includes(q)
      );
    });
  }, [invitations, canInvite, roleFilter, q]);

  const shownCount = filteredMembers.length + filteredInvitations.length;

  return (
    <div className="space-y-5">
      {/* Breadcrumb */}
      <div className="text-xs font-medium text-[var(--text-muted)]">
        <span>Workspace</span>
        <span className="mx-1.5 opacity-60">/</span>
        <span className="font-semibold text-[var(--text-primary)]">Team</span>
      </div>

      {/* Header + Search / Filter / Primary CTA */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-[26px] leading-tight font-bold tracking-[-0.025em] text-[var(--text-primary)]">
              Team Members
            </h1>
            <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[var(--text-secondary)]">
              {totalCount} total
            </span>
          </div>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Manage workspace members, assign roles, track invitations, and configure access permissions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64 max-w-full">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
            <Input
              aria-label="Search members"
              placeholder="Search members by name, email or role…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-9 pl-8 text-xs"
            />
          </div>
          <Select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-9 w-36 text-xs"
          >
            <option value="all">All roles</option>
            {ROLE_KEYS.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </Select>
          {canInvite && assignableRoles.length > 0 && !isInspectingAsSuperadmin && (
            <Button size="sm" onClick={() => setInviteOpen(true)} className="h-9">
              <MailPlus className="h-3.5 w-3.5" />
              Invite Member
            </Button>
          )}
        </div>
      </div>

      {/* 3 KPI Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Active Members
          </div>
          <div className="mt-2.5 text-[28px] leading-none font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
            {activeMembersCount}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <Clock className="h-3.5 w-3.5 text-amber-500" />
            Pending Invitations
          </div>
          <div className="mt-2.5 text-[28px] leading-none font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
            {invitations.length}
          </div>
        </div>

        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)] p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-medium text-[var(--text-muted)]">
            <Users className="h-3.5 w-3.5 text-[var(--text-muted)]" />
            Available Seats
          </div>
          <div className="mt-2.5 flex items-baseline gap-1 text-[28px] leading-none font-bold tracking-tight tabular-nums text-[var(--text-primary)]">
            <span>{remainingSeats}</span>
            <span className="text-base font-medium text-[var(--text-muted)]">/ {maxSeats}</span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bg-elevated)]">
            <div
              className="h-full rounded-full bg-[var(--text-primary)] transition-all duration-300"
              style={{ width: `${Math.max(4, seatPct)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Underline Tab Bar */}
      <div className="flex flex-wrap items-center gap-6 border-b border-[var(--border-subtle)] text-sm">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={cn(
            '-mb-px cursor-pointer border-b-2 pb-2.5 font-semibold transition-colors',
            activeTab === 'all'
              ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
              : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]',
          )}
        >
          All Members ({members.length})
        </button>
        {canInvite && (
          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className={cn(
              '-mb-px cursor-pointer border-b-2 pb-2.5 font-semibold transition-colors',
              activeTab === 'pending'
                ? 'border-[var(--text-primary)] text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]',
            )}
          >
            Pending Invitations ({invitations.length})
          </button>
        )}
        <Link
          href="/roles"
          className="-mb-px border-b-2 border-transparent pb-2.5 font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
        >
          Roles &amp; Permissions
        </Link>
        <Link
          href="/activity"
          className="-mb-px border-b-2 border-transparent pb-2.5 font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)]"
        >
          Activity Log
        </Link>
      </div>

      {/* Unified Members & Pending Invitations Table */}
      <div className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <tr>
                <th className="py-3 pr-4 pl-5">Name</th>
                <th className="py-3 pr-4">Email</th>
                <th className="py-3 pr-4">Role</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 pr-4">Joined Date</th>
                <th className="py-3 pr-5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredMembers.map((m) => {
                const manageable = canManageTarget(m);
                const busy = busyId === m.userId;
                const isSelf = m.userId === user?.uid;
                const isEditingRole = editingRoleUserId === m.userId;

                return (
                  <tr key={m.id} className="hover:bg-[var(--bg-elevated)]/35">
                    <td className="py-3.5 pr-4 pl-5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-xs font-bold text-[var(--text-primary)]">
                          {getInitials(m.name || m.email)}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-[var(--text-primary)]">
                            {m.name || '—'}
                          </div>
                          {isSelf && (
                            <div className="text-xs text-[var(--text-muted)]">You</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 text-[var(--text-secondary)]">{m.email}</td>
                    <td className="py-3.5 pr-4">
                      {manageable && isEditingRole ? (
                        <Select
                          className="h-8 w-44 text-xs"
                          disabled={busy}
                          value={m.role}
                          onChange={(e) => void handleRoleChange(m, e.target.value as OrgRoleKey)}
                          onBlur={() => setEditingRoleUserId(null)}
                        >
                          {assignableRoles.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <Badge tone={m.role === 'owner' ? 'magenta' : 'brand'}>
                          {m.role === 'owner' && <Crown className="mr-1 inline h-3 w-3" />}
                          {ROLE_LABELS[m.role] ?? m.role}
                        </Badge>
                      )}
                    </td>
                    <td className="py-3.5 pr-4">
                      <Badge tone={m.status === 'active' ? 'success' : 'neutral'}>
                        {m.status === 'active' ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="py-3.5 pr-4 text-xs tabular-nums text-[var(--text-secondary)]">
                      {formatDate(m.joinedAt)}
                    </td>
                    <td className="py-3.5 pr-5 text-right">
                      {manageable ? (
                        <div className="inline-flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={busy}
                            onClick={() =>
                              setEditingRoleUserId((cur) => (cur === m.userId ? null : m.userId))
                            }
                          >
                            Edit Role
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            disabled={busy}
                            onClick={() => void handleToggleStatus(m)}
                            title={m.status === 'active' ? 'Deactivate member' : 'Activate member'}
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
                      ) : (
                        <span className="text-xs text-[var(--text-muted)]">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}

              {filteredInvitations.map((inv) => {
                const busy = busyId === inv.id;
                return (
                  <tr key={inv.id} className="hover:bg-[var(--bg-elevated)]/35">
                    <td className="py-3.5 pr-4 pl-5">
                      <div className="flex items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--bg-elevated)] text-xs font-bold text-[var(--text-secondary)]">
                          {getInitials(inv.email)}
                        </span>
                        <div className="min-w-0">
                          <div className="truncate font-semibold text-[var(--text-primary)]">
                            {inv.email}
                          </div>
                          <div className="text-xs text-[var(--text-muted)]">
                            Invited by {inv.invitedByName || 'Admin'}
                            {inv.createdAt ? ` · ${formatDate(inv.createdAt)}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 text-[var(--text-muted)]">{inv.email}</td>
                    <td className="py-3.5 pr-4">
                      <Badge tone="brand">{ROLE_LABELS[inv.role] ?? inv.role}</Badge>
                    </td>
                    <td className="py-3.5 pr-4">
                      <Badge tone="warning">
                        <Clock className="mr-1 inline h-3 w-3" />
                        Pending Invitation
                      </Badge>
                    </td>
                    <td className="py-3.5 pr-4 text-xs text-[var(--text-muted)]">—</td>
                    <td className="py-3.5 pr-5 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void copyInviteLink(inv.id)}
                        >
                          {copiedId === inv.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Link2 className="h-3.5 w-3.5" />
                          )}
                          {copiedId === inv.id ? 'Copied' : 'Copy Link'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => void handleResendInvite(inv)}
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : ''}`} />
                          Resend Invite
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => setConfirmRevokeInvite(inv)}
                          className="text-[#d42a4f] hover:text-[#b91c1c]"
                        >
                          <X className="h-3.5 w-3.5" />
                          Revoke
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {shownCount === 0 && (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-sm text-[var(--text-muted)]">
                    {activeTab === 'pending'
                      ? 'No pending invitations match your filter.'
                      : 'No team members match your search.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Table Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)]/25 px-5 py-3 text-xs text-[var(--text-muted)]">
          <span>
            Showing {shownCount === 0 ? 0 : 1}–{shownCount} of {totalCount} members ·{' '}
            <strong className="font-semibold text-[var(--text-secondary)]">
              {remainingSeats} seat{remainingSeats === 1 ? '' : 's'} remaining
            </strong>{' '}
            in your plan
          </span>
        </div>
      </div>

      {/* Invite Modal */}
      <Modal
        open={inviteOpen}
        onClose={() => {
          setInviteOpen(false);
          setCreatedInvite(null);
        }}
        title={createdInvite ? 'Invitation Created' : 'Invite Team Member'}
        subtitle={
          createdInvite
            ? `Share this direct link with ${createdInvite.email} so they can sign in and accept.`
            : 'Create an organization invitation for a teammate and share the direct link.'
        }
      >
        {createdInvite ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/70 px-3.5 py-3 text-xs text-emerald-900 dark:border-emerald-400/25 dark:bg-emerald-950/40 dark:text-emerald-200">
              Invited <strong>{createdInvite.email}</strong> as{' '}
              <strong>{ROLE_LABELS[createdInvite.role] ?? createdInvite.role}</strong>. They will also see an
              invitation banner automatically when they sign in to the web app.
            </div>
            <div className="space-y-1.5">
              <label htmlFor="created-invite-link" className="text-xs font-medium text-[var(--text-muted)]">
                Direct invite link
              </label>
              <div className="flex gap-2">
                <Input
                  id="created-invite-link"
                  readOnly
                  value={createdInvite.link}
                  onFocus={(e) => e.currentTarget.select()}
                  className="font-mono text-xs"
                />
                <Button type="button" onClick={() => void copyInviteLink(createdInvite.id)}>
                  {copiedId === createdInvite.id ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copiedId === createdInvite.id ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setCreatedInvite(null)}>
                Invite another
              </Button>
              <Button
                type="button"
                onClick={() => {
                  setInviteOpen(false);
                  setCreatedInvite(null);
                }}
              >
                Done
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleInvite} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="invite-email" className="text-xs font-medium text-[var(--text-muted)]">
                Email *
              </label>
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
              <label htmlFor="invite-role" className="text-xs font-medium text-[var(--text-muted)]">
                Role *
              </label>
              <Select
                id="invite-role"
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as OrgRoleKey)}
              >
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
                {submitting ? 'Inviting…' : 'Create Invitation'}
              </Button>
            </div>
          </form>
        )}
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
        onConfirm={() => {
          if (confirmRemoveMember) return handleRemove(confirmRemoveMember);
        }}
      />

      <ConfirmDialog
        open={Boolean(confirmRevokeInvite)}
        onClose={() => setConfirmRevokeInvite(null)}
        title="Revoke invitation?"
        description={
          confirmRevokeInvite
            ? `Revoke the pending invitation for ${confirmRevokeInvite.email}? They will no longer be able to accept it.`
            : ''
        }
        confirmLabel="Revoke invitation"
        busy={Boolean(confirmRevokeInvite && busyId === confirmRevokeInvite.id)}
        onConfirm={() => {
          if (confirmRevokeInvite) return handleRevokeInvite(confirmRevokeInvite);
        }}
      />
    </div>
  );
}
