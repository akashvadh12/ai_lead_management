'use client';

import {
  AlertTriangle,
  Building2,
  Check,
  Crown,
  Info,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { EmptyState, PageHeading, Panel, PanelTitle } from '@/components/briefly/ui';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Select } from '@/components/ui/input';
import { SlidingTabs } from '@/components/ui/sliding-tabs';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/useAuth';
import { apiGet, apiPatch } from '@/lib/api/client';
import {
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_CATALOGUE,
  ROLE_LABELS,
  type AppPermission,
  type OrgRoleKey,
} from '@/lib/permissions';
import { cn } from '@/lib/utils';
import { ErrorBanner, TableSkeleton } from './SuperadminShared';

type EditableRole = Exclude<OrgRoleKey, 'owner'>;

const EDITABLE_ROLES: EditableRole[] = [
  'admin',
  'manager',
  'sales',
  'developer',
  'tester',
  'designer',
  'viewer',
];

const DESTRUCTIVE_PERMISSIONS = new Set<string>([
  'leads.delete',
  'projects.delete',
  'meetings.delete',
  'members.remove',
  'roles.manage',
  'organization.manage',
]);

interface OrgOption {
  id: string;
  name: string;
  plan: string;
  status: string;
  memberCount: number;
}

interface OrgMemberAccess {
  uid: string;
  name: string;
  email: string;
  isPlatformAdmin: boolean;
  role: OrgRoleKey;
  status: string;
  permissions: AppPermission[];
  hasCustomOverride?: boolean;
}

interface OrgAccessPayload {
  organization: {
    id: string;
    name: string;
    plan: string;
    status: string;
    ownerUid: string;
  };
  rolePermissions: Record<EditableRole, AppPermission[]>;
  members: OrgMemberAccess[];
}

interface PlatformUserSummary {
  uid: string;
  name: string;
  email: string;
  disabled: boolean;
  isSuperadmin: boolean;
}

type TabKey = 'roles' | 'members' | 'admins';

