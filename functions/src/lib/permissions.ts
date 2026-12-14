import roles from "../config/roles.json";

export type RoleKey = "owner" | "admin" | "manager" | "sales" | "developer" | "tester" | "designer" | "viewer";

interface RoleDef {
  key: string;
  label: string;
  rank: number;
  permissions: string[];
}

export const ALL_PERMISSIONS: readonly string[] = roles.permissions.map((p) => p.key);
const ROLE_DEFS: readonly RoleDef[] = roles.roles;
export const ROLE_KEYS: readonly string[] = ROLE_DEFS.map((r) => r.key);

export function isRole(value: unknown): value is RoleKey {
  return typeof value === "string" && ROLE_KEYS.includes(value);
}

export function roleRank(role: string): number {
  const def = ROLE_DEFS.find((r) => r.key === role);
  return def ? def.rank : Number.MAX_SAFE_INTEGER;
}

export function sanitizePermissions(list: unknown): string[] {
  if (!Array.isArray(list)) return [];
  const set = new Set(list.filter((p): p is string => typeof p === "string" && ALL_PERMISSIONS.includes(p)));
  return ALL_PERMISSIONS.filter((p) => set.has(p));
}

export function defaultPermissionsForRole(role: string): string[] {
  const def = ROLE_DEFS.find((r) => r.key === role);
  if (!def) return [];
  return def.permissions.includes("*") ? [...ALL_PERMISSIONS] : sanitizePermissions(def.permissions);
}

/** Default role → permissions map stored on a new organisation (owner excluded: always all). */
export function defaultRolePermissions(): Record<string, string[]> {
  const map: Record<string, string[]> = {};
  for (const key of ROLE_KEYS) {
    if (key !== "owner") map[key] = defaultPermissionsForRole(key);
  }
  return map;
}

/**
 * Effective permissions for a role, honouring organisation overrides.
 * The owner always has every permission.
 */
export function effectivePermissions(role: string, rolePermissions?: Record<string, unknown> | null): string[] {
  if (role === "owner") return [...ALL_PERMISSIONS];
  const custom = rolePermissions?.[role];
  return Array.isArray(custom) ? sanitizePermissions(custom) : defaultPermissionsForRole(role);
}

export function roleRowsToOverrideMap(
  rows: readonly { role: string; permission: string; allowed: boolean }[],
): Record<string, string[]> {
  const grouped = new Map<string, string[]>();
  for (const row of rows) {
    if (!grouped.has(row.role)) grouped.set(row.role, []);
    if (row.allowed) grouped.get(row.role)!.push(row.permission);
  }
  const overrides: Record<string, string[]> = {};
  for (const [role, perms] of grouped.entries()) {
    overrides[role] = sanitizePermissions(perms);
  }
  return overrides;
}

export function memberRowsToPermissions(
  rows: readonly { permission: string; allowed: boolean }[],
): string[] {
  return sanitizePermissions(rows.filter((row) => row.allowed).map((row) => row.permission));
}

/** An actor may grant only roles strictly below their own rank (never owner). */
export function canAssignRole(actorRole: string, targetRole: string): boolean {
  if (targetRole === "owner" || !isRole(targetRole)) return false;
  return roleRank(targetRole) > roleRank(actorRole);
}

/** An actor may manage (role/status/remove) only members strictly below them; never the owner. */
export function canManageMember(actorRole: string, targetRole: string): boolean {
  if (targetRole === "owner") return false;
  return roleRank(targetRole) > roleRank(actorRole);
}
