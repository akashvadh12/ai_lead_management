import { httpsCallable } from 'firebase/functions';
import { Crown, Plus, RefreshCw, Shield, Trash2, UserCheck, UserMinus, Users } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';

import { functions } from '@/app/firebase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input, Select } from '@/components/ui/input';
import { Drawer, Modal } from '@/components/ui/modal';
import { useToast } from '@/components/ui/toast';
import { useAuth } from '@/features/auth/useAuth';
import { ROLE_LABELS, type OrgRoleKey } from '@/lib/permissions';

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

const ASSIGNABLE_ROLES = (Object.keys(ROLE_LABELS) as OrgRoleKey[]).filter((r) => r !== 'owner');

export function PlatformUsersPage() {
  const { user: currentUser } = useAuth();
  const { toast } = useToast();

  const [users, setUsers] = useState<PlatformUser[]>([]);
  const [orgs, setOrgs] = useState<OrgChoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<PlatformUser | null>(null);

  const [assignOrgId, setAssignOrgId] = useState('');
  const [assignRole, setAssignRole] = useState<OrgRoleKey>('admin');
  const [busy, setBusy] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newOrgId, setNewOrgId] = useState('');
  const [newRole, setNewRole] = useState<OrgRoleKey>('admin');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, orgsRes] = await Promise.all([
        httpsCallable<Record<string, never>, { users: PlatformUser[] }>(functions, 'superadminListUsers')({}),
        httpsCallable<Record<string, never>, { organizations: OrgChoice[] }>(
          functions,
          'superadminListOrganizations',
        )({}),
      ]);
      setUsers(usersRes.data.users);
      setOrgs(orgsRes.data.organizations);
      if (orgsRes.data.organizations[0]) {
        setAssignOrgId((prev) => prev || orgsRes.data.organizations[0].id);
      }
      setSelected((prev) =>
        prev ? (usersRes.data.users.find((u) => u.uid === prev.uid) ?? null) : null,
      );
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Failed to load platform users', 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.memberships.some((m) => m.organizationName.toLowerCase().includes(q)),
    );
  }, [users, search]);

  async function invokeManage(payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    try {
      await httpsCallable(functions, 'superadminManageUser')(payload);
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
      await httpsCallable(functions, 'superadminManageUser')({
        action: 'createUser',
        name: newName.trim(),
        email: newEmail.trim(),
        password: newPassword,
        organizationId: newOrgId || undefined,
        role: newRole,
      });
      toast('User account created', 'success');
      setCreateOpen(false);
      setNewName('');
      setNewEmail('');
      setNewPassword('');
      await load();
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not create user', 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">People &amp; Global Access</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Manage all SaaS users, assign them to organizations with custom roles, or grant Superadmin rights.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Create User
          </Button>
        </div>
      </div>

      <div className="w-full sm:w-80">
        <Input
          placeholder="Search name, email, or organization…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-4 w-4 text-brand" />
            All Users ({filtered.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-muted)]">
              <tr>
                <th className="py-2 pr-4">Person</th>
                <th className="py-2 pr-4">Platform Role</th>
                <th className="py-2 pr-4">Organizations &amp; Roles</th>
                <th className="py-2 pr-4">Account</th>
                <th className="py-2 text-right">Manage</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filtered.map((u) => (
                <tr
                  key={u.uid}
                  onClick={() => setSelected(u)}
                  className="cursor-pointer hover:bg-[var(--bg-elevated)]/40"
                >
                  <td className="py-3 pr-4">
                    <div className="font-semibold text-[var(--text-primary)]">{u.name || '—'}</div>
                    <div className="text-xs text-[var(--text-muted)]">{u.email}</div>
                  </td>
                  <td className="py-3 pr-4">
                    {u.isSuperadmin ? (
                      <Badge tone="magenta">
                        <Crown className="h-3 w-3" /> Superadmin
                      </Badge>
                    ) : (
                      <Badge tone="neutral">Standard User</Badge>
                    )}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="flex flex-wrap gap-1">
                      {u.memberships.map((m) => (
                        <Badge key={m.orgId} tone={m.status === 'active' ? 'brand' : 'neutral'}>
                          {m.organizationName}: {ROLE_LABELS[m.role] ?? m.role}
                        </Badge>
                      ))}
                      {u.memberships.length === 0 && (
                        <span className="text-xs text-[var(--text-muted)]">No orgs</span>
                      )}
                    </div>
                  </td>
                  <td className="py-3 pr-4">
                    <Badge tone={u.disabled ? 'danger' : 'success'}>
                      {u.disabled ? 'Disabled' : 'Active'}
                    </Badge>
                  </td>
                  <td className="py-3 text-right">
                    <Button size="sm" variant="outline" onClick={() => setSelected(u)}>
                      <Shield className="h-3.5 w-3.5" /> Access
                    </Button>
                  </td>
                </tr>
              ))}
              {!loading && filtered.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[var(--text-muted)]">
                    No users found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || selected?.email || ''}
        subtitle={selected ? `${selected.email} · UID: ${selected.uid}` : ''}
      >
        {selected && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/40 p-4">
              <Button
                size="sm"
                variant={selected.isSuperadmin ? 'outline' : 'default'}
                disabled={busy || selected.uid === currentUser?.uid}
                onClick={() =>
                  void invokeManage(
                    { action: 'setSuperadmin', uid: selected.uid, enabled: !selected.isSuperadmin },
                    selected.isSuperadmin ? 'Superadmin revoked' : 'Promoted to Superadmin',
                  )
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
                  void invokeManage(
                    { action: 'setDisabled', uid: selected.uid, disabled: !selected.disabled },
                    selected.disabled ? 'Account enabled' : 'Account disabled',
                  )
                }
              >
                {selected.disabled ? <UserCheck className="h-3.5 w-3.5" /> : <UserMinus className="h-3.5 w-3.5" />}
                {selected.disabled ? 'Enable Account' : 'Disable Account'}
              </Button>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-[var(--text-primary)]">Assign to Organization</h3>
              <div className="flex flex-wrap gap-2">
                <Select
                  className="flex-1 min-w-[180px]"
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
                  className="w-44"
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
                  disabled={busy || !assignOrgId}
                  onClick={() =>
                    void invokeManage(
                      {
                        action: 'assignToOrg',
                        uid: selected.uid,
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
                      <div className="text-xs text-[var(--text-muted)]">Status: {m.status}</div>
                    </div>
                    {m.role === 'owner' ? (
                      <Badge tone="magenta">Organization Owner</Badge>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <Select
                          className="h-8 w-36 text-xs"
                          disabled={busy}
                          value={m.role}
                          onChange={(e) =>
                            void invokeManage(
                              {
                                action: 'updateOrgRole',
                                uid: selected.uid,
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
                            void invokeManage(
                              {
                                action: 'setOrgMemberStatus',
                                uid: selected.uid,
                                organizationId: m.orgId,
                                status: m.status === 'active' ? 'inactive' : 'active',
                              },
                              'Member status updated',
                            )
                          }
                        >
                          {m.status === 'active' ? 'Pause' : 'Activate'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          onClick={() =>
                            void invokeManage(
                              { action: 'removeFromOrg', uid: selected.uid, organizationId: m.orgId },
                              'Removed from organization',
                            )
                          }
                          className="text-[#d42a4f]"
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

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Platform User"
        subtitle="Provision a new Firebase Auth user and optionally place them directly into an organization."
      >
        <form onSubmit={handleCreateUser} className="space-y-4">
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">Full Name *</label>
            <Input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Priya Nair" />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">Email *</label>
            <Input
              type="email"
              required
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="priya@client.com"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs font-medium text-[var(--text-muted)]">Initial Password *</label>
            <Input
              type="password"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="At least 6 characters"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Assign Org (optional)</label>
              <Select value={newOrgId} onChange={(e) => setNewOrgId(e.target.value)}>
                <option value="">None</option>
                {orgs.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-[var(--text-muted)]">Role</label>
              <Select value={newRole} onChange={(e) => setNewRole(e.target.value as OrgRoleKey)}>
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
            <Button type="submit" disabled={busy}>
              {busy ? 'Creating…' : 'Create User'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
