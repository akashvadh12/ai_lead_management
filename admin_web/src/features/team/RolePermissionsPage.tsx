import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ALL_PERMISSIONS, ROLE_LABELS, ROLE_RANKS, type OrgRoleKey } from '@/lib/permissions';

const ROLE_KEYS = Object.keys(ROLE_LABELS) as OrgRoleKey[];

export function RolePermissionsPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Roles & Permissions</h1>
        <p className="text-sm text-slate-500">
          Role hierarchy and permission catalogue mirrored from backend config.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Roles ({ROLE_KEYS.length})</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {ROLE_KEYS.map((role) => (
            <div key={role} className="rounded-lg border border-slate-200 p-3">
              <div className="text-sm font-semibold text-slate-900">{ROLE_LABELS[role]}</div>
              <div className="text-xs text-slate-500">
                Key: {role} · Rank: {ROLE_RANKS[role]}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Permission Catalogue ({ALL_PERMISSIONS.length})</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {ALL_PERMISSIONS.map((perm) => (
            <div key={perm} className="rounded-md bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700">
              {perm}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
