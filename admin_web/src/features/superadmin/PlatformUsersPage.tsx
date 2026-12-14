'use client';

import {
  ArrowUpDown,
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
} from 'lucide-react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';

import {
  EmptyState,
  PageHeading,
  Panel,
  PanelTitle,
  StatusDot,
  formatDate,
} from '@/components/briefly/ui';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Select } from '@/components/ui/input';
import { Drawer, Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/useAuth';
import { apiGet, apiPatch, apiPost, apiRequest } from '@/lib/api/client';
import { ROLE_LABELS, type OrgRoleKey } from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { ErrorBanner, PaginationFooter, TableSkeleton } from './SuperadminShared';

interface PlatformUser {
  uid: string;
  email: string;
  name: string;
  phone: string;
  emailVerified: boolean;
  disabled: boolean;
  isSuperadmin: boolean;
  createdAt: string | null;
  lastSignInTime: string | null;
  memberships: Array<{
    orgId: string;
    organizationName: string;
    role: OrgRoleKey;
    status: string;
  }>;
}

interface OrgChoice {
  id: string;
  name: string;
}

type SortKey = 'name' | 'memberships' | 'lastSignInTime';

const ASSIGNABLE_ROLES = (Object.keys(ROLE_LABELS) as OrgRoleKey[]).filter((r) => r !== 'owner');

function generateTempPassword(length = 14): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';
  const arr = new Uint32Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  }
  return Array.from(arr, (n) => chars[n % chars.length]).join('');
}

