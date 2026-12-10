import {
  ALL_PERMISSIONS,
  DEFAULT_ROLE_PERMISSIONS,
  ROLE_RANKS,
  type AppPermission,
  type OrgRoleKey,
} from '../../lib/permissions.ts';
import { ApiError } from '../http/errors.ts';

const PERMISSION_ORDER = new Map<string, number>(
  ALL_PERMISSIONS.map((perm, idx) => [perm, idx]),
);

export function isOrgRole(value: unknown): value is OrgRoleKey {
  return typeof value === 'string' && value in ROLE_RANKS;
}

export function sanitizePermissions(list: unknown): AppPermission[] {
  if (!Array.isArray(list)) return [];
  const valid = new Set<AppPermission>();
  for (const item of list) {
    if (typeof item === 'string' && PERMISSION_ORDER.has(item)) {
      valid.add(item as AppPermission);
    }
  }
  return Array.from(valid).sort(
    (a, b) => (PERMISSION_ORDER.get(a) ?? 999) - (PERMISSION_ORDER.get(b) ?? 999),
  );
}

export function resolveEffectivePermissions(input: {
  role: string;
  status: string;
  orgRoleOverrides?: Record<string, unknown> | null;
}): AppPermission[] {
  if (input.status !== 'active' || !isOrgRole(input.role)) {
    return [];
  }
  if (input.role === 'owner') {
    return [...ALL_PERMISSIONS];
  }
  const overrides = input.orgRoleOverrides ?? {};
  if (Object.prototype.hasOwnProperty.call(overrides, input.role)) {
    return sanitizePermissions(overrides[input.role]);
  }
  return [...DEFAULT_ROLE_PERMISSIONS[input.role]];
}

export function assertHasPermission(
  permissions: readonly string[],
  required: AppPermission,
  message?: string,
): void {
  if (permissions.includes('*') || permissions.includes(required)) return;
  throw new ApiError(
    403,
    'FORBIDDEN',
    message || `Missing required permission: ${required}.`,
  );
}

export function canManageTargetRole(actorRole: string, targetRole: string): boolean {
  if (!isOrgRole(actorRole) || !isOrgRole(targetRole)) return false;
  if (targetRole === 'owner') return false;
  return ROLE_RANKS[actorRole] < ROLE_RANKS[targetRole];
}

export function defaultRolePermissionsMap(): Record<Exclude<OrgRoleKey, 'owner'>, AppPermission[]> {
  return {
    admin: [...DEFAULT_ROLE_PERMISSIONS.admin],
    manager: [...DEFAULT_ROLE_PERMISSIONS.manager],
    sales: [...DEFAULT_ROLE_PERMISSIONS.sales],
    developer: [...DEFAULT_ROLE_PERMISSIONS.developer],
    tester: [...DEFAULT_ROLE_PERMISSIONS.tester],
    designer: [...DEFAULT_ROLE_PERMISSIONS.designer],
    viewer: [...DEFAULT_ROLE_PERMISSIONS.viewer],
  };
}

export function roleRowsToOverrideMap(
  rows: readonly { role: string; permission: string; allowed: boolean }[],
): Record<string, AppPermission[]> {
  const grouped = new Map<string, string[]>();
  for (const row of rows) {
    if (!grouped.has(row.role)) grouped.set(row.role, []);
    if (row.allowed) grouped.get(row.role)!.push(row.permission);
  }
  const overrides: Record<string, AppPermission[]> = {};
  for (const [role, perms] of grouped.entries()) {
    overrides[role] = sanitizePermissions(perms);
  }
  return overrides;
}

export function memberRowsToPermissions(
  rows: readonly { permission: string; allowed: boolean }[],
): AppPermission[] {
  return sanitizePermissions(rows.filter((row) => row.allowed).map((row) => row.permission));
}
