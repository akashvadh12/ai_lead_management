import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ALL_PERMISSIONS,
  canAssignRole,
  canManageMember,
  defaultPermissionsForRole,
  defaultRolePermissions,
  effectivePermissions,
  memberRowsToPermissions,
  roleRowsToOverrideMap,
  sanitizePermissions,
} from "../lib/permissions";
import { invitationIdFor, slugify } from "../lib/util";
import { describeLeadChange } from "../lib/activity";

test("owner and admin get every permission by default", () => {
  assert.deepEqual(defaultPermissionsForRole("owner"), [...ALL_PERMISSIONS]);
  assert.deepEqual(defaultPermissionsForRole("admin"), [...ALL_PERMISSIONS]);
});

test("developer cannot view all projects or leads by default", () => {
  const dev = defaultPermissionsForRole("developer");
  assert.ok(!dev.includes("projects.view"));
  assert.ok(!dev.includes("leads.view"));
  assert.ok(dev.includes("members.view"));
});

test("owner is always all permissions even with overrides", () => {
  assert.deepEqual(effectivePermissions("owner", { owner: [] }), [...ALL_PERMISSIONS]);
});

test("org overrides replace role defaults and are sanitised", () => {
  const perms = effectivePermissions("sales", { sales: ["leads.view", "bogus.permission", "leads.view"] });
  assert.deepEqual(perms, ["leads.view"]);
});

test("missing override falls back to defaults", () => {
  assert.deepEqual(effectivePermissions("viewer", {}), defaultPermissionsForRole("viewer"));
});

test("defaultRolePermissions excludes owner", () => {
  const map = defaultRolePermissions();
  assert.ok(!("owner" in map));
  assert.ok("viewer" in map);
});

test("role assignment requires strictly higher authority", () => {
  assert.ok(canAssignRole("owner", "admin"));
  assert.ok(!canAssignRole("owner", "owner"));
  assert.ok(!canAssignRole("admin", "admin"));
  assert.ok(canAssignRole("admin", "manager"));
  assert.ok(canAssignRole("manager", "sales"));
  assert.ok(!canAssignRole("manager", "manager"));
  assert.ok(!canAssignRole("sales", "developer"));
  assert.ok(canAssignRole("sales", "viewer"));
  assert.ok(!canAssignRole("admin", "superuser"));
});

test("nobody can manage the owner", () => {
  assert.ok(!canManageMember("owner", "owner"));
  assert.ok(!canManageMember("admin", "owner"));
  assert.ok(canManageMember("owner", "admin"));
  assert.ok(!canManageMember("admin", "admin"));
});

test("sanitizePermissions keeps catalogue order and drops junk", () => {
  assert.deepEqual(sanitizePermissions(["leads.create", 42, "leads.view"]), ["leads.view", "leads.create"]);
  assert.deepEqual(sanitizePermissions("nope"), []);
});

test("invitation ids are deterministic per email", () => {
  assert.equal(invitationIdFor("a@b.com"), invitationIdFor("a@b.com"));
  assert.notEqual(invitationIdFor("a@b.com"), invitationIdFor("c@b.com"));
});

test("slugify produces url-safe slugs", () => {
  assert.equal(slugify("ABC Hospital & Clinic"), "abc-hospital-clinic");
  assert.equal(slugify("!!!"), "org");
});

test("describeLeadChange detects meaningful changes", () => {
  assert.equal(describeLeadChange(undefined, { name: "X" })?.action, "lead.created");
  assert.equal(describeLeadChange({ name: "X", archived: false }, { name: "X", archived: true })?.action, "lead.archived");
  assert.equal(describeLeadChange({ name: "X", status: "new" }, { name: "X", status: "proposal" })?.action, "lead.status_changed");
  assert.equal(describeLeadChange({ name: "X", updatedAt: 1 }, { name: "X", updatedAt: 2 }), null);
});

test("roleRowsToOverrideMap groups allowed rows and preserves empty overrides", () => {
  const map = roleRowsToOverrideMap([
    { role: "sales", permission: "leads.view", allowed: true },
    { role: "sales", permission: "leads.delete", allowed: false },
    { role: "viewer", permission: "leads.view", allowed: false },
  ]);
  assert.deepEqual(map, { sales: ["leads.view"], viewer: [] });
});

test("memberRowsToPermissions returns sanitized allowed permissions", () => {
  assert.deepEqual(
    memberRowsToPermissions([
      { permission: "leads.create", allowed: true },
      { permission: "leads.delete", allowed: false },
      { permission: "leads.view", allowed: true },
      { permission: "bogus.perm", allowed: true },
    ]),
    ["leads.view", "leads.create"],
  );
});
