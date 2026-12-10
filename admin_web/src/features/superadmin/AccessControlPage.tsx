'use client';

import {
  Building2,
  Check,
  Crown,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Save,
  Shield,
  Users,
} from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Input, Select } from '@/components/ui/input';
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
  const searchParams = useSearchParams();
  const initialOrgParam = searchParams.get('org') ?? '';

  const [tab, setTab] = useState<TabKey>('roles');
  const [orgs, setOrgs] = useState<OrgOption[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState(initialOrgParam);
  const [access, setAccess] = useState<OrgAccessPayload | null>(null);
  const [platformUsers, setPlatformUsers] = useState<PlatformUserSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Role matrix state
  const [selectedRole, setSelectedRole] = useState<EditableRole>('admin');
  const [draftRolePerms, setDraftRolePerms] = useState<Set<AppPermission>>(new Set());

  // Member override state
  const [selectedMemberUid, setSelectedMemberUid] = useState('');
  const [draftMemberPerms, setDraftMemberPerms] = useState<Set<AppPermission>>(new Set());

  // Platform admins tab search + confirm
  const [adminSearch, setAdminSearch] = useState('');
  const [confirmAdmin, setConfirmAdmin] = useState<{
    uid: string;
    name: string;
    grant: boolean;
  } | null>(null);

  const groupedCatalogue = useMemo(() => {
    const groups = new Map<string, typeof PERMISSION_CATALOGUE[number][]>();
    for (const item of PERMISSION_CATALOGUE) {
      const list = groups.get(item.group) ?? [];
      list.push(item);
      groups.set(item.group, list);
    }
    return Array.from(groups.entries());
  }, []);

  const loadBootstrap = useCallback(async () => {
    setLoading(true);
    try {
      const [orgsRes, usersRes] = await Promise.all([
        apiGet<{ items: OrgOption[] }>('/superadmin/organizations?limit=200'),
        apiGet<{ items: PlatformUserSummary[] }>('/superadmin/users?limit=200'),
      ]);
      const orgItems = orgsRes.items ?? [];
      setOrgs(orgItems);
      setPlatformUsers(usersRes.items ?? []);
      if (orgItems[0]) {
        setSelectedOrgId((prev) => prev || orgItems[0]!.id);
      }
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load access data', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadOrgAccess = useCallback(
    async (orgId: string) => {
      if (!orgId) {
        setAccess(null);
        return;
      }
      setLoading(true);
      try {
        const res = await apiGet<OrgAccessPayload>(`/superadmin/organizations/${orgId}/access`);
        setAccess(res);
        setDraftRolePerms(new Set(res.rolePermissions[selectedRole] ?? []));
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
        toast(err instanceof Error ? err.message : 'Failed to load organization access', 'error');
      } finally {
        setLoading(false);
      }
    },
    [selectedRole, toast],
  );

  useEffect(() => {
    void loadBootstrap();
  }, [loadBootstrap]);

  useEffect(() => {
    if (selectedOrgId) {
      void loadOrgAccess(selectedOrgId);
    }
  }, [selectedOrgId, loadOrgAccess]);

  useEffect(() => {
    if (access) {
      setDraftRolePerms(new Set(access.rolePermissions[selectedRole] ?? []));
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

  async function saveRolePermissions() {
    if (!selectedOrgId) return;
    setSaving(true);
    try {
      await apiPatch(`/superadmin/organizations/${selectedOrgId}/access`, {
        target: 'role',
        role: selectedRole,
        permissions: Array.from(draftRolePerms),
      });
      toast(`Saved ${ROLE_LABELS[selectedRole]} permissions for ${access?.organization.name}`, 'success');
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <KeyRound className="h-5 w-5 text-[#2563eb]" />
            <h1 className="text-2xl font-bold text-[var(--text-primary)]">
              Access Control &amp; Permissions
            </h1>
          </div>
          <p className="mt-0.5 text-sm text-[var(--text-muted)]">
            Control which organizations, roles, admins, and individual users can access every capability across the platform.
          </p>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            void loadBootstrap();
            if (selectedOrgId) void loadOrgAccess(selectedOrgId);
          }}
          disabled={loading}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {/* Mode tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
        <button
          type="button"
          onClick={() => setTab('roles')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
            tab === 'roles'
              ? 'bg-[#2563eb] text-white'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Shield className="h-4 w-4" />
          Organization Role Matrix
        </button>
        <button
          type="button"
          onClick={() => setTab('members')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
            tab === 'members'
              ? 'bg-[#2563eb] text-white'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Users className="h-4 w-4" />
          Per-User Overrides
        </button>
        <button
          type="button"
          onClick={() => setTab('admins')}
          className={`inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
            tab === 'admins'
              ? 'bg-[#2563eb] text-white'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Crown className="h-4 w-4" />
          Platform Superadmins ({superadminCount})
        </button>
      </div>

      {/* Organization selector for role / member tabs */}
      {tab !== 'admins' && (
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#2563eb]/10 text-[#2563eb]">
                <Building2 className="h-5 w-5" />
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
            <div className="w-full sm:w-80">
              <Select
                id="access-org-select"
                value={selectedOrgId}
                onChange={(e) => setSelectedOrgId(e.target.value)}
              >
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name} ({o.plan} · {o.memberCount} members)
                  </option>
                ))}
              </Select>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 1: Role matrix */}
      {tab === 'roles' && access && (
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <Card>
            <CardHeader>
              <CardTitle>Roles</CardTitle>
              <CardDescription>Owner always retains full access</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {EDITABLE_ROLES.map((role) => {
                const active = selectedRole === role;
                const count = access.rolePermissions[role]?.length ?? 0;
                return (
                  <button
                    key={role}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedRole(role)}
                    className={`flex w-full cursor-pointer items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition-colors ${
                      active
                        ? 'bg-[#2563eb] font-semibold text-white'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <span>{ROLE_LABELS[role]}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs ${
                        active ? 'bg-white/20 text-white' : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'
                      }`}
                    >
                      {count}/{ALL_PERMISSIONS.length}
                    </span>
                  </button>
                );
              })}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>{ROLE_LABELS[selectedRole]} Permissions</CardTitle>
                  {roleDirty && <Badge tone="warning">Unsaved changes</Badge>}
                </div>
                <CardDescription>
                  Changes immediately apply to all active {ROLE_LABELS[selectedRole]} members in{' '}
                  {access.organization.name}.
                </CardDescription>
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
                <Button size="sm" onClick={() => void saveRolePermissions()} disabled={saving || !roleDirty}>
                  <Save className="h-3.5 w-3.5" />
                  {saving ? 'Saving…' : 'Save Role'}
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {groupedCatalogue.map(([group, items]) => (
                <div key={group} className="space-y-2">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    {group}
                  </h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {items.map((item) => {
                      const checked = draftRolePerms.has(item.key);
                      return (
                        <label
                          key={item.key}
                          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                            checked
                              ? 'border-[#2563eb]/40 bg-[#2563eb]/5'
                              : 'border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]/40'
                          }`}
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
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-[var(--text-primary)]">{item.label}</div>
                            <div className="font-mono text-[11px] text-[var(--text-muted)]">{item.key}</div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}

      {/* TAB 2: Per-user overrides */}
      {tab === 'members' && access && (
        <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
          <Card>
            <CardHeader>
              <CardTitle>Members ({access.members.length})</CardTitle>
              <CardDescription>Select a user to customize exact access</CardDescription>
            </CardHeader>
            <CardContent className="space-y-1.5">
              {access.members.map((m) => {
                const active = selectedMemberUid === m.uid;
                return (
                  <button
                    key={m.uid}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedMemberUid(m.uid)}
                    className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left transition-colors ${
                      active
                        ? 'bg-[#2563eb] text-white'
                        : 'text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold">{m.name}</div>
                      <div
                        className={`truncate text-xs ${
                          active ? 'text-white/80' : 'text-[var(--text-muted)]'
                        }`}
                      >
                        {ROLE_LABELS[m.role] ?? m.role} · {m.permissions.length} perms
                      </div>
                    </div>
                    {m.role === 'owner' && (
                      <Badge tone={active ? 'neutral' : 'brand'}>Owner</Badge>
                    )}
                  </button>
                );
              })}
              {access.members.length === 0 && (
                <p className="py-4 text-center text-sm text-[var(--text-muted)]">No members in this organization.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            {selectedMember ? (
              <>
                <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle>{selectedMember.name}</CardTitle>
                      <Badge tone="brand">{ROLE_LABELS[selectedMember.role] ?? selectedMember.role}</Badge>
                      {memberDirty && <Badge tone="warning">Unsaved changes</Badge>}
                    </div>
                    <CardDescription>
                      {selectedMember.email} · Custom permission overrides for {access.organization.name}
                    </CardDescription>
                  </div>
                  {selectedMember.role !== 'owner' && (
                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          setDraftMemberPerms(
                            new Set(
                              access.rolePermissions[selectedMember.role as EditableRole] ??
                                DEFAULT_ROLE_PERMISSIONS[selectedMember.role],
                            ),
                          )
                        }
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset to role
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => void saveMemberPermissions()}
                        disabled={saving || !memberDirty}
                      >
                        <Save className="h-3.5 w-3.5" />
                        {saving ? 'Saving…' : 'Save User Access'}
                      </Button>
                    </div>
                  )}
                </CardHeader>
                <CardContent className="space-y-6">
                  {selectedMember.role === 'owner' ? (
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-4 text-sm text-[var(--text-secondary)]">
                      Organization owners automatically retain all {ALL_PERMISSIONS.length} permissions and cannot be restricted.
                    </div>
                  ) : (
                    groupedCatalogue.map(([group, items]) => (
                      <div key={group} className="space-y-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                          {group}
                        </h3>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {items.map((item) => {
                            const checked = draftMemberPerms.has(item.key);
                            return (
                              <label
                                key={item.key}
                                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                                  checked
                                    ? 'border-[#2563eb]/40 bg-[#2563eb]/5'
                                    : 'border-[var(--border-subtle)] hover:bg-[var(--bg-elevated)]/40'
                                }`}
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
                                <div className="min-w-0">
                                  <div className="text-sm font-medium text-[var(--text-primary)]">{item.label}</div>
                                  <div className="font-mono text-[11px] text-[var(--text-muted)]">{item.key}</div>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </>
            ) : (
              <CardContent className="py-12 text-center text-sm text-[var(--text-muted)]">
                Select a member on the left to inspect or customize their access.
              </CardContent>
            )}
          </Card>
        </div>
      )}

      {/* TAB 3: Platform Superadmins */}
      {tab === 'admins' && (
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Platform Superadmins</CardTitle>
              <CardDescription>
                Superadmins have unrestricted access to /admin and every organization on the platform.
              </CardDescription>
            </div>
            <div className="w-full sm:w-72">
              <Input
                placeholder="Search users by name or email…"
                aria-label="Search platform admins"
                value={adminSearch}
                onChange={(e) => setAdminSearch(e.target.value)}
              />
            </div>
          </CardHeader>
          <CardContent className="divide-y divide-[var(--border-subtle)]">
            {filteredAdminsList.map((u) => {
              const isSelf = u.uid === currentUser?.uid;
              return (
                <div key={u.uid} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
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
                  <Button
                    size="sm"
                    variant={u.isSuperadmin ? 'outline' : 'default'}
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
                </div>
              );
            })}
            {!loading && filteredAdminsList.length === 0 && (
              <p className="py-8 text-center text-sm text-[var(--text-muted)]">No matching users found.</p>
            )}
          </CardContent>
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(confirmAdmin)}
        onClose={() => setConfirmAdmin(null)}
        onConfirm={() => void handleConfirmSuperadminToggle()}
        title={confirmAdmin?.grant ? 'Grant Platform Superadmin?' : 'Revoke Platform Superadmin?'}
        description={
          confirmAdmin?.grant
            ? `${confirmAdmin.name} will gain full access to /admin, all organizations, all users, and every permission setting.`
            : `${confirmAdmin?.name} will immediately lose access to /admin and cross-organization controls.`
        }
        confirmLabel={confirmAdmin?.grant ? 'Grant Superadmin' : 'Revoke Superadmin'}
        tone={confirmAdmin?.grant ? 'default' : 'destructive'}
        busy={saving}
      />
    </div>
  );
}
