import 'dart:math';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_auth/firebase_auth.dart';

import '../../../core/errors/app_exception.dart';
import '../../../core/firebase/callable_client.dart';
import '../../../core/permissions/app_permissions.dart';
import '../domain/invitation.dart';
import '../domain/membership.dart';
import '../domain/org_member.dart';
import '../domain/organization.dart';

/// Organisation data access. Creating an organisation is one atomic Firestore
/// batch (organisation + owner member + membership mirror + activity entry),
/// guarded by Security Rules, so it works without Cloud Functions.
/// Other membership and invitation changes go through trusted Cloud Functions;
/// reads come straight from Firestore (guarded by rules).
class OrganizationRepository {
  OrganizationRepository(this._db, this._callable, [this._auth]);

  final FirebaseFirestore _db;
  final CallableClient _callable;
  final FirebaseAuth? _auth;
  final Random _random = Random.secure();

  CollectionReference<Map<String, dynamic>> get _orgs =>
      _db.collection('organizations');

  Stream<List<Membership>> watchMemberships(String uid) => _db
      .collection('users')
      .doc(uid)
      .collection('memberships')
      .snapshots()
      .map(
        (s) =>
            s.docs.map((d) => Membership.fromMap(d.id, d.data())).toList()
              ..sort(
                (a, b) => a.organizationName.toLowerCase().compareTo(
                  b.organizationName.toLowerCase(),
                ),
              ),
      );

  Stream<Organization?> watchOrganization(String orgId) => _orgs
      .doc(orgId)
      .snapshots()
      .map((s) => s.exists ? Organization.fromMap(s.id, s.data()!) : null);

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
      .map(
        (s) => s.docs
            .map((d) => Invitation.fromMap(d.id, d.data()))
            .where((i) => i.isPending)
            .toList(),
      );

  Future<String> createOrganization({
    required String name,
    String industry = '',
    String website = '',
    String phone = '',
    String address = '',
    String description = '',
  }) async {
    final user = (_auth ?? FirebaseAuth.instance).currentUser;
    if (user == null) throw const AppException('Please sign in again.');
    final trimmedName = name.trim();
    if (trimmedName.isEmpty) {
      throw const AppException('Organization name is required.');
    }

    final email = (user.email ?? '').toLowerCase();
    var displayName = user.displayName ?? '';
    try {
      final profile = await _db.collection('users').doc(user.uid).get();
      final stored = profile.data()?['name'];
      if (stored is String && stored.trim().isNotEmpty) {
        displayName = stored.trim();
      }
    } catch (_) {
      // Fall back to the Auth display name.
    }
    if (displayName.isEmpty) {
      displayName = email.split('@').first;
    }

    final orgRef = _orgs.doc();
    final now = FieldValue.serverTimestamp();
    final batch = _db.batch();
    batch.set(orgRef, {
      'name': trimmedName,
      'slug': '${_slugify(trimmedName)}-${_randomHex(6)}',
      'ownerId': user.uid,
      'logoUrl': null,
      'plan': 'free',
      'status': 'active',
      'settings': <String, dynamic>{},
      'usageLimits': {'maxMembers': 25, 'maxLeads': 5000},
      'rolePermissions': {
        for (final role in OrgRole.values)
          if (role != OrgRole.owner) role.key: role.defaultPermissions,
      },
      'memberCount': 1,
      'industry': industry.trim(),
      'website': website.trim(),
      'phone': phone.trim(),
      'address': address.trim(),
      'description': description.trim(),
      'createdAt': now,
      'updatedAt': now,
      'updatedBy': user.uid,
    });
    batch.set(orgRef.collection('members').doc(user.uid), {
      'userId': user.uid,
      'name': displayName,
      'email': email,
      'role': 'owner',
      'permissions': AppPermission.all,
      'status': 'active',
      'invitedBy': null,
      'joinedAt': now,
      'updatedAt': now,
    });
    batch.set(
      _db
          .collection('users')
          .doc(user.uid)
          .collection('memberships')
          .doc(orgRef.id),
      {
        'organizationId': orgRef.id,
        'organizationName': trimmedName,
        'role': 'owner',
        'status': 'active',
        'joinedAt': now,
      },
    );
    batch.set(orgRef.collection('activityLogs').doc(), {
      'organizationId': orgRef.id,
      'action': 'organization.created',
      'entityType': 'organization',
      'entityId': orgRef.id,
      'leadId': null,
      'projectId': null,
      'actorId': user.uid,
      'actorName': displayName,
      'summary': '$displayName created the organization',
      'createdAt': now,
    });
    await batch.commit();
    return orgRef.id;
  }

  String _slugify(String name) {
    final slug = name
        .toLowerCase()
        .replaceAll(RegExp(r'[^a-z0-9]+'), '-')
        .replaceAll(RegExp(r'^-+|-+$'), '');
    if (slug.isEmpty) {
      return 'org';
    }
    return slug.length > 60 ? slug.substring(0, 60) : slug;
  }

  String _randomHex(int length) => List.generate(
    length,
    (_) => _random.nextInt(16).toRadixString(16),
  ).join();

  /// Direct update — Security Rules require `organization.manage` and only
  /// allow profile fields to change. The caller's own membership mirror is
  /// renamed in the same batch (without Cloud Functions nothing else would
  /// propagate the new name to the organisation switcher).
  Future<void> updateProfile({
    required String orgId,
    required String uid,
    required String name,
    required String industry,
    required String website,
    required String phone,
    required String address,
    required String description,
  }) async {
    final batch = _db.batch();
    batch.update(_orgs.doc(orgId), {
      'name': name.trim(),
      'industry': industry.trim(),
      'website': website.trim(),
      'phone': phone.trim(),
      'address': address.trim(),
      'description': description.trim(),
      'updatedAt': FieldValue.serverTimestamp(),
      'updatedBy': uid,
    });
    batch.update(
      _db.collection('users').doc(uid).collection('memberships').doc(orgId),
      {'organizationName': name.trim()},
    );
    await batch.commit();
  }

  Future<void> acceptInvitation(Invitation invitation) =>
      _callable.call('acceptInvitation', {
        'organizationId': invitation.organizationId,
        'invitationId': invitation.id,
      });

  Future<void> declineInvitation(Invitation invitation) =>
      _callable.call('declineInvitation', {
        'organizationId': invitation.organizationId,
        'invitationId': invitation.id,
      });
}