export function PlatformUsersPage() {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const formId = useId();

  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [orgs, setOrgs] = useState<OrgChoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState(() => searchParams.get('q') ?? '');
  const [roleFilter, setRoleFilter] = useState(() => searchParams.get('role') ?? 'all');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') ?? 'all');
  const [sortKey, setSortKey] = useState<SortKey>(
    () => (searchParams.get('sort') as SortKey) || 'name',
  );
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>(
    () => (searchParams.get('dir') === 'desc' ? 'desc' : 'asc'),
  );

  // Sync filters to URL
  useEffect(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('q', search.trim());
    if (roleFilter !== 'all') params.set('role', roleFilter);
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (sortKey !== 'name') params.set('sort', sortKey);
    if (sortDir !== 'asc') params.set('dir', sortDir);
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [search, roleFilter, statusFilter, sortKey, sortDir, pathname, router]);

  const [selected, setSelected] = useState<PlatformUser | null>(null);
  const [assignOrgId, setAssignOrgId] = useState('');
  const [assignRole, setAssignRole] = useState<OrgRoleKey>('admin');
  const [busy, setBusy] = useState(false);
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    tone: 'destructive' | 'default';
    uid: string;
    payload: Record<string, unknown>;
    successMsg: string;
  } | null>(null);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [newOrgId, setNewOrgId] = useState('');
  const [newRole, setNewRole] = useState<OrgRoleKey>('admin');

  const abortRef = useRef<AbortController | null>(null);

  // One-time bootstrap for org list
  useEffect(() => {
    void apiGet<{ items: OrgChoice[] }>('/superadmin/organizations?limit=200')
      .then((res) => {
        const orgItems = res.items ?? [];
        setOrgs(orgItems);
        if (orgItems[0]) setAssignOrgId((prev) => prev || orgItems[0]!.id);
      })
      .catch(() => undefined);
  }, []);

  const load = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ items: PlatformUser[] }>('/superadmin/users?limit=100', {
        signal: controller.signal,
      });
      const items = res.data.items ?? [];
      setUsers(items);
      setNextCursor(res.meta.nextCursor ?? null);
      setSelected((prev) => (prev ? (items.find((u) => u.uid === prev.uid) ?? null) : null));
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setError(err instanceof Error ? err.message : 'Failed to load platform users');
    } finally {
      if (abortRef.current === controller) setLoading(false);
    }
  }, []);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await apiRequest<{ items: PlatformUser[] }>(
        `/superadmin/users?limit=100&cursor=${encodeURIComponent(nextCursor)}`,
      );
      setUsers((prev) => {
        const seen = new Set(prev.map((u) => u.uid));
        const extra = (res.data.items ?? []).filter((u) => !seen.has(u.uid));
        return [...prev, ...extra];
      });
      setNextCursor(res.meta.nextCursor ?? null);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load more users', 'error');
    } finally {
      setLoadingMore(false);
    }
  }, [nextCursor, loadingMore, toast]);

  useEffect(() => {
    void load();
    return () => abortRef.current?.abort();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = users.filter((u) => {
      if (roleFilter === 'superadmin' && !u.isSuperadmin) return false;
      if (roleFilter === 'standard' && u.isSuperadmin) return false;
      if (statusFilter === 'active' && u.disabled) return false;
      if (statusFilter === 'disabled' && !u.disabled) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.memberships.some((m) => m.organizationName.toLowerCase().includes(q))
      );
    });
    const dir = sortDir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      if (sortKey === 'memberships') return (a.memberships.length - b.memberships.length) * dir;
      if (sortKey === 'lastSignInTime') {
        const ta = a.lastSignInTime ? new Date(a.lastSignInTime).getTime() : 0;
        const tb = b.lastSignInTime ? new Date(b.lastSignInTime).getTime() : 0;
        return (ta - tb) * dir;
      }
      return (a.name || a.email).localeCompare(b.name || b.email) * dir;
    });
  }, [users, search, roleFilter, statusFilter, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortKey(key);
      setSortDir(key === 'name' ? 'asc' : 'desc');
    }
  }

  function openCreateModal() {
    setNewName('');
    setNewEmail('');
    setNewPassword('');
    setShowPassword(false);
    setNewOrgId('');
    setNewRole('admin');
    setCreateOpen(true);
  }

  async function invokeManage(uid: string, payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    try {
      const res = await apiPatch<{ resetLink?: string }>(`/superadmin/users/${uid}`, payload);
      if (res.resetLink && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(res.resetLink).catch(() => undefined);
      }
      toast(successMsg, 'success');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Action failed', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateUser(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await apiPost('/superadmin/users', {
        name: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        organizationId: newOrgId || undefined,
        role: newOrgId ? newRole : undefined,
      });
      toast('User account created', 'success');
      setCreateOpen(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      setNewOrgId('');
      setNewRole('admin');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create user', 'error');
    } finally {
      setBusy(false);
    }
  }

  const hasFilters = Boolean(search.trim() || roleFilter !== 'all' || statusFilter !== 'all');

  return (
    <div className="space-y-5">
      <PageHeading
        title="People & Admins"
        subtitle="Manage SaaS user accounts, organization memberships, support actions, and Superadmin privileges."
        actions={
          <>
            <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={cn('h-3.5 w-3.5', loading && 'animate-spin')} />
              Refresh
            </Button>
            <Button size="sm" variant="solid" onClick={openCreateModal}>
              <Plus className="h-3.5 w-3.5" />
              Create User
            </Button>
          </>
        }
      />

      {error ? (
        <ErrorBanner title="Failed to load platform users" message={error} onRetry={() => void load()} />
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full sm:w-80">
          <Input
            placeholder="Search name, email, or organization…"
            aria-label="Search people"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select
          aria-label="Filter by platform role"
          className="w-40"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
        >
          <option value="all">All roles</option>
          <option value="superadmin">Superadmins</option>
          <option value="standard">Standard users</option>
        </Select>
        <Select
          aria-label="Filter by account status"
          className="w-36"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="disabled">Disabled</option>
        </Select>
        {hasFilters && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              setSearch('');
              setRoleFilter('all');
              setStatusFilter('all');
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear filters
          </Button>
        )}
      </div>

      {loading && users.length === 0 ? (
        <TableSkeleton rows={6} cols={5} />
      ) : !error && filtered.length === 0 ? (
        <EmptyState
          title={hasFilters ? 'No users match your filters' : 'No platform users yet'}
          body={
            hasFilters
              ? 'Try clearing your search or role/status filters.'
              : 'Create a platform user account to get started.'
          }
          action={
            hasFilters ? (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSearch('');
                  setRoleFilter('all');
                  setStatusFilter('all');
                }}
              >
                Clear filters
              </Button>
            ) : (
              <Button size="sm" variant="solid" onClick={openCreateModal}>
                <Plus className="h-3.5 w-3.5" />
                Create User
              </Button>
            )
          }
        />
      ) : (
        <Panel>
          <PanelTitle
            right={
              <span className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                {filtered.length} shown{nextCursor ? ' · more available' : ''}
              </span>
            }
          >
            <span className="inline-flex items-center gap-2">
              <Users className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              Platform Users
            </span>
          </PanelTitle>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
                <tr>
                  <th className="py-2.5 pr-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--text-primary)]"
                    >
                      Person <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 pr-4">Platform Role</th>
                  <th className="py-2.5 pr-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('memberships')}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--text-primary)]"
                    >
                      Organizations <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 pr-4">
                    <button
                      type="button"
                      onClick={() => toggleSort('lastSignInTime')}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--text-primary)]"
                    >
                      Last Sign-In <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="py-2.5 pr-4">Account</th>
                  <th className="py-2.5 text-right">Manage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {filtered.map((u) => {
                  const visibleMemberships = u.memberships.slice(0, 3);
                  const extraMemberships = u.memberships.length - visibleMemberships.length;
                  return (
                    <tr key={u.uid} className="hover:bg-[var(--bg-elevated)]/40">
                      <td className="py-3 pr-4">
                        <button
                          type="button"
                          onClick={() => setSelected(u)}
                          className="max-w-[220px] cursor-pointer truncate text-left font-semibold text-[var(--text-primary)] hover:text-[var(--accent)] hover:underline"
                        >
                          {u.name || '—'}
                        </button>
                        <div className="max-w-[240px] truncate text-xs text-[var(--text-muted)]">{u.email}</div>
                      </td>
                      <td className="py-3 pr-4">
                        {u.isSuperadmin ? (
                          <Badge tone="brand">
                            <Crown className="h-3 w-3" /> Superadmin
                          </Badge>
                        ) : (
                          <Badge tone="neutral">Standard User</Badge>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="flex flex-wrap gap-1">
                          {visibleMemberships.map((m) => (
                            <Badge key={m.orgId} tone={m.status === 'active' ? 'brand' : 'neutral'}>
                              {m.organizationName}: {ROLE_LABELS[m.role] ?? m.role}
                            </Badge>
                          ))}
                          {extraMemberships > 0 ? (
                            <Badge tone="neutral">+{extraMemberships} more</Badge>
                          ) : null}
                          {u.memberships.length === 0 && (
                            <span className="text-xs text-[var(--text-muted)]">No orgs</span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 pr-4 text-xs text-[var(--text-muted)] tabular-nums">
                        {u.lastSignInTime ? formatDate(u.lastSignInTime) : 'Never'}
                      </td>
                      <td className="py-3 pr-4">
                        <StatusDot status={u.disabled ? 'blocked' : 'active'} />
                      </td>
                      <td className="py-3 text-right">
                        <Button size="sm" variant="outline" onClick={() => setSelected(u)}>
                          <Shield className="h-3.5 w-3.5" />
                          Manage
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <PaginationFooter
            count={filtered.length}
            label="users"
            hasMore={Boolean(nextCursor)}
            loadingMore={loadingMore}
            onLoadMore={() => void loadMore()}
          />
        </Panel>
      )}

      {/* User Support & Access Drawer */}
      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || selected?.email || ''}
        subtitle={selected ? `${selected.email} · UID: ${selected.uid}` : ''}
        widthClass="max-w-lg"
      >
        {selected && (
          <div className="space-y-6">
            {/* Metadata summary */}
            <div className="grid gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 p-4 text-xs sm:grid-cols-2">
              <div>
                <div className="text-[var(--text-muted)]">Email Verification</div>
                <div className="mt-1">
                  <Badge tone={selected.emailVerified ? 'success' : 'warning'}>
                    {selected.emailVerified ? 'Verified' : 'Unverified'}
                  </Badge>
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Last Sign-In</div>
                <div className="mt-1 font-medium text-[var(--text-primary)] tabular-nums">
                  {selected.lastSignInTime ? formatDate(selected.lastSignInTime) : 'Never signed in'}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Account Created</div>
                <div className="mt-1 font-medium text-[var(--text-primary)] tabular-nums">
                  {selected.createdAt ? formatDate(selected.createdAt) : '—'}
                </div>
              </div>
              <div>
                <div className="text-[var(--text-muted)]">Phone</div>
                <div className="mt-1 font-medium text-[var(--text-primary)]">{selected.phone || '—'}</div>
              </div>
            </div>

            {/* Platform Privilege & Support Actions */}
            <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 p-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Account &amp; Support Controls
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant={selected.isSuperadmin ? 'outline' : 'solid'}
                  disabled={busy || selected.uid === currentUser?.uid}
                  onClick={() =>
                    setPendingConfirm({
                      title: selected.isSuperadmin ? 'Revoke Superadmin privileges?' : 'Promote to Superadmin?',
                      description: selected.isSuperadmin
                        ? `${selected.name || selected.email} will lose platform-wide Superadmin access immediately.`
                        : `${selected.name || selected.email} will gain full platform-wide Superadmin access across all organizations.`,
                      confirmLabel: selected.isSuperadmin ? 'Revoke Superadmin' : 'Promote to Superadmin',
                      tone: selected.isSuperadmin ? 'destructive' : 'default',
                      uid: selected.uid,
                      payload: { action: selected.isSuperadmin ? 'revoke_superadmin' : 'grant_superadmin' },
                      successMsg: selected.isSuperadmin ? 'Superadmin revoked' : 'Promoted to Superadmin',
                    })
                  }
                >
                  <Crown className="h-3.5 w-3.5" />
                  {selected.isSuperadmin ? 'Revoke Superadmin' : 'Promote to Superadmin'}
                </Button>
                <Button
                  size="sm"
                  variant={selected.disabled ? 'outline' : 'destructive'}
                  disabled={busy || selected.uid === currentUser?.uid}
                  onClick={() =>
                    setPendingConfirm({
                      title: selected.disabled ? 'Re-enable user account?' : 'Disable user account?',
                      description: selected.disabled
                        ? `${selected.name || selected.email} will be able to sign in again.`
                        : `${selected.name || selected.email} will be signed out and blocked from accessing the platform.`,
                      confirmLabel: selected.disabled ? 'Enable Account' : 'Disable Account',
                      tone: selected.disabled ? 'default' : 'destructive',
                      uid: selected.uid,
                      payload: { action: selected.disabled ? 'enable' : 'disable' },
                      successMsg: selected.disabled ? 'Account enabled' : 'Account disabled',
                    })
                  }
                >
                  {selected.disabled ? <UserCheck className="h-3.5 w-3.5" /> : <UserMinus className="h-3.5 w-3.5" />}
                  {selected.disabled ? 'Enable Account' : 'Disable Account'}
                </Button>
                {!selected.emailVerified ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void invokeManage(selected.uid, { action: 'verify_email' }, 'Email marked as verified')
                    }
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Verify Email
                  </Button>
                ) : null}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    setPendingConfirm({
                      title: 'Force sign-out all sessions?',
                      description: `All active refresh tokens for ${selected.name || selected.email} will be revoked immediately.`,
                      confirmLabel: 'Revoke Sessions',
                      tone: 'destructive',
                      uid: selected.uid,
                      payload: { action: 'revoke_sessions' },
                      successMsg: 'All active sessions revoked',
                    })
                  }
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Revoke Sessions
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    void invokeManage(
                      selected.uid,
                      { action: 'send_password_reset' },
                      'Password reset link generated and copied to clipboard',
                    )
                  }
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  Copy Reset Link
                </Button>
              </div>
              {selected.uid === currentUser?.uid ? (
                <p className="text-[11px] text-[var(--text-muted)]">
                  Self-protection active: you cannot demote or disable your own Superadmin account.
                </p>
              ) : null}
            </div>

            {/* Assign to Org */}
            <div className="space-y-2.5">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Assign to Organization</h3>
              <div className="flex flex-wrap gap-2">
                <Select
                  aria-label="Organization to assign"
                  className="min-w-[180px] flex-1"
                  value={assignOrgId}
                  onChange={(e) => setAssignOrgId(e.target.value)}
                >
                  {orgs.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </Select>
                <Select
                  aria-label="Role in organization"
                  className="w-40"
                  value={assignRole}
                  onChange={(e) => setAssignRole(e.target.value as OrgRoleKey)}
                >
                  {ASSIGNABLE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </Select>
                <Button
                  size="sm"
                  variant="solid"
                  disabled={busy || !assignOrgId}
                  onClick={() =>
                    void invokeManage(
                      selected.uid,
                      {
                        action: 'assign_to_org',
                        organizationId: assignOrgId,
                        role: assignRole,
                      },
                      'User assigned to organization',
                    )
                  }
                >
                  Assign
                </Button>
              </div>
            </div>

            {/* Memberships */}
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                Organization Memberships ({selected.memberships.length})
              </h3>
              <div className="space-y-2">
                {selected.memberships.map((m) => (
                  <div
                    key={m.orgId}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] p-3"
                  >
                    <div>
                      <div className="font-semibold text-[var(--text-primary)]">{m.organizationName}</div>
                      <div className="mt-0.5">
                        <StatusDot status={m.status === 'active' ? 'active' : 'on_hold'} />
                      </div>
                    </div>
                    {m.role === 'owner' ? (
                      <Badge tone="brand">Organization Owner</Badge>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <Select
                          aria-label={`Role for ${m.organizationName}`}
                          className="h-8 w-36 text-xs"
                          disabled={busy}
                          value={m.role}
                          onChange={(e) =>
                            void invokeManage(
                              selected.uid,
                              {
                                action: 'update_org_role',
                                organizationId: m.orgId,
                                role: e.target.value,
                              },
                              'Organization role updated',
                            )
                          }
                        >
                          {ASSIGNABLE_ROLES.map((r) => (
                            <option key={r} value={r}>
                              {ROLE_LABELS[r]}
                            </option>
                          ))}
                        </Select>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() =>
                            setPendingConfirm({
                              title:
                                m.status === 'active'
                                  ? `Pause membership in ${m.organizationName}?`
                                  : `Reactivate membership in ${m.organizationName}?`,
                              description:
                                m.status === 'active'
                                  ? `Pausing blocks ${selected.name || selected.email} from accessing ${m.organizationName} and clears custom permission overrides.`
                                  : `Reactivating restores access to ${m.organizationName} with default ${ROLE_LABELS[m.role] ?? m.role} role permissions.`,
                              confirmLabel: m.status === 'active' ? 'Pause Member' : 'Activate Member',
                              tone: m.status === 'active' ? 'destructive' : 'default',
                              uid: selected.uid,
                              payload: {
                                action: 'set_org_status',
                                organizationId: m.orgId,
                                status: m.status === 'active' ? 'inactive' : 'active',
                              },
                              successMsg: 'Member status updated',
                            })
                          }
                        >
                          {m.status === 'active' ? 'Pause' : 'Activate'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          aria-label={`Remove from ${m.organizationName}`}
                          onClick={() =>
                            setPendingConfirm({
                              title: `Remove from ${m.organizationName}?`,
                              description: `${selected.name || selected.email} will lose access to ${m.organizationName} and be unassigned from its projects and leads.`,
                              confirmLabel: 'Remove from org',
                              tone: 'destructive',
                              uid: selected.uid,
                              payload: { action: 'remove_from_org', organizationId: m.orgId },
                              successMsg: 'Removed from organization',
                            })
                          }
                          className="text-red-600 dark:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
                {selected.memberships.length === 0 && (
                  <p className="text-xs text-[var(--text-muted)]">Not a member of any organization yet.</p>
                )}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Create Platform User Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Platform User"
        subtitle="Provision a new Firebase Auth account and optionally place them directly into an organization."
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="space-y-1">
            <label htmlFor={`${formId}-name`} className="text-xs font-medium text-[var(--text-muted)]">
              Full Name *
            </label>
            <Input
              id={`${formId}-name`}
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Priya Nair"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor={`${formId}-email`} className="text-xs font-medium text-[var(--text-muted)]">
              Email *
            </label>
            <Input
              id={`${formId}-email`}
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="priya@client.com"
            />
          </div>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label htmlFor={`${formId}-password`} className="text-xs font-medium text-[var(--text-muted)]">
                Initial Password *
              </label>
              <button
                type="button"
                onClick={() => {
                  const pwd = generateTempPassword();
                  setNewPassword(pwd);
                  setShowPassword(true);
                  if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    void navigator.clipboard.writeText(pwd).catch(() => undefined);
                  }
                  toast('Temporary password generated and copied', 'success');
                }}
                className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--accent)] hover:underline"
              >
                <Sparkles className="h-3 w-3" /> Generate
              </button>
            </div>
            <div className="relative">
              <Input
                id={`${formId}-password`}
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="pr-10"
              />
              <button
                type="button"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor={`${formId}-org`} className="text-xs font-medium text-[var(--text-muted)]">
                Assign Org (optional)
              </label>
              <Select
                id={`${formId}-org`}
                value={newOrgId}
                onChange={(e) => setNewOrgId(e.target.value)}
              >
                <option value="">None</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label htmlFor={`${formId}-role`} className="text-xs font-medium text-[var(--text-muted)]">
                Role
              </label>
              <Select
                id={`${formId}-role`}
                disabled={!newOrgId}
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as OrgRoleKey)}
              >
                {ASSIGNABLE_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="solid" disabled={busy}>
              {busy ? 'Creating…' : 'Create User'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(pendingConfirm)}
        onClose={() => setPendingConfirm(null)}
        title={pendingConfirm?.title ?? ''}
        description={pendingConfirm?.description ?? ''}
        confirmLabel={pendingConfirm?.confirmLabel ?? 'Confirm'}
        tone={pendingConfirm?.tone ?? 'destructive'}
        busy={busy}
        onConfirm={async () => {
          if (!pendingConfirm) return;
          const target = pendingConfirm;
          setPendingConfirm(null);
          await invokeManage(target.uid, target.payload, target.successMsg);
        }}
      />
    </div>
  );
}