export function AccessControlPage() {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const initialOrgParam = searchParams.get('org') ?? '';

  const [tab, setTab] = useState<TabKey>('roles');
  const [orgs, setOrgs] = useState<OrgOption[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState(initialOrgParam);
  const [invalidOrgParam, setInvalidOrgParam] = useState<string | null>(null);
  const [access, setAccess] = useState<OrgAccessPayload | null>(null);
  const [platformUsers, setPlatformUsers] = useState<PlatformUserSummary[]>([]);
  const [loadingBootstrap, setLoadingBootstrap] = useState(true);
  const [loadingOrg, setLoadingOrg] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Role matrix state
  const [selectedRole, setSelectedRole] = useState<EditableRole>('admin');
  const [draftRolePerms, setDraftRolePerms] = useState<Set<AppPermission>>(new Set());
  const [resetCustomOverrides, setResetCustomOverrides] = useState(false);
  const [permQuery, setPermQuery] = useState('');

  // Member override state
  const [selectedMemberUid, setSelectedMemberUid] = useState('');
  const [draftMemberPerms, setDraftMemberPerms] = useState<Set<AppPermission>>(new Set());

  // Unsaved-changes guard
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  // Platform admins tab search + confirm
  const [adminSearch, setAdminSearch] = useState('');
  const [confirmAdmin, setConfirmAdmin] = useState<{
    uid: string;
    name: string;
    grant: boolean;
  } | null>(null);

  const selectedRoleRef = useRef<EditableRole>(selectedRole);
  selectedRoleRef.current = selectedRole;

  const groupedCatalogue = useMemo(() => {
    const q = permQuery.trim().toLowerCase();
    const groups = new Map<string, (typeof PERMISSION_CATALOGUE)[number][]>();
    for (const item of PERMISSION_CATALOGUE) {
      if (
        q &&
        !item.label.toLowerCase().includes(q) &&
        !item.key.toLowerCase().includes(q) &&
        !item.group.toLowerCase().includes(q)
      ) {
        continue;
      }
      const list = groups.get(item.group) ?? [];
      list.push(item);
      groups.set(item.group, list);
    }
    return Array.from(groups.entries());
  }, [permQuery]);

  const loadBootstrap = useCallback(async () => {
    setLoadingBootstrap(true);
    setError(null);
    try {
      const [orgsRes, usersRes] = await Promise.all([
        apiGet<{ items: OrgOption[] }>('/superadmin/organizations?limit=200'),
        apiGet<{ items: PlatformUserSummary[] }>('/superadmin/users?limit=200'),
      ]);
      const orgItems = orgsRes.items ?? [];
      setOrgs(orgItems);
      setPlatformUsers(usersRes.items ?? []);

      if (orgItems.length === 0) {
        setSelectedOrgId('');
        setInvalidOrgParam(null);
      } else {
        setSelectedOrgId((prev) => {
          if (prev && orgItems.some((o) => o.id === prev)) {
            setInvalidOrgParam(null);
            return prev;
          }
          if (prev && !orgItems.some((o) => o.id === prev)) {
            setInvalidOrgParam(prev);
          } else {
            setInvalidOrgParam(null);
          }
          return orgItems[0]!.id;
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load access data');
    } finally {
      setLoadingBootstrap(false);
    }
  }, []);

  const loadOrgAccess = useCallback(async (orgId: string) => {
    if (!orgId) {
      setAccess(null);
      return;
    }
    setLoadingOrg(true);
    setError(null);
    try {
      const res = await apiGet<OrgAccessPayload>(`/superadmin/organizations/${orgId}/access`);
      setAccess(res);
      setDraftRolePerms(new Set(res.rolePermissions[selectedRoleRef.current] ?? []));
      setResetCustomOverrides(false);
      const firstNonOwner = res.members.find((m) => m.role !== 'owner') ?? res.members[0];
      if (firstNonOwner) {
        setSelectedMemberUid((prev) => {
          const exists = res.members.some((m) => m.uid === prev);
          return exists ? prev : firstNonOwner.uid;
        });
      } else {
        setSelectedMemberUid('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load organization access');
    } finally {
      setLoadingOrg(false);
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    if (selectedOrgId) {
      void loadOrgAccess(selectedOrgId);
      const qs = new URLSearchParams(searchParams.toString());
      if (qs.get('org') !== selectedOrgId) {
        qs.set('org', selectedOrgId);
        router.replace(`${pathname}?${qs.toString()}`, { scroll: false });
      }
    }
  }, [selectedOrgId, loadOrgAccess, pathname, router, searchParams]);

  // Instant local sync when switching role (no network refetch!)
  useEffect(() => {
    if (access) {
      setDraftRolePerms(new Set(access.rolePermissions[selectedRole] ?? []));
      setResetCustomOverrides(false);
    }
  }, [access, selectedRole]);

  const selectedMember = useMemo(
    () => access?.members.find((m) => m.uid === selectedMemberUid) ?? null,
    [access, selectedMemberUid],
  );

  useEffect(() => {
    if (selectedMember) {
      setDraftMemberPerms(new Set(selectedMember.permissions));
    } else {
      setDraftMemberPerms(new Set());
    }
  }, [selectedMember]);

  const roleDirty = useMemo(() => {
    if (!access) return false;
    const base = new Set(access.rolePermissions[selectedRole] ?? []);
    if (base.size !== draftRolePerms.size) return true;
    for (const p of draftRolePerms) if (!base.has(p)) return true;
    return false;
  }, [access, selectedRole, draftRolePerms]);

  const memberDirty = useMemo(() => {
    if (!selectedMember) return false;
    const base = new Set(selectedMember.permissions);
    if (base.size !== draftMemberPerms.size) return true;
    for (const p of draftMemberPerms) if (!base.has(p)) return true;
    return false;
  }, [selectedMember, draftMemberPerms]);

  const isDirty = (tab === 'roles' && roleDirty) || (tab === 'members' && memberDirty);

  function guardDirty(action: () => void) {
    if (isDirty) {
      setPendingAction(() => action);
    } else {
      action();
    }
  }

  const roleImpact = useMemo(() => {
    if (!access) return { activeCount: 0, customOverrideCount: 0 };
    const membersOfRole = access.members.filter(
      (m) => m.role === selectedRole && m.status === 'active',
    );
    const customOverrideCount = membersOfRole.filter((m) => m.hasCustomOverride).length;
    return { activeCount: membersOfRole.length, customOverrideCount };
  }, [access, selectedRole]);

  const memberBaseRolePerms = useMemo(() => {
    if (!access || !selectedMember || selectedMember.role === 'owner') return new Set<AppPermission>();
    return new Set(
      access.rolePermissions[selectedMember.role as EditableRole] ??
        DEFAULT_ROLE_PERMISSIONS[selectedMember.role] ??
        [],
    );
  }, [access, selectedMember]);

  async function saveRolePermissions() {
    if (!selectedOrgId) return;
    setSaving(true);
    try {
      const res = await apiPatch<{
        updatedMembers?: number;
        preservedCustomOverrides?: number;
      }>(`/superadmin/organizations/${selectedOrgId}/access`, {
        target: 'role',
        role: selectedRole,
        permissions: Array.from(draftRolePerms),
        resetCustomOverrides,
      });
      const preserved = res.preservedCustomOverrides ?? 0;
      toast(
        `Saved ${ROLE_LABELS[selectedRole]} permissions (${res.updatedMembers ?? 0} synced${
          preserved > 0 ? `, ${preserved} custom override${preserved === 1 ? '' : 's'} preserved` : ''
        })`,
        'success',
      );
      setResetCustomOverrides(false);
      await loadOrgAccess(selectedOrgId);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save role permissions', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function saveMemberPermissions() {
    if (!selectedOrgId || !selectedMember) return;
    setSaving(true);
    try {
      await apiPatch(`/superadmin/organizations/${selectedOrgId}/access`, {
        target: 'member',
        userUid: selectedMember.uid,
        permissions: Array.from(draftMemberPerms),
      });
      toast(`Updated custom permissions for ${selectedMember.name}`, 'success');
      await loadOrgAccess(selectedOrgId);
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not save member permissions', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmSuperadminToggle() {
    if (!confirmAdmin) return;
    setSaving(true);
    try {
      await apiPatch(`/superadmin/users/${confirmAdmin.uid}`, {
        action: confirmAdmin.grant ? 'grant_superadmin' : 'revoke_superadmin',
      });
      toast(
        confirmAdmin.grant
          ? `${confirmAdmin.name} promoted to Platform Superadmin`
          : `Revoked Superadmin from ${confirmAdmin.name}`,
        'success',
      );
      setConfirmAdmin(null);
      await loadBootstrap();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Action failed', 'error');
    } finally {
      setSaving(false);
    }
  }

  const filteredAdminsList = useMemo(() => {
    const q = adminSearch.trim().toLowerCase();
    return platformUsers
      .filter((u) => !q || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q))
      .sort((a, b) => Number(b.isSuperadmin) - Number(a.isSuperadmin));
  }, [platformUsers, adminSearch]);

  const superadminCount = useMemo(
    () => platformUsers.filter((u) => u.isSuperadmin).length,
    [platformUsers],
  );

  function toggleGroupPerms(
    items: (typeof PERMISSION_CATALOGUE)[number][],
    current: Set<AppPermission>,
    setter: (next: Set<AppPermission>) => void,
  ) {
    const allChecked = items.every((i) => current.has(i.key));
    const next = new Set(current);
    for (const i of items) {
      if (allChecked) next.delete(i.key);
      else next.add(i.key);
    }
    setter(next);
  }

  return (
    <div className="space-y-5">
      <PageHeading
        title="Access & Permissions"
        subtitle="Manage organization role templates, per-user permission overrides, and platform superadmin privileges."
        actions={
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void loadBootstrap();
              if (selectedOrgId) void loadOrgAccess(selectedOrgId);
            }}
            disabled={loadingBootstrap || loadingOrg}
          >
            <RefreshCw className={cn('h-3.5 w-3.5', (loadingBootstrap || loadingOrg) && 'animate-spin')} />
            Refresh
          </Button>
        }
      />

      {error ? (
        <ErrorBanner
          title="Could not load access configuration"
          message={error}
          onRetry={() => {
            void loadBootstrap();
            if (selectedOrgId) void loadOrgAccess(selectedOrgId);
          }}
        />
      ) : null}

      {invalidOrgParam ? (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-amber-300/60 bg-amber-50/80 px-4 py-2.5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-200"
        >
          <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          Organization ID <code className="font-mono">{invalidOrgParam}</code> was not found. Switched to the first available organization.
        </div>
      ) : null}

      <SlidingTabs
        ariaLabel="Access control sections"
        value={tab}
        onChange={(nextTab) => guardDirty(() => setTab(nextTab))}
        items={[
          { id: 'roles', label: 'Organization Role Matrix', icon: <Shield className="h-3.5 w-3.5" /> },
          { id: 'members', label: 'Per-User Overrides', icon: <Users className="h-3.5 w-3.5" /> },
          { id: 'admins', label: 'Platform Superadmins', icon: <Crown className="h-3.5 w-3.5" />, badge: superadminCount },
        ]}
      />

      {tab !== 'admins' ? (
        <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 px-3.5 py-2 text-xs text-[var(--text-muted)]">
          <Info className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
          <span>
            Precedence: <strong className="text-[var(--text-primary)]">Owner (all access)</strong> &gt;{' '}
            <strong className="text-[var(--text-primary)]">Per-user override</strong> &gt;{' '}
            <strong className="text-[var(--text-primary)]">Organization role template</strong>. Updating a role template preserves custom per-user overrides unless you opt in to reset them.
          </span>
        </div>
      ) : null}

      {loadingBootstrap && orgs.length === 0 ? (
        <TableSkeleton rows={6} cols={3} />
      ) : tab !== 'admins' && orgs.length === 0 && !error ? (
        <EmptyState
          title="No organizations available"
          body="Create a tenant organization first before configuring role templates or member overrides."
          action={
            <Link href="/admin/organizations" className={buttonVariants({ size: 'sm', variant: 'solid' })}>
              Go to Organizations
            </Link>
          }
        />
      ) : null}

      {/* Target organization bar */}
      {tab !== 'admins' && orgs.length > 0 && (
        <Panel className="p-4 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563eb]/10 text-[var(--accent)]">
                <Building2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <label
                  htmlFor="access-org-select"
                  className="block text-xs font-medium text-[var(--text-muted)]"
                >
                  Target Organization
                </label>
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  {access?.organization.name || 'Select an organization'}
                </div>
              </div>
            </div>
            <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
              <div className="w-full sm:w-80">
                <Select
                  id="access-org-select"
                  value={selectedOrgId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    guardDirty(() => setSelectedOrgId(nextId));
                  }}
                >
                  {orgs.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name} ({o.plan} · {o.memberCount} members)
                    </option>
                  ))}
                </Select>
              </div>
              <div className="w-full sm:w-56">
                <Input
                  aria-label="Filter permissions"
                  placeholder="Filter permissions…"
                  value={permQuery}
                  onChange={(e) => setPermQuery(e.target.value)}
                />
              </div>
            </div>
          </div>
        </Panel>
      )}

      {/* TAB 1: Role matrix */}
      {tab === 'roles' && orgs.length > 0 && (
        loadingOrg && !access ? (
          <TableSkeleton rows={6} cols={2} />
        ) : access ? (
          <div className={cn('grid gap-5 lg:grid-cols-[260px_1fr]', loadingOrg && 'pointer-events-none opacity-60')}>
            <Panel className="p-4 sm:p-5">
              <PanelTitle>Roles</PanelTitle>
              <p className="mb-3 text-xs text-[var(--text-muted)]">Owner always retains full access.</p>
              <div className="space-y-1.5">
                {EDITABLE_ROLES.map((role) => {
                  const active = selectedRole === role;
                  const count = access.rolePermissions[role]?.length ?? 0;
                  const roleMemberCount = access.members.filter(
                    (m) => m.role === role && m.status === 'active',
                  ).length;
                  return (
                    <button
                      key={role}
                      type="button"
                      aria-pressed={active}
                      onClick={() => guardDirty(() => setSelectedRole(role))}
                      className={cn(
                        'flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]/50',
                        active
                          ? 'bg-[#2563eb] font-semibold text-white'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]',
                      )}
                    >
                      <div className="min-w-0">
                        <div>{ROLE_LABELS[role]}</div>
                        <div className={cn('text-[11px]', active ? 'text-white/75' : 'text-[var(--text-muted)]')}>
                          {roleMemberCount} active
                        </div>
                      </div>
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-xs tabular-nums',
                          active ? 'bg-white/20 text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]',
                        )}
                      >
                        {count}/{ALL_PERMISSIONS.length}
                      </span>
                    </button>
                  );
                })}
              </div>
            </Panel>

            <Panel>
              <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">
                      {ROLE_LABELS[selectedRole]} Permissions
                    </h2>
                    {roleDirty && <Badge tone="warning">Unsaved changes</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)]">
                    Affects <strong className="text-[var(--text-primary)]">{roleImpact.activeCount}</strong> active{' '}
                    {ROLE_LABELS[selectedRole]} member{roleImpact.activeCount === 1 ? '' : 's'} in{' '}
                    {access.organization.name}
                    {roleImpact.customOverrideCount > 0
                      ? ` (${roleImpact.customOverrideCount} with custom overrides)`
                      : ''}
                    .
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDraftRolePerms(new Set(ALL_PERMISSIONS))}
                  >
                    Select all
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDraftRolePerms(new Set(DEFAULT_ROLE_PERMISSIONS[selectedRole]))}
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Defaults
                  </Button>
                  <Button
                    size="sm"
                    variant="solid"
                    onClick={() => void saveRolePermissions()}
                    disabled={saving || !roleDirty}
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? 'Saving…' : 'Save Role'}
                  </Button>
                </div>
              </div>

              {roleImpact.customOverrideCount > 0 && (
                <label className="mb-4 flex cursor-pointer items-center gap-2.5 rounded-xl border border-amber-300/60 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/35 dark:text-amber-200">
                  <input
                    type="checkbox"
                    checked={resetCustomOverrides}
                    onChange={(e) => setResetCustomOverrides(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#2563eb]"
                  />
                  <span>
                    Also reset custom per-user overrides for{' '}
                    <strong>{roleImpact.customOverrideCount}</strong> {ROLE_LABELS[selectedRole]} member
                    {roleImpact.customOverrideCount === 1 ? '' : 's'} (unchecked preserves their bespoke overrides)
                  </span>
                </label>
              )}

              <div className="space-y-5">
                {groupedCatalogue.map(([group, items]) => {
                  const enabledInGroup = items.filter((i) => draftRolePerms.has(i.key)).length;
                  const allInGroup = enabledInGroup === items.length;
                  return (
                    <div key={group} className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          {group}{' '}
                          <span className="font-mono text-[11px] tabular-nums">
                            ({enabledInGroup}/{items.length})
                          </span>
                        </h3>
                        <button
                          type="button"
                          onClick={() => toggleGroupPerms(items, draftRolePerms, setDraftRolePerms)}
                          className="cursor-pointer text-xs font-medium text-[var(--accent)] hover:underline"
                        >
                          {allInGroup ? 'Clear group' : 'Select group'}
                        </button>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-2">
                        {items.map((item) => {
                          const checked = draftRolePerms.has(item.key);
                          const isDestructive = DESTRUCTIVE_PERMISSIONS.has(item.key);
                          return (
                            <label
                              key={item.key}
                              className={cn(
                                'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
                                checked
                                  ? 'border-[#2563eb]/40 bg-[#2563eb]/5'
                                  : 'border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]/40',
                              )}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  setDraftRolePerms((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(item.key)) next.delete(item.key);
                                    else next.add(item.key);
                                    return next;
                                  });
                                }}
                                className="mt-0.5 h-4 w-4 rounded accent-[#2563eb]"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="text-sm font-medium text-[var(--text-primary)]">{item.label}</span>
                                  {isDestructive ? <Badge tone="danger">High impact</Badge> : null}
                                </div>
                                <div className="font-mono text-[11px] text-[var(--text-muted)]">{item.key}</div>
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                {groupedCatalogue.length === 0 && (
                  <p className="py-6 text-center text-sm text-[var(--text-muted)]">
                    No permissions match &ldquo;{permQuery}&rdquo;.
                  </p>
                )}
              </div>
            </Panel>
          </div>
        ) : null
      )}

      {/* TAB 2: Per-user overrides */}
      {tab === 'members' && orgs.length > 0 && (
        loadingOrg && !access ? (
          <TableSkeleton rows={6} cols={2} />
        ) : access ? (
          <div className={cn('grid gap-5 lg:grid-cols-[300px_1fr]', loadingOrg && 'pointer-events-none opacity-60')}>
            <Panel className="p-4 sm:p-5">
              <PanelTitle>Members ({access.members.length})</PanelTitle>
              <div className="space-y-1.5">
                {access.members.map((m) => {
                  const active = selectedMemberUid === m.uid;
                  return (
                    <button
                      key={m.uid}
                      type="button"
                      aria-pressed={active}
                      onClick={() => guardDirty(() => setSelectedMemberUid(m.uid))}
                      className={cn(
                        'flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563eb]/50',
                        active
                          ? 'bg-[#2563eb] text-white'
                          : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]',
                      )}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{m.name}</div>
                        <div className={cn('truncate text-xs', active ? 'text-white/80' : 'text-[var(--text-muted)]')}>
                          {ROLE_LABELS[m.role] ?? m.role} · {m.permissions.length} perms
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        {m.hasCustomOverride ? (
                          <Badge tone={active ? 'neutral' : 'warning'}>Override</Badge>
                        ) : null}
                        {m.role === 'owner' ? <Badge tone={active ? 'neutral' : 'brand'}>Owner</Badge> : null}
                      </div>
                    </button>
                  );
                })}
                {access.members.length === 0 && (
                  <p className="py-4 text-center text-sm text-[var(--text-muted)]">No members in this organization.</p>
                )}
              </div>
            </Panel>

            <Panel>
              {selectedMember ? (
                <>
                  <div className="mb-4 flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-subtle)] pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">{selectedMember.name}</h2>
                        <Badge tone="brand">{ROLE_LABELS[selectedMember.role] ?? selectedMember.role}</Badge>
                        {selectedMember.hasCustomOverride && <Badge tone="warning">Custom override</Badge>}
                        {memberDirty && <Badge tone="warning">Unsaved changes</Badge>}
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">
                        {selectedMember.email} · Diff badges compare against the{' '}
                        {ROLE_LABELS[selectedMember.role] ?? selectedMember.role} role template.
                      </p>
                    </div>
                    {selectedMember.role !== 'owner' && (
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setDraftMemberPerms(new Set(memberBaseRolePerms))}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Reset to role
                        </Button>
                        <Button
                          size="sm"
                          variant="solid"
                          onClick={() => void saveMemberPermissions()}
                          disabled={saving || !memberDirty}
                        >
                          <Save className="h-3.5 w-3.5" />
                          {saving ? 'Saving…' : 'Save User Access'}
                        </Button>
                      </div>
                    )}
                  </div>

                  {selectedMember.role === 'owner' ? (
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-4 text-sm text-[var(--text-secondary)]">
                      Organization owners automatically retain all {ALL_PERMISSIONS.length} permissions and cannot be restricted.
                    </div>
                  ) : (
                    <div className="space-y-5">
                      {groupedCatalogue.map(([group, items]) => {
                        const enabledInGroup = items.filter((i) => draftMemberPerms.has(i.key)).length;
                        const allInGroup = enabledInGroup === items.length;
                        return (
                          <div key={group} className="space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                {group}{' '}
                                <span className="font-mono text-[11px] tabular-nums">
                                  ({enabledInGroup}/{items.length})
                                </span>
                              </h3>
                              <button
                                type="button"
                                onClick={() => toggleGroupPerms(items, draftMemberPerms, setDraftMemberPerms)}
                                className="cursor-pointer text-xs font-medium text-[var(--accent)] hover:underline"
                              >
                                {allInGroup ? 'Clear group' : 'Select group'}
                              </button>
                            </div>
                            <div className="grid gap-2 sm:grid-cols-2">
                              {items.map((item) => {
                                const checked = draftMemberPerms.has(item.key);
                                const inRole = memberBaseRolePerms.has(item.key);
                                const addedDiff = checked && !inRole;
                                const removedDiff = !checked && inRole;
                                const isDestructive = DESTRUCTIVE_PERMISSIONS.has(item.key);
                                return (
                                  <label
                                    key={item.key}
                                    className={cn(
                                      'flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors',
                                      addedDiff
                                        ? 'border-emerald-500/40 bg-emerald-500/5'
                                        : removedDiff
                                          ? 'border-amber-500/40 bg-amber-500/5'
                                          : checked
                                            ? 'border-[#2563eb]/40 bg-[#2563eb]/5'
                                            : 'border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]/40',
                                    )}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => {
                                        setDraftMemberPerms((prev) => {
                                          const next = new Set(prev);
                                          if (next.has(item.key)) next.delete(item.key);
                                          else next.add(item.key);
                                          return next;
                                        });
                                      }}
                                      className="mt-0.5 h-4 w-4 rounded accent-[#2563eb]"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex flex-wrap items-center gap-1.5">
                                        <span className="text-sm font-medium text-[var(--text-primary)]">{item.label}</span>
                                        {addedDiff ? <Badge tone="success">+Added</Badge> : null}
                                        {removedDiff ? <Badge tone="warning">−Removed</Badge> : null}
                                        {isDestructive ? <Badge tone="danger">High impact</Badge> : null}
                                      </div>
                                      <div className="font-mono text-[11px] text-[var(--text-muted)]">{item.key}</div>
                                    </div>
                                  </label>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </>
              ) : (
                <div className="py-12 text-center text-sm text-[var(--text-muted)]">
                  Select a member on the left to inspect or customize their access.
                </div>
              )}
            </Panel>
          </div>
        ) : null
      )}

      {/* TAB 3: Platform Superadmins */}
      {tab === 'admins' && (
        <Panel>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[15px] font-semibold text-[var(--text-primary)]">Platform Superadmins</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Superadmins have unrestricted access to the Superadmin Console and every organization on the platform.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="w-full sm:w-64">
                <Input
                  placeholder="Search users by name or email…"
                  aria-label="Search platform superadmins"
                  value={adminSearch}
                  onChange={(e) => setAdminSearch(e.target.value)}
                />
              </div>
              <Link href="/admin/users" className={buttonVariants({ size: 'sm', variant: 'outline' })}>
                Open People Directory
              </Link>
            </div>
          </div>

          <div className="divide-y divide-[var(--border-subtle)]">
            {filteredAdminsList.map((u) => {
              const isSelf = u.uid === currentUser?.uid;
              return (
                <div key={u.uid} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-semibold text-[var(--text-primary)]">
                      <span>{u.name}</span>
                      {isSelf && <Badge tone="neutral">You</Badge>}
                      {u.isSuperadmin && (
                        <Badge tone="brand">
                          <Crown className="h-3 w-3" /> Superadmin
                        </Badge>
                      )}
                      {u.disabled && <Badge tone="danger">Disabled</Badge>}
                    </div>
                    <div className="text-xs text-[var(--text-muted)]">{u.email}</div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Button
                      size="sm"
                      variant={u.isSuperadmin ? 'outline' : 'solid'}
                      disabled={saving || (isSelf && u.isSuperadmin)}
                      onClick={() =>
                        setConfirmAdmin({
                          uid: u.uid,
                          name: u.name,
                          grant: !u.isSuperadmin,
                        })
                      }
                    >
                      {u.isSuperadmin ? (
                        'Revoke Superadmin'
                      ) : (
                        <>
                          <Check className="h-3.5 w-3.5" /> Grant Superadmin
                        </>
                      )}
                    </Button>
                    {isSelf && u.isSuperadmin ? (
                      <span className="text-[11px] text-[var(--text-muted)]">
                        You cannot revoke your own Superadmin access.
                      </span>
                    ) : null}
                  </div>
                </div>
              );
            })}
            {!loadingBootstrap && filteredAdminsList.length === 0 && (
              <p className="py-8 text-center text-sm text-[var(--text-muted)]">No matching users found.</p>
            )}
          </div>
        </Panel>
      )}

      <ConfirmDialog
        open={Boolean(confirmAdmin)}
        onClose={() => setConfirmAdmin(null)}
        onConfirm={() => void handleConfirmSuperadminToggle()}
        title={confirmAdmin?.grant ? 'Grant Platform Superadmin?' : 'Revoke Platform Superadmin?'}
        description={
          confirmAdmin?.grant
            ? `${confirmAdmin.name} will gain full access to the Superadmin Console, all organizations, all users, and every permission setting.`
            : `${confirmAdmin?.name} will immediately lose access to the Superadmin Console and cross-organization controls.`
        }
        confirmLabel={confirmAdmin?.grant ? 'Grant Superadmin' : 'Revoke Superadmin'}
        tone={confirmAdmin?.grant ? 'default' : 'destructive'}
        busy={saving}
      />

      <ConfirmDialog
        open={Boolean(pendingAction)}
        onClose={() => setPendingAction(null)}
        onConfirm={() => {
          const fn = pendingAction;
          setPendingAction(null);
          fn?.();
        }}
        title="Discard unsaved permission changes?"
        description="You have unsaved edits in the permission matrix. Switching now will discard them."
        confirmLabel="Discard changes"
        tone="destructive"
      />
    </div>
  );
}
