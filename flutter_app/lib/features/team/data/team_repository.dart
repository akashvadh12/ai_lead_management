import '../../../core/network/api_client.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/utils/firestore_utils.dart';
import '../../organizations/domain/invitation.dart';
import '../../organizations/domain/org_member.dart';

/// Member management via `/api/v1/organizations/{orgId}/members|invitations|roles`.
class TeamRepository {
  TeamRepository(this._api);

  final ApiClient _api;

  OrgMember _memberFromMap(Map<String, dynamic> m) => OrgMember(
        userId: asString(m['userId'] ?? m['userUid']),
        name: asString(m['name']),
        email: asString(m['email']),
        role: OrgRole.fromKey(asString(m['role'])),
        permissions: m['permissions'] is List ? asStringList(m['permissions']) : decodeStringList(m['permissionsJson'] as String?),
        status: asString(m['status'], 'active'),
        invitedBy: asNullableString(m['invitedBy']),
        joinedAt: asDateTime(m['joinedAt']),
      );

  Invitation _inviteFromMap(Map<String, dynamic> i) => Invitation(
        id: asString(i['id']),
        organizationId: asString(i['organizationId']),
        organizationName: asString(i['organizationName']),
        email: asString(i['email']),
        role: OrgRole.fromKey(asString(i['role'])),
        status: asString(i['status'], 'pending'),
        invitedByName: asString(i['invitedByName']),
        createdAt: asDateTime(i['createdAt']),
        expiresAt: asDateTime(i['expiresAt']),
      );

  Future<Map<String, dynamic>> _teamPayload(String orgId) => _api.get('/organizations/$orgId/members');

  Stream<List<OrgMember>> watchMembers(String orgId) => watchSql<List<OrgMember>>(() async {
        final data = await _teamPayload(orgId);
        final list = (data['members'] as List? ?? const [])
            .whereType<Map>()
            .map((m) => _memberFromMap(Map<String, dynamic>.from(m)))
            .toList()
          ..sort((a, b) {
            final byRank = a.role.rank.compareTo(b.role.rank);
            return byRank != 0 ? byRank : a.displayName.toLowerCase().compareTo(b.displayName.toLowerCase());
          });
        return list;
      }, const ['team', 'organizations']);

  Stream<List<Invitation>> watchPendingInvitations(String orgId) => watchSql<List<Invitation>>(() async {
        final data = await _teamPayload(orgId);
        return (data['invitations'] as List? ?? const [])
            .whereType<Map>()
            .map((i) => _inviteFromMap(Map<String, dynamic>.from(i)))
            .toList();
      }, const ['team']);

  Future<void> inviteMember({required String orgId, required String email, required OrgRole role}) async {
    await _api.post('/organizations/$orgId/invitations', {
      'email': email.trim().toLowerCase(),
      'role': role.key,
    });
    SqlSyncBus.instance.notify('team');
  }

  Future<void> revokeInvitation({required String orgId, required String invitationId}) async {
    await _api.delete('/organizations/$orgId/invitations/$invitationId');
    SqlSyncBus.instance.notify('team');
  }

  Future<void> updateMemberRole({required String orgId, required String userId, required OrgRole role}) async {
    await _api.patch('/organizations/$orgId/members/$userId', {'role': role.key});
    SqlSyncBus.instance.notify('team');
  }

  Future<void> setMemberStatus({required String orgId, required String userId, required bool active}) async {
    await _api.patch('/organizations/$orgId/members/$userId', {
      'status': active ? 'active' : 'inactive',
    });
    SqlSyncBus.instance.notify('team');
  }

  Future<void> removeMember({required String orgId, required String userId}) async {
    await _api.delete('/organizations/$orgId/members/$userId');
    SqlSyncBus.instance.notify('team');
    SqlSyncBus.instance.notify('leads');
    SqlSyncBus.instance.notify('projects');
  }

  Future<void> updateRolePermissions({
    required String orgId,
    required OrgRole role,
    required List<String> permissions,
  }) async {
    await _api.patch('/organizations/$orgId/roles/${role.key}', {
      'permissions': permissions,
    });
    SqlSyncBus.instance.notify('team');
    SqlSyncBus.instance.notify('organizations');
  }
}
