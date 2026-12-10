import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/core/permissions/app_permissions.dart';
import 'package:resiliencesoft_briefly_ai/core/permissions/permission_set.dart';

PermissionSet member(OrgRole role, {bool active = true, List<String>? permissions}) => PermissionSet.fromMember(
      role: role.key,
      permissions: permissions ?? role.defaultPermissions,
      status: active ? 'active' : 'inactive',
    );

void main() {
  test('inactive members have no permissions', () {
    final p = member(OrgRole.admin, active: false);
    expect(p.can(AppPermission.leadsView), isFalse);
    expect(p.assignableRoles, isEmpty);
  });

  test('none has nothing', () {
    expect(PermissionSet.none.can(AppPermission.leadsView), isFalse);
  });

  test('developer cannot see all projects or leads', () {
    final p = member(OrgRole.developer);
    expect(p.can(AppPermission.projectsView), isFalse);
    expect(p.can(AppPermission.leadsView), isFalse);
    expect(p.can(AppPermission.membersView), isTrue);
  });

  test('assignable roles are strictly below own rank and never owner', () {
    expect(member(OrgRole.owner).assignableRoles, isNot(contains(OrgRole.owner)));
    expect(member(OrgRole.owner).assignableRoles, contains(OrgRole.admin));
    expect(member(OrgRole.admin).assignableRoles, isNot(contains(OrgRole.admin)));
    expect(member(OrgRole.admin).assignableRoles, contains(OrgRole.manager));
    expect(member(OrgRole.manager).assignableRoles, containsAll([OrgRole.sales, OrgRole.developer, OrgRole.viewer]));
    expect(member(OrgRole.manager).assignableRoles, isNot(contains(OrgRole.manager)));
  });

  test('member management requires members.manage and higher rank', () {
    final owner = member(OrgRole.owner);
    final admin = member(OrgRole.admin);
    final manager = member(OrgRole.manager);
    expect(owner.canManageMemberWithRole(OrgRole.admin), isTrue);
    expect(admin.canManageMemberWithRole(OrgRole.owner), isFalse);
    expect(admin.canManageMemberWithRole(OrgRole.admin), isFalse);
    expect(admin.canManageMemberWithRole(OrgRole.sales), isTrue);
    expect(manager.canManageMemberWithRole(OrgRole.sales), isFalse, reason: 'manager lacks members.manage');
  });

  test('custom permissions from the member doc are honoured', () {
    final p = member(OrgRole.developer, permissions: [AppPermission.leadsView, 'unknown.permission']);
    expect(p.can(AppPermission.leadsView), isTrue);
    expect(p.can(AppPermission.meetingsView), isFalse);
  });
}
