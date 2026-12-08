import 'package:cloud_firestore/cloud_firestore.dart';

import '../../../core/firebase/callable_client.dart';
import '../domain/invitation.dart';
import '../domain/membership.dart';
import '../domain/org_member.dart';
import '../domain/organization.dart';

/// Organisation data access. Membership and invitation changes go through
/// trusted Cloud Functions; reads come straight from Firestore (guarded by rules).
class OrganizationRepository {
  OrganizationRepository(this._db, this._callable);

  final FirebaseFirestore _db;
  final CallableClient _callable;

  CollectionReference<Map<String, dynamic>> get _orgs => _db.collection('organizations');

  Stream<List<Membership>> watchMemberships(String uid) => _db
      .collection('users')
      .doc(uid)
      .collection('memberships')
      .snapshots()
      .map((s) => s.docs.map((d) => Membership.fromMap(d.id, d.data())).toList()
        ..sort((a, b) => a.organizationName.toLowerCase().compareTo(b.organizationName.toLowerCase())));

  Stream<Organization?> watchOrganization(String orgId) =>
      _orgs.doc(orgId).snapshots().map((s) => s.exists ? Organization.fromMap(s.id, s.data()!) : null);

  Stream<OrgMember?> watchMember(String orgId, String uid) => _orgs
      .doc(orgId)
      .collection('members')
      .doc(uid)
      .snapshots()
      .map((s) => s.exists ? OrgMember.fromMap(s.id, s.data()!) : null);

  /// Pending invitations addressed to the signed-in user's (verified) email.
  Stream<List<Invitation>> watchMyInvitations(String email) => _db
      .collectionGroup('invitations')
      .where('email', isEqualTo: email.toLowerCase())
      .where('status', isEqualTo: 'pending')
      .snapshots()
      .map((s) => s.docs.map((d) => Invitation.fromMap(d.id, d.data())).where((i) => i.isPending).toList());

  Future<String> createOrganization({
    required String name,
    String industry = '',
    String website = '',
    String phone = '',
    String address = '',
    String description = '',
  }) async {
    final result = await _callable.call('createOrganization', {
      'name': name.trim(),
      'industry': industry.trim(),
      'website': website.trim(),
      'phone': phone.trim(),
      'address': address.trim(),
      'description': description.trim(),
    });
    final id = result['organizationId'];
    if (id is! String) throw StateError('createOrganization returned no id');
    return id;
  }

  /// Direct update — Security Rules require `organization.manage` and only
  /// allow profile fields to change.
  Future<void> updateProfile({
    required String orgId,
    required String uid,
    required String name,
    required String industry,
    required String website,
    required String phone,
    required String address,
    required String description,
  }) {
    return _orgs.doc(orgId).update({
      'name': name.trim(),
      'industry': industry.trim(),
      'website': website.trim(),
      'phone': phone.trim(),
      'address': address.trim(),
      'description': description.trim(),
      'updatedAt': FieldValue.serverTimestamp(),
      'updatedBy': uid,
    });
  }

  Future<void> acceptInvitation(Invitation invitation) => _callable.call('acceptInvitation', {
        'organizationId': invitation.organizationId,
        'invitationId': invitation.id,
      });

  Future<void> declineInvitation(Invitation invitation) => _callable.call('declineInvitation', {
        'organizationId': invitation.organizationId,
        'invitationId': invitation.id,
      });
}
