import 'package:fake_cloud_firestore/fake_cloud_firestore.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:lead_intel/core/permissions/app_permissions.dart';
import 'package:lead_intel/features/team/data/team_repository.dart';

import 'lead_repository_test.dart' show RecordingCallable;

void main() {
  late FakeFirebaseFirestore db;
  late RecordingCallable callable;
  late TeamRepository repo;

  setUp(() {
    db = FakeFirebaseFirestore();
    callable = RecordingCallable();
    repo = TeamRepository(db, callable);
  });

  test('member mutations are Cloud Function calls with normalised input', () async {
    await repo.inviteMember(orgId: 'o', email: ' New@Example.com ', role: OrgRole.sales);
    await repo.updateMemberRole(orgId: 'o', userId: 'u', role: OrgRole.developer);
    await repo.setMemberStatus(orgId: 'o', userId: 'u', active: false);
    await repo.removeMember(orgId: 'o', userId: 'u');
    await repo.revokeInvitation(orgId: 'o', invitationId: 'i');
    await repo.updateRolePermissions(orgId: 'o', role: OrgRole.viewer, permissions: [AppPermission.leadsView]);
    expect(callable.calls.map((c) => c.$1).toList(), [
      'inviteMember',
      'updateMemberRole',
      'setMemberStatus',
      'removeMember',
      'revokeInvitation',
      'updateRolePermissions',
    ]);
    expect(callable.calls[0].$2, {'organizationId': 'o', 'email': 'new@example.com', 'role': 'sales'});
    expect(callable.calls[2].$2['status'], 'inactive');
  });

  test('members are sorted by role rank then name', () async {
    await db.doc('organizations/o/members/a').set({'name': 'Zed', 'role': 'sales', 'status': 'active', 'permissions': []});
    await db.doc('organizations/o/members/b').set({'name': 'Amy', 'role': 'owner', 'status': 'active', 'permissions': []});
    await db.doc('organizations/o/members/c').set({'name': 'Bob', 'role': 'sales', 'status': 'inactive', 'permissions': []});
    final members = await repo.watchMembers('o').first;
    expect(members.map((m) => m.name).toList(), ['Amy', 'Bob', 'Zed']);
    expect(members[1].isActive, isFalse);
  });

  test('pending invitations only', () async {
    await db.doc('organizations/o/invitations/1').set({'email': 'a@x.com', 'role': 'sales', 'status': 'pending'});
    await db.doc('organizations/o/invitations/2').set({'email': 'b@x.com', 'role': 'sales', 'status': 'accepted'});
    final invites = await repo.watchPendingInvitations('o').first;
    expect(invites.single.email, 'a@x.com');
  });
}
