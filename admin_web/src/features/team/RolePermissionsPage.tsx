'use client';

import {
  Activity, Building2, Copy, Eye, FileText, FolderKanban, Handshake, LockKeyhole, RotateCcw,
  Save, Search, ShieldCheck, Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Select } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { useOrg } from '@/features/organizations/useOrg';
import { apiGet, apiPatch } from '@/lib/api/client';
import { formatDate } from '@/lib/formatters';
import { notifySql } from '@/lib/sqlSync';
import {
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  PERMISSION_CATALOGUE,
  ROLE_LABELS,
  ROLE_RANKS,
  type AppPermission,
  type OrgRoleKey,
} from '@/lib/permissions';

const ROLE_KEYS = Object.keys(ROLE_LABELS) as OrgRoleKey[];

export function RolePermissionsPage() {
  const { activeOrgId, organization, member, isInspectingAsSuperadmin, can } = useOrg();
  const { toast } = useToast();

  const [selectedRole, setSelectedRole] = useState<OrgRoleKey>('manager');
  const [draftOverride, setDraftOverride] = useState<{ orgId: string; role: OrgRoleKey; permissions: Set<AppPermission> } | null>(null);
  const [savedBaseline, setSavedBaseline] = useState<{ orgId: string; role: OrgRoleKey; permissions: Set<AppPermission> } | null>(null);
  const [pendingRole, setPendingRole] = useState<OrgRoleKey | null>(null);
  const [saving, setSaving] = useState(false);
  const [permissionQuery, setPermissionQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('All');
  const [roleTemplate, setRoleTemplate] = useState<OrgRoleKey>('sales');
  const [confirmUseTemplate, setConfirmUseTemplate] = useState(false);
  const [roleMemberCountsResult, setRoleMemberCountsResult] = useState<{ orgId: string; counts: Partial<Record<OrgRoleKey, number>> } | null>(null);
  const [roleChangeResult, setRoleChangeResult] = useState<{ orgId: string; role: OrgRoleKey; change: { actorName: string; summary: string; createdAt?: string | null } | null } | null>(null);

  const actorRank = isInspectingAsSuperadmin ? -1 : member ? ROLE_RANKS[member.role] : 99;
  const canEditRole =
    can('roles.manage') && selectedRole !== 'owner' && ROLE_RANKS[selectedRole] > actorRank;
  const roleMemberCounts = can('members.view') && roleMemberCountsResult?.orgId === activeOrgId ? roleMemberCountsResult.counts : null;
  const lastRoleChange = can('activity.view') && roleChangeResult?.orgId === activeOrgId && roleChangeResult.role === selectedRole ? roleChangeResult.change : null;
  const activeRoleTemplate = roleTemplate === selectedRole ? ROLE_KEYS.find((role) => role !== selectedRole) ?? 'sales' : roleTemplate;
  const roleDefaultPermissions = useMemo(() => {
    if (selectedRole === 'owner') return new Set<AppPermission>(ALL_PERMISSIONS);
    const custom = organization?.rolePermissions?.[selectedRole];
    const source = Array.isArray(custom)
      ? custom.filter((permission): permission is AppPermission => (ALL_PERMISSIONS as readonly string[]).includes(permission))
      : [...DEFAULT_ROLE_PERMISSIONS[selectedRole]];
    return new Set(source);
  }, [organization, selectedRole]);
  const roleKey = activeOrgId ?? '';
  const baseline = savedBaseline?.orgId === roleKey && savedBaseline.role === selectedRole ? savedBaseline.permissions : roleDefaultPermissions;
  const draftPerms = draftOverride?.orgId === roleKey && draftOverride.role === selectedRole ? draftOverride.permissions : baseline;

  function updateDraftPermissions(update: Set<AppPermission> | ((current: Set<AppPermission>) => Set<AppPermission>)) {
    const permissions = typeof update === 'function' ? update(draftPerms) : update;
    setDraftOverride({ orgId: roleKey, role: selectedRole, permissions });
  }

  useEffect(() => {
    let current = true;
    if (!activeOrgId || !can('members.view')) return () => { current = false; };
    void apiGet<{ members: Array<{ role: OrgRoleKey }> }>(`/organizations/${activeOrgId}/members`)
      .then(({ members }) => {
        if (!current) return;
        const counts: Partial<Record<OrgRoleKey, number>> = {};
        for (const item of members ?? []) counts[item.role] = (counts[item.role] ?? 0) + 1;
        setRoleMemberCountsResult({ orgId: activeOrgId, counts });
      })
      .catch(() => { if (current) setRoleMemberCountsResult(null); });
    return () => { current = false; };
  }, [activeOrgId, can]);

  useEffect(() => {
    let current = true;
    if (!activeOrgId || !can('activity.view')) return () => { current = false; };
    void apiGet<{ items: Array<{ action: string; entityType: string; entityId?: string | null; actorName: string; summary: string; createdAt?: string | null }> }>(
      `/organizations/${activeOrgId}/activity?limit=100`,
    ).then(({ items }) => {
      if (!current) return;
      const event = (items ?? []).find((item) => item.action === 'role.permissions_updated' && item.entityType === 'role' && item.entityId === selectedRole);
      setRoleChangeResult({ orgId: activeOrgId, role: selectedRole, change: event ? { actorName: event.actorName || 'Workspace member', summary: event.summary, createdAt: event.createdAt } : null });
    }).catch(() => { if (current) setRoleChangeResult({ orgId: activeOrgId, role: selectedRole, change: null }); });
    return () => { current = false; };
  }, [activeOrgId, can, selectedRole]);

  const isDirty = useMemo(() => {
    if (draftPerms.size !== baseline.size) return true;
    for (const p of draftPerms) {
      if (!baseline.has(p)) return true;
    }
    return false;
  }, [draftPerms, baseline]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof PERMISSION_CATALOGUE[number][]>();
    for (const item of PERMISSION_CATALOGUE) {
      const list = map.get(item.group) ?? [];
      list.push(item);
      map.set(item.group, list);
    }
    return Array.from(map.entries());
  }, []);
  const visibleGroups = useMemo(() => {
    const query = permissionQuery.trim().toLowerCase();
    return groups
      .filter(([name]) => selectedGroup === 'All' || name === selectedGroup)
      .map(([name, items]) => [name, items.filter((item) => !query || `${item.label} ${item.key} ${name}`.toLowerCase().includes(query))] as const)
      .filter(([, items]) => items.length > 0);
  }, [groups, permissionQuery, selectedGroup]);

  const groupIcons: Record<string, typeof Building2> = {
    Organization: Building2,
    Team: Users,
    Leads: Handshake,
    Projects: FolderKanban,
    Meetings: Activity,
    Requirements: LockKeyhole,
    Documents: FileText,
  };

  function requestRole(role: OrgRoleKey) {
    if (role === selectedRole) return;
    if (isDirty) setPendingRole(role);
    else { setDraftOverride(null); setSelectedRole(role); }
  }

  function togglePerm(key: AppPermission) {
    if (!canEditRole) return;
    updateDraftPermissions((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  function applyPermissionGroup(keys: readonly AppPermission[], enabled: boolean) {
    if (!canEditRole) return;
    updateDraftPermissions((current) => {
      const next = new Set(current);
      for (const key of keys) {
        if (enabled) next.add(key);
        else next.delete(key);
      }
      return next;
    });
  }

  function useRoleTemplate() {
    const source = activeRoleTemplate === 'owner'
      ? ALL_PERMISSIONS
      : organization?.rolePermissions?.[activeRoleTemplate] ?? DEFAULT_ROLE_PERMISSIONS[activeRoleTemplate];
    updateDraftPermissions(new Set(source.filter((permission): permission is AppPermission => (ALL_PERMISSIONS as readonly string[]).includes(permission))));
    setConfirmUseTemplate(false);
    toast(`${ROLE_LABELS[activeRoleTemplate]} permissions copied into this draft`, 'info');
  }

  async function handleSave() {
    if (!activeOrgId || !canEditRole || !isDirty) return;
    setSaving(true);
    try {
      const ordered = ALL_PERMISSIONS.filter((p) => draftPerms.has(p));
      await apiPatch(`/organizations/${activeOrgId}/roles/${selectedRole}`, {
        permissions: ordered,
      });
      setSavedBaseline({ orgId: roleKey, role: selectedRole, permissions: new Set(draftPerms) });
      notifySql('organizations', 'team');
      toast(`Saved ${ROLE_LABELS[selectedRole]} permissions`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update role permissions', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-5 pb-24">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="mb-1.5 flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">Roles &amp; Permissions</h1>
            <Badge tone="neutral">{ROLE_KEYS.length} roles · {ALL_PERMISSIONS.length} capabilities</Badge>
          </div>
          <p className="max-w-2xl text-sm text-[var(--text-muted)]">Choose what each role can do across this organization. Saved changes update access for that role.</p>
        </div>
        <div className="flex items-center gap-2">
          {isDirty && <Badge tone="warning">Unsaved changes</Badge>}
          {canEditRole && <>
            <Button size="sm" variant="outline" onClick={() => updateDraftPermissions(new Set(DEFAULT_ROLE_PERMISSIONS[selectedRole]))} disabled={!isDirty}>
              <RotateCcw className="h-3.5 w-3.5" />Reset role
            </Button>
            <Button size="sm" onClick={() => void handleSave()} disabled={saving || !isDirty}>
              <Save className="h-3.5 w-3.5" />{saving ? 'Saving…' : 'Save changes'}
            </Button>
          </>}
        </div>
      </header>

      <section aria-label="Organization roles" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {ROLE_KEYS.map((role) => {
          const active = role === selectedRole;
          const count = role === 'owner' ? ALL_PERMISSIONS.length : organization?.rolePermissions?.[role]?.length ?? DEFAULT_ROLE_PERMISSIONS[role].length;
          const percent = Math.round((count / ALL_PERMISSIONS.length) * 100);
          return <button key={role} type="button" onClick={() => requestRole(role)} aria-pressed={active}
            className={`group min-w-0 rounded-xl border bg-[var(--bg-card)] p-3 text-left shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${active ? 'border-blue-500 ring-2 ring-blue-500/15 shadow-blue-500/5' : 'border-[var(--border-subtle)] hover:border-blue-300'}`}>
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[13px] font-semibold text-[var(--text-primary)]">{ROLE_LABELS[role]}</span>
              <Badge tone={role === 'owner' ? 'magenta' : active ? 'brand' : 'neutral'}>{role === 'owner' ? 'Rank 0' : `Rank ${ROLE_RANKS[role]}`}</Badge>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-[10px] text-[var(--text-muted)]">
              <span>{count} of {ALL_PERMISSIONS.length} enabled</span><span>{roleMemberCounts ? `${roleMemberCounts[role] ?? 0} members` : '— members'}</span>
            </div>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-[var(--bg-elevated)]"><div className={`h-full rounded-full transition-[width] duration-300 ${active ? 'bg-blue-600' : 'bg-emerald-500/70'}`} style={{ width: `${percent}%` }} /></div>
          </button>;
        })}
      </section>

      <Card className="overflow-hidden">
        <CardHeader className="gap-3 border-b border-[var(--border-subtle)] pb-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-brand" />{ROLE_LABELS[selectedRole]} permissions</CardTitle>
              <CardDescription className="mt-1">
                {selectedRole === 'owner' ? 'The organization owner always holds every permission and cannot be restricted.' : canEditRole ? 'Enable the capabilities this role needs. Save to apply the changes.' : 'Read-only view. You can only change roles below your own level.'}
              </CardDescription>
            </div>
            <div className="flex items-center gap-2 rounded-lg bg-[var(--bg-elevated)]/70 px-3 py-2 text-xs">
              <span className="font-semibold text-[var(--text-primary)]">{draftPerms.size}</span><span className="text-[var(--text-muted)]">/ {ALL_PERMISSIONS.length} enabled</span>
            </div>
          </div>
          {canEditRole && <div className="flex flex-wrap items-center gap-2 rounded-lg bg-[var(--bg-elevated)]/35 p-2.5">
            <Copy className="ml-1 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <span className="text-xs text-[var(--text-muted)]">Start from another role</span>
            <Select aria-label="Copy permissions from role" className="h-8 w-44 text-xs" value={activeRoleTemplate} onChange={(event) => setRoleTemplate(event.target.value as OrgRoleKey)}>
              {ROLE_KEYS.filter((role) => role !== selectedRole).map((role) => <option key={role} value={role}>{ROLE_LABELS[role]}</option>)}
            </Select>
            <Button size="sm" variant="outline" onClick={() => setConfirmUseTemplate(true)}><Copy className="h-3.5 w-3.5" />Copy as starting point</Button>
            <span className="text-[10px] text-[var(--text-muted)]">Only this unsaved draft changes.</span>
          </div>}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="tablist" aria-label="Permission categories" className="flex min-w-0 flex-1 gap-1 overflow-x-auto">
              {['All', ...groups.map(([name]) => name)].map((name) => {
                const active = selectedGroup === name;
                const count = name === 'All' ? ALL_PERMISSIONS.length : groups.find(([groupName]) => groupName === name)?.[1].length ?? 0;
                return <button key={name} type="button" role="tab" aria-selected={active} onClick={() => setSelectedGroup(name)} className={`shrink-0 border-b-2 px-2.5 py-2 text-xs transition-colors ${active ? 'border-blue-600 font-semibold text-blue-700 dark:text-blue-300' : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]'}`}>{name} <span className="ml-0.5 opacity-70">{count}</span></button>;
              })}
            </div>
            <label className="relative w-full sm:w-56">
              <Search className="absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
              <input type="search" value={permissionQuery} onChange={(event) => setPermissionQuery(event.target.value)} placeholder="Filter permissions…" aria-label="Filter permissions" className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-card)] pr-3 pl-9 text-xs outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/15" />
            </label>
          </div>
        </CardHeader>
        <CardContent className="grid gap-3 p-4 sm:p-5 xl:grid-cols-2">
          {visibleGroups.map(([groupName, items]) => {
            const Icon = groupIcons[groupName] ?? LockKeyhole;
            const enabledCount = items.filter((item) => draftPerms.has(item.key)).length;
            return <section key={groupName} className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)]">
              <header className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-elevated)]/35 px-3.5 py-2.5">
                <h3 className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.08em] text-[var(--text-secondary)]"><Icon className="h-3.5 w-3.5" />{groupName}</h3>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-[var(--text-muted)]">{enabledCount}/{items.length} enabled</span>
                  {canEditRole && <>
                    <button type="button" onClick={() => applyPermissionGroup(items.map((item) => item.key), true)} disabled={enabledCount === items.length} className="rounded-md px-1.5 py-1 text-[10px] font-medium text-blue-700 transition-colors hover:bg-blue-50 disabled:cursor-default disabled:opacity-40 dark:text-blue-300 dark:hover:bg-blue-950/40">{permissionQuery ? 'Enable shown' : 'Enable all'}</button>
                    <button type="button" onClick={() => applyPermissionGroup(items.map((item) => item.key), false)} disabled={enabledCount === 0} className="rounded-md px-1.5 py-1 text-[10px] font-medium text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-card)] disabled:cursor-default disabled:opacity-40">{permissionQuery ? 'Clear shown' : 'Clear'}</button>
                  </>}
                </div>
              </header>
              <div className="divide-y divide-[var(--border-subtle)]">
                {items.map((perm) => {
                  const checked = draftPerms.has(perm.key);
                  const id = `permission-${perm.key.replaceAll('.', '-')}`;
                  return <label key={perm.key} htmlFor={id} className={`flex min-h-[58px] items-center justify-between gap-4 px-3.5 py-2.5 transition-colors ${canEditRole ? 'cursor-pointer hover:bg-[var(--bg-elevated)]/45' : 'opacity-75'}`}>
                    <span className="min-w-0"><span className="block text-xs font-medium leading-snug text-[var(--text-primary)]">{perm.label}</span><span className="mt-0.5 block font-mono text-[10px] text-[var(--text-muted)]">{perm.key}</span></span>
                    <span className="relative inline-flex h-5 w-9 shrink-0 items-center">
                      <input id={id} type="checkbox" role="switch" checked={checked} disabled={!canEditRole} onChange={() => togglePerm(perm.key)} className="peer sr-only" />
                      <span aria-hidden="true" className={`absolute inset-0 rounded-full transition-colors duration-200 ${checked ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-700'} peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500/40 peer-disabled:cursor-not-allowed`} />
                      <span aria-hidden="true" className={`absolute left-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform duration-200 ${checked ? 'translate-x-4' : 'translate-x-0'}`} />
                    </span>
                  </label>;
                })}
              </div>
            </section>;
          })}
          {visibleGroups.length === 0 && <div className="col-span-full rounded-xl border border-dashed border-[var(--border-strong)] px-4 py-10 text-center text-sm text-[var(--text-muted)]">No permissions match “{permissionQuery}”.</div>}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2"><Eye className="h-4 w-4 text-brand" />Access preview</CardTitle>
            <CardDescription>Review the capabilities granted to {ROLE_LABELS[selectedRole]}{isDirty ? ' with your current unsaved edits' : ''}.</CardDescription>
          </CardHeader>
          <CardContent>
            <details className="group rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/25">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3.5 py-3 text-xs font-medium text-[var(--text-primary)]">
                <span>Show {draftPerms.size} enabled capabilities</span><span className="text-[var(--text-muted)] transition-transform group-open:rotate-180">⌄</span>
              </summary>
              <div className="max-h-72 space-y-3 overflow-y-auto border-t border-[var(--border-subtle)] p-3.5">
                {groups.map(([groupName, items]) => {
                  const enabled = items.filter((item) => draftPerms.has(item.key));
                  if (enabled.length === 0) return null;
                  return <section key={groupName}>
                    <h3 className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-[var(--text-muted)]">{groupName}</h3>
                    <ul className="space-y-1">{enabled.map((item) => <li key={item.key} className="flex items-start gap-2 text-xs text-[var(--text-primary)]"><span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />{item.label}</li>)}</ul>
                  </section>;
                })}
                {draftPerms.size === 0 && <p className="text-xs text-[var(--text-muted)]">This role has no enabled capabilities.</p>}
              </div>
            </details>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-3">
              <div><CardTitle className="flex items-center gap-2"><Activity className="h-4 w-4 text-brand" />Role change history</CardTitle><CardDescription className="mt-1">Most recent saved permission update for this role.</CardDescription></div>
              {can('activity.view') && <Link href="/activity" className="shrink-0 text-xs font-medium text-blue-700 hover:underline dark:text-blue-300">View activity</Link>}
            </div>
          </CardHeader>
          <CardContent>
            {!can('activity.view') ? <p className="rounded-xl border border-dashed border-[var(--border-strong)] px-3.5 py-5 text-center text-xs text-[var(--text-muted)]">Activity history permission is required to view role changes.</p> : lastRoleChange ? <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/25 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2"><span className="text-xs font-semibold text-[var(--text-primary)]">{lastRoleChange.actorName}</span><span className="text-[10px] text-[var(--text-muted)]">{lastRoleChange.createdAt ? formatDate(lastRoleChange.createdAt) : 'Date unavailable'}</span></div>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">{lastRoleChange.summary}</p>
            </div> : <p className="rounded-xl border border-dashed border-[var(--border-strong)] px-3.5 py-5 text-center text-xs text-[var(--text-muted)]">No saved permission changes found for this role.</p>}
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={pendingRole !== null}
        onClose={() => setPendingRole(null)}
        title="Discard unsaved changes?"
        description={`You have unsaved changes to ${ROLE_LABELS[selectedRole]} permissions. Switching roles will discard them.`}
        confirmLabel="Discard changes"
        onConfirm={() => {
          if (pendingRole) { setDraftOverride(null); setSelectedRole(pendingRole); }
          setPendingRole(null);
        }}
      />
      <ConfirmDialog
        open={confirmUseTemplate}
        onClose={() => setConfirmUseTemplate(false)}
        title={`Use ${ROLE_LABELS[activeRoleTemplate]} as a starting point?`}
        description={`This replaces the current ${ROLE_LABELS[selectedRole]} draft with the selected role's permissions. Nothing is saved until you choose Save changes.`}
        confirmLabel="Copy permissions"
        onConfirm={useRoleTemplate}
      />
    </div>
  );
}
