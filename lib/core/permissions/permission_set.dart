import 'app_permissions.dart';

/// Immutable view of the current member's effective permissions, used only to
/// show/hide UI. The server re-checks every operation.
class PermissionSet {
  const PermissionSet({required this.role, required Set<String> permissions, required this.isActive})
      // ignore: prefer_initializing_formals
      : _permissions = permissions;

  factory PermissionSet.fromMember({
    required String? role,
    required Iterable<dynamic>? permissions,
    required String? status,
  }) {
    return PermissionSet(
      role: OrgRole.fromKey(role),
      permissions: (permissions ?? const []).whereType<String>().toSet(),
      isActive: status == 'active',
    );
  }

  static const none = PermissionSet(role: OrgRole.viewer, permissions: {}, isActive: false);

  final OrgRole role;
  final Set<String> _permissions;
  final bool isActive;

  Set<String> get permissions => Set.unmodifiable(_permissions);

  bool can(String permission) => isActive && _permissions.contains(permission);

  bool canAny(Iterable<String> permissions) => permissions.any(can);

  /// Whether this member may assign [target] to someone (invite or change role).
  bool canAssignRole(OrgRole target) =>
      isActive && target != OrgRole.owner && target.rank > role.rank;

  /// Whether this member may manage (change role / status / remove) a member
  /// currently holding [targetRole]. Mirrors `canManageMember` in functions.
  bool canManageMemberWithRole(OrgRole targetRole) =>
      can(AppPermission.membersManage) && targetRole != OrgRole.owner && targetRole.rank > role.rank;

  /// Roles this member may grant.
  List<OrgRole> get assignableRoles => OrgRole.values.where(canAssignRole).toList();
}
