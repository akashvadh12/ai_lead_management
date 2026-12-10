import 'package:flutter_test/flutter_test.dart';
import 'package:resiliencesoft_briefly_ai/core/firebase/callable_client.dart';
import 'package:resiliencesoft_briefly_ai/core/permissions/app_permissions.dart';
import 'package:resiliencesoft_briefly_ai/features/team/data/team_repository.dart';

class RecordingCallable implements CallableClient {
  final calls = <(String, Map<String, dynamic>)>[];
  @override
  Future<Map<String, dynamic>> call(String name, Map<String, dynamic> data) async {
    calls.add((name, data));
    return {'ok': true};
  }
}

void main() {
  late RecordingCallable callable;
  late TeamRepository repo;

  setUp(() {
    callable = RecordingCallable();
    repo = TeamRepository(callable);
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
}
