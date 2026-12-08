import '../../../core/permissions/app_permissions.dart';
import '../../../core/utils/firestore_utils.dart';

/// `users/{uid}/memberships/{organizationId}` — a server-maintained mirror that
/// lets a user list the organisations they belong to.
class Membership {
  const Membership({
    required this.organizationId,
    required this.organizationName,
    required this.role,
    required this.status,
    this.joinedAt,
  });

  final String organizationId;
  final String organizationName;
  final OrgRole role;
  final String status;
  final DateTime? joinedAt;

  bool get isActive => status == 'active';

  factory Membership.fromMap(String id, Map<String, dynamic> data) =>
      Membership(
        organizationId: id,
        organizationName: asString(data['organizationName'], 'Organization'),
        role: OrgRole.fromKey(asNullableString(data['role'])),
        status: asString(data['status'], 'active'),
        joinedAt: asDateTime(data['joinedAt']),
      );
}
