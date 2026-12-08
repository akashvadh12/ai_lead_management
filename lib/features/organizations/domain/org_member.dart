import '../../../core/permissions/app_permissions.dart';
import '../../../core/permissions/permission_set.dart';
import '../../../core/utils/firestore_utils.dart';

/// `organizations/{orgId}/members/{userId}` — written only by Cloud Functions.
class OrgMember {
  const OrgMember({
    required this.userId,
    required this.name,
    required this.email,
    required this.role,
    required this.permissions,
    required this.status,
    this.invitedBy,
    this.joinedAt,
  });

  final String userId;
  final String name;
  final String email;
  final OrgRole role;
  final List<String> permissions;
  final String status;
  final String? invitedBy;
  final DateTime? joinedAt;

  bool get isActive => status == 'active';

  String get displayName => name.isNotEmpty ? name : email;

  PermissionSet get permissionSet =>
      PermissionSet.fromMember(role: role.key, permissions: permissions, status: status);

  factory OrgMember.fromMap(String id, Map<String, dynamic> data) => OrgMember(
        userId: id,
        name: asString(data['name']),
        email: asString(data['email']),
        role: OrgRole.fromKey(asNullableString(data['role'])),
        permissions: asStringList(data['permissions']),
        status: asString(data['status'], 'inactive'),
        invitedBy: asNullableString(data['invitedBy']),
        joinedAt: asDateTime(data['joinedAt']),
      );
}
