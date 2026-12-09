import '../../../core/firebase/callable_client.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/utils/firestore_utils.dart';
import '../../../generated/dataconnect/default.dart';
import '../../organizations/domain/invitation.dart';
import '../../organizations/domain/org_member.dart';

/// Member management backed by SQL Connect + Cloud Functions.
class TeamRepository {
  TeamRepository(this._callable, [DefaultConnector? connector]) : _connector = connector;

  final CallableClient _callable;
  final DefaultConnector? _connector;

  DefaultConnector get _dc => _connector ?? DefaultConnector.instance;

  Stream<List<OrgMember>> watchMembers(String orgId) => watchSql<List<OrgMember>>(() async {
        final res = await _dc.listOrgMembers(organizationId: orgId).execute();
        final list = res.data.organizationMembers
            .map(
              (m) => OrgMember(
                userId: m.userUid,
                name: m.name,
                email: m.email,
                role: OrgRole.fromKey(m.role),
                permissions: decodeStringList(m.permissionsJson),
                status: m.status,
                invitedBy: m.invitedBy,
                joinedAt: m.joinedAt.toDateTime(),
              ),
            )
            .toList()
          ..sort((a, b) {
            final byRank = a.role.rank.compareTo(b.role.rank);
            return byRank != 0 ? byRank : a.displayName.toLowerCase().compareTo(b.displayName.toLowerCase());
          });
        return list;
      }, const ['team', 'organizations']);

  Stream<List<Invitation>> watchPendingInvitations(String orgId) => watchSql<List<Invitation>>(() async {
        final res = await _dc.listOrgInvitations(organizationId: orgId).execute();
        return res.data.invitations
            .map(
              (i) => Invitation(
                id: i.id,
                organizationId: i.organizationId,
                organizationName: i.organizationName,
                email: i.email,
                role: OrgRole.fromKey(i.role),
                status: i.status,
                invitedByName: i.invitedByName,
                createdAt: i.createdAt.toDateTime(),
                expiresAt: i.expiresAt.toDateTime(),
              ),
            )
            .toList();
      }, const ['team']);

  Future<void> inviteMember({required String orgId, required String email, required OrgRole role}) async {
    await _callable.call('inviteMember', {'organizationId': orgId, 'email': email.trim().toLowerCase(), 'role': role.key});
    SqlSyncBus.instance.notify('team');
  }

  Future<void> revokeInvitation({required String orgId, required String invitationId}) async {
    await _callable.call('revokeInvitation', {'organizationId': orgId, 'invitationId': invitationId});
    SqlSyncBus.instance.notify('team');
  }

  Future<void> updateMemberRole({required String orgId, required String userId, required OrgRole role}) async {
    await _callable.call('updateMemberRole', {'organizationId': orgId, 'userId': userId, 'role': role.key});
    SqlSyncBus.instance.notify('team');
  }

  Future<void> setMemberStatus({required String orgId, required String userId, required bool active}) async {
    await _callable.call('setMemberStatus', {
      'organizationId': orgId,
      'userId': userId,
      'status': active ? 'active' : 'inactive',
    });
    SqlSyncBus.instance.notify('team');
  }

  Future<void> removeMember({required String orgId, required String userId}) async {
    await _callable.call('removeMember', {'organizationId': orgId, 'userId': userId});
    SqlSyncBus.instance.notify('team');
    SqlSyncBus.instance.notify('leads');
    SqlSyncBus.instance.notify('projects');
  }

  Future<void> updateRolePermissions({
    required String orgId,
    required OrgRole role,
    required List<String> permissions,
  }) async {
    await _callable.call('updateRolePermissions', {
      'organizationId': orgId,
      'role': role.key,
      'permissions': permissions,
    });
    SqlSyncBus.instance.notify('team');
    SqlSyncBus.instance.notify('organizations');
  }
}
