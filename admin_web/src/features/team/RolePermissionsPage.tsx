import { httpsCallable } from 'firebase/functions';
import { RotateCcw, Save, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

import { functions } from '@/app/firebase';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/components/ui/toast';
import { useOrg } from '@/features/organizations/useOrg';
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
  const [saving, setSaving] = useState(false);

  const actorRank = isInspectingAsSuperadmin ? -1 : member ? ROLE_RANKS[member.role] : 99;
  const canEditRole =
    can('roles.manage') && selectedRole !== 'owner' && ROLE_RANKS[selectedRole] > actorRank;

  useEffect(() => {
    if (selectedRole === 'owner') {
      setDraftPerms(new Set(ALL_PERMISSIONS));
      return;
    }
    const custom = organization?.rolePermissions?.[selectedRole];
    const source = Array.isArray(custom)
      ? (custom.filter((p): p is AppPermission =>
          (ALL_PERMISSIONS as readonly string[]).includes(p),
        ) as AppPermission[])
      : [...DEFAULT_ROLE_PERMISSIONS[selectedRole]];
    setDraftPerms(new Set(source));
  }, [organization, selectedRole]);

  const groups = useMemo(() => {
    const map = new Map<string, typeof PERMISSION_CATALOGUE[number][]>();
    for (const item of PERMISSION_CATALOGUE) {
      const list = map.get(item.group) ?? [];
      list.push(item);
      map.set(item.group, list);
    }
    return Array.from(map.entries());
  }, []);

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
    if (!activeOrgId || !canEditRole) return;
    setSaving(true);
    try {
      const ordered = ALL_PERMISSIONS.filter((p) => draftPerms.has(p));
      const res = await httpsCallable<{ organizationId: string; role: string; permissions: string[] }, { updatedMembers: number }>(
        functions,
        'updateRolePermissions',
      )({
        organizationId: activeOrgId,
        role: selectedRole,
        permissions: ordered,
      });
      toast(
        `Saved ${ROLE_LABELS[selectedRole]} permissions (${res.data.updatedMembers} member(s) synced)`,
        'success',
      );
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
            Customize per-organization RBAC matrices; changes immediately sync member permissions.
          </p>
        </div>
        {canEditRole && (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setDraftPerms(new Set(DEFAULT_ROLE_PERMISSIONS[selectedRole]))}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Default
            </Button>
            <Button size="sm" onClick={() => void handleSave()} disabled={saving}>
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving…' : 'Save Role Matrix'}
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
              onClick={() => setSelectedRole(role)}
              className={`surface-card rounded-2xl p-4 text-left transition-all cursor-pointer ${
                active ? 'ring-2 ring-brand border-brand/50' : 'hover:border-[var(--border-strong)]'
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
            {ROLE_LABELS[selectedRole]} Permissions
          </CardTitle>
          <CardDescription>
            {selectedRole === 'owner'
              ? 'Organization Owner always holds every permission and cannot be restricted.'
              : canEditRole
                ? 'Toggle capabilities below and click Save Role Matrix.'
                : 'Read-only view (you can only configure roles strictly below your rank).'}
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          {groups.map(([groupName, items]) => (
            <div
              key={groupName}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)]/30 p-4"
            >
              <div className="mb-3 text-xs font-bold uppercase tracking-wider text-brand">{groupName}</div>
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
                        className="mt-1 h-4 w-4 accent-[#6a2de0]"
                      />
                    </label>
                  );
                })}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
