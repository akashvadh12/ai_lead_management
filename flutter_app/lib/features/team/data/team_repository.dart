import 'package:cloud_firestore/cloud_firestore.dart';

import '../../../core/firebase/callable_client.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../organizations/domain/invitation.dart';
import '../../organizations/domain/org_member.dart';

/// Member management. Every mutation is a Cloud Function call — members and
/// invitations are never written directly from the app.
class TeamRepository {
  TeamRepository(this._db, this._callable);

  final FirebaseFirestore _db;
  final CallableClient _callable;

  CollectionReference<Map<String, dynamic>> _org(String orgId, String sub) =>
      _db.collection('organizations').doc(orgId).collection(sub);

  Stream<List<OrgMember>> watchMembers(String orgId) => _org(orgId, 'members').snapshots().map(
        (s) => s.docs.map((d) => OrgMember.fromMap(d.id, d.data())).toList()
          ..sort((a, b) {
            final byRank = a.role.rank.compareTo(b.role.rank);
            return byRank != 0 ? byRank : a.displayName.toLowerCase().compareTo(b.displayName.toLowerCase());
          }),
      );

  Stream<List<Invitation>> watchPendingInvitations(String orgId) => _org(orgId, 'invitations')
      .where('status', isEqualTo: 'pending')
      .snapshots()
      .map((s) => s.docs.map((d) => Invitation.fromMap(d.id, d.data())).toList()
        ..sort((a, b) => (b.createdAt ?? DateTime(0)).compareTo(a.createdAt ?? DateTime(0))));

  Future<void> inviteMember({required String orgId, required String email, required OrgRole role}) =>
      _callable.call('inviteMember', {'organizationId': orgId, 'email': email.trim().toLowerCase(), 'role': role.key});

  Future<void> revokeInvitation({required String orgId, required String invitationId}) =>
      _callable.call('revokeInvitation', {'organizationId': orgId, 'invitationId': invitationId});

  Future<void> updateMemberRole({required String orgId, required String userId, required OrgRole role}) =>
      _callable.call('updateMemberRole', {'organizationId': orgId, 'userId': userId, 'role': role.key});

  Future<void> setMemberStatus({required String orgId, required String userId, required bool active}) =>
      _callable.call('setMemberStatus', {
        'organizationId': orgId,
        'userId': userId,
        'status': active ? 'active' : 'inactive',
      });

  Future<void> removeMember({required String orgId, required String userId}) =>
      _callable.call('removeMember', {'organizationId': orgId, 'userId': userId});

  Future<void> updateRolePermissions({
    required String orgId,
    required OrgRole role,
    required List<String> permissions,
  }) =>
      _callable.call('updateRolePermissions', {
        'organizationId': orgId,
        'role': role.key,
        'permissions': permissions,
      });
}
