'use client';

import { RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { useToast } from '@/components/ui/toast';
import { useOrg } from '@/features/organizations/useOrg';
import { apiPatch } from '@/lib/api/client';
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
  const [draftPerms, setDraftPerms] = useState<Set<AppPermission>>(new Set());
  const [baseline, setBaseline] = useState<Set<AppPermission>>(new Set());
  const [pendingRole, setPendingRole] = useState<OrgRoleKey | null>(null);
  const [saving, setSaving] = useState(false);

  const actorRank = isInspectingAsSuperadmin ? -1 : member ? ROLE_RANKS[member.role] : 99;
  const canEditRole =
    can('roles.manage') && selectedRole !== 'owner' && ROLE_RANKS[selectedRole] > actorRank;

  useEffect(() => {
    if (selectedRole === 'owner') {
      const all = new Set(ALL_PERMISSIONS);
      setDraftPerms(all);
      setBaseline(all);
      return;
    }
    const custom = organization?.rolePermissions?.[selectedRole];
    const source = Array.isArray(custom)
      ? (custom.filter((p): p is AppPermission =>
          (ALL_PERMISSIONS as readonly string[]).includes(p),
        ) as AppPermission[])
      : [...DEFAULT_ROLE_PERMISSIONS[selectedRole]];
    setDraftPerms(new Set(source));
    setBaseline(new Set(source));
  }, [organization, selectedRole]);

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

  function requestRole(role: OrgRoleKey) {
    if (role === selectedRole) return;
    if (isDirty) setPendingRole(role);
    else setSelectedRole(role);
  }

  function togglePerm(key: AppPermission) {
    if (!canEditRole) return;
    setDraftPerms((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  async function handleSave() {
    if (!activeOrgId || !canEditRole || !isDirty) return;
    setSaving(true);
    try {
      const ordered = ALL_PERMISSIONS.filter((p) => draftPerms.has(p));
      await apiPatch(`/organizations/${activeOrgId}/roles/${selectedRole}`, {
        permissions: ordered,
      });
      setBaseline(new Set(draftPerms));
      notifySql('organizations', 'team');
      toast(`Saved ${ROLE_LABELS[selectedRole]} permissions`, 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Could not update role permissions', 'error');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">Roles & Permissions</h1>
          <p className="text-sm text-[var(--text-muted)]">
            Choose what each role can do in this organization. Changes apply to members right away.
          </p>
        </div>
        {canEditRole && (
          <div className="flex flex-wrap items-center gap-2">
            {isDirty && <Badge tone="warning">Unsaved changes</Badge>}
            <Button
              size="sm"
              variant="outline"
              onClick={() => setDraftPerms(new Set(DEFAULT_ROLE_PERMISSIONS[selectedRole]))}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset to default
            </Button>
            <Button size="sm" onClick={() => void handleSave()} disabled={saving || !isDirty}>
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ROLE_KEYS.map((role) => {
          const active = role === selectedRole;
          const count =
            role === 'owner'
              ? ALL_PERMISSIONS.length
              : (organization?.rolePermissions?.[role]?.length ?? DEFAULT_ROLE_PERMISSIONS[role].length);
          return (
            <button
              key={role}
              type="button"
              onClick={() => requestRole(role)}
              aria-pressed={active}
              className={`surface-card cursor-pointer rounded-2xl p-4 text-left transition-all ${
                active ? 'ring-2 ring-[#2563eb] border-[#2563eb]/50' : 'hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-semibold text-[var(--text-primary)]">{ROLE_LABELS[role]}</span>
                <Badge tone={role === 'owner' ? 'magenta' : active ? 'brand' : 'neutral'}>
                  Rank {ROLE_RANKS[role]}
                </Badge>
              </div>
              <div className="mt-1.5 text-xs text-[var(--text-muted)]">
                {count} / {ALL_PERMISSIONS.length} permissions
              </div>
            </button>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-brand" />
            {ROLE_LABELS[selectedRole]} permissions
          </CardTitle>
          <CardDescription>
            {selectedRole === 'owner'
              ? 'The organization owner always holds every permission and cannot be restricted.'
              : canEditRole
                ? 'Turn capabilities on or off, then save your changes.'
                : 'Read-only view. You can only change roles below your own level.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          {groups.map(([groupName, items]) => (
            <div
              key={groupName}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 p-4"
            >
              <div className="mb-3 text-xs font-bold tracking-wider text-[#2563eb] uppercase dark:text-[#60a5fa]">
                {groupName}
              </div>
              <div className="space-y-2.5">
                {items.map((perm) => {
                  const checked = draftPerms.has(perm.key);
                  return (
                    <label
                      key={perm.key}
                      className={`flex items-start justify-between gap-3 text-sm ${
                        canEditRole ? 'cursor-pointer' : 'opacity-75'
                      }`}
                    >
                      <div>
                        <div className="font-medium text-[var(--text-primary)]">{perm.label}</div>
                        <div className="font-mono text-[11px] text-[var(--text-muted)]">{perm.key}</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!canEditRole}
                        onChange={() => togglePerm(perm.key)}
                        className="mt-1 h-4 w-4 accent-[#2563eb]"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={pendingRole !== null}
        onClose={() => setPendingRole(null)}
        title="Discard unsaved changes?"
        description={`You have unsaved changes to ${ROLE_LABELS[selectedRole]} permissions. Switching roles will discard them.`}
        confirmLabel="Discard changes"
        onConfirm={() => {
          if (pendingRole) setSelectedRole(pendingRole);
          setPendingRole(null);
        }}
      />
    </div>
  );
}
