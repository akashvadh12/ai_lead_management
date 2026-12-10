import '../../../core/permissions/app_permissions.dart';
import '../../../core/utils/firestore_utils.dart';

/// `organizations/{orgId}/invitations/{invitationId}` — written only by functions.
class Invitation {
  const Invitation({
    required this.id,
    required this.organizationId,
    required this.organizationName,
    required this.email,
    required this.role,
    required this.status,
    this.invitedByName = '',
    this.createdAt,
    this.expiresAt,
  });

  final String id;
  final String organizationId;
  final String organizationName;
  final String email;
  final OrgRole role;
  final String status;
  final String invitedByName;
  final DateTime? createdAt;
  final DateTime? expiresAt;

  bool isExpired([DateTime? now]) =>
      expiresAt != null && expiresAt!.isBefore(now ?? DateTime.now());

  bool get isPending => status == 'pending' && !isExpired();

  factory Invitation.fromMap(String id, Map<String, dynamic> data) =>
      Invitation(
        id: id,
        organizationId: asString(data['organizationId']),
        organizationName: asString(data['organizationName'], 'Organization'),
        email: asString(data['email']),
        role: OrgRole.fromKey(asNullableString(data['role'])),
        status: asString(data['status'], 'pending'),
        invitedByName: asString(data['invitedByName']),
        createdAt: asDateTime(data['createdAt']),
        expiresAt: asDateTime(data['expiresAt']),
      );
}
