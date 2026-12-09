import '../../../core/errors/app_exception.dart';
import '../../../core/network/api_client.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/utils/firestore_utils.dart';
import '../domain/invitation.dart';
import '../domain/membership.dart';
import '../domain/org_member.dart';
import '../domain/organization.dart';

/// Organization data access via `/api/v1`.
class OrganizationRepository {
  OrganizationRepository(this._api);

  final ApiClient _api;

  Organization _orgFromMap(Map<String, dynamic> o) {
    final rawRoleMap = o['rolePermissions'] is Map
        ? Map<String, dynamic>.from(o['rolePermissions'] as Map)
        : decodeJsonMap(o['rolePermissionsJson'] as String?);
    final rolePerms = <String, List<String>>{};
    rawRoleMap.forEach((key, value) {
      rolePerms[key] = asStringList(value);
    });
    return Organization(
      id: asString(o['id']),
      name: asString(o['name']),
      slug: asString(o['slug']),
      ownerId: asString(o['ownerId']),
      description: asString(o['description']),
      industry: asString(o['industry']),
      website: asString(o['website']),
      phone: asString(o['phone']),
      address: asString(o['address']),
      logoUrl: asNullableString(o['logoUrl']),
      plan: asString(o['plan'], 'free'),
      status: asString(o['status'], 'active'),
      memberCount: (o['memberCount'] as num?)?.toInt() ?? 0,
      maxMembers: (o['maxMembers'] as num?)?.toInt() ?? 25,
      rolePermissions: rolePerms,
      createdAt: asDateTime(o['createdAt']),
      updatedAt: asDateTime(o['updatedAt']),
    );
  }

  Stream<List<Membership>> watchMemberships(String uid) => watchSql<List<Membership>>(() async {
        final data = await _api.get('/me');
        final list = (data['memberships'] as List? ?? const [])
            .whereType<Map>()
            .map((m) {
              final map = Map<String, dynamic>.from(m);
              return Membership(
                organizationId: asString(map['organizationId']),
                organizationName: asString(map['organizationName']),
                role: OrgRole.fromKey(asString(map['role'])),
                status: asString(map['status'], 'active'),
                joinedAt: asDateTime(map['joinedAt']),
              );
            })
            .toList()
          ..sort((a, b) => a.organizationName.toLowerCase().compareTo(b.organizationName.toLowerCase()));
        return list;
      }, const ['organizations', 'team']);

  Stream<Organization?> watchOrganization(String orgId) => watchSql<Organization?>(() async {
        final data = await _api.get('/organizations/$orgId');
        return _orgFromMap(data);
      }, const ['organizations']);

  Stream<OrgMember?> watchMember(String orgId, String uid) => watchSql<OrgMember?>(() async {
        final data = await _api.get('/organizations/$orgId');
        final membership = data['membership'];
        if (membership is! Map) return null;
        final m = Map<String, dynamic>.from(membership);
        return OrgMember(
          userId: uid,
          name: '',
          email: '',
          role: OrgRole.fromKey(asString(m['role'])),
          permissions: asStringList(m['permissions']),
          status: asString(m['status'], 'active'),
          invitedBy: null,
          joinedAt: null,
        );
      }, const ['organizations', 'team']);

  Stream<List<Invitation>> watchMyInvitations(String email) => watchSql<List<Invitation>>(() async {
        final data = await _api.get('/me');
        return (data['pendingInvitations'] as List? ?? const [])
            .whereType<Map>()
            .map((i) {
              final map = Map<String, dynamic>.from(i);
              return Invitation(
                id: asString(map['id']),
                organizationId: asString(map['organizationId']),
                organizationName: asString(map['organizationName']),
                email: asString(map['email']),
                role: OrgRole.fromKey(asString(map['role'])),
                status: asString(map['status'], 'pending'),
                invitedByName: asString(map['invitedByName']),
                createdAt: asDateTime(map['createdAt']),
                expiresAt: asDateTime(map['expiresAt']),
              );
            })
            .where((i) => i.isPending)
            .toList();
      }, const ['organizations', 'team']);

  Future<String> createOrganization({
    required String name,
    String industry = '',
    String website = '',
    String phone = '',
    String address = '',
    String description = '',
  }) async {
    final trimmedName = name.trim();
    if (trimmedName.isEmpty) {
      throw const AppException('Organization name is required.');
    }
    final res = await _api.post('/organizations', {
      'name': trimmedName,
      'industry': industry.trim(),
      'website': website.trim(),
      'phone': phone.trim(),
      'address': address.trim(),
      'description': description.trim(),
    });
    SqlSyncBus.instance.notify('organizations');
    SqlSyncBus.instance.notify('profile');
    return asString(res['id']);
  }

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
    await _api.patch('/organizations/$orgId', {
      'name': name.trim(),
      'industry': industry.trim(),
      'website': website.trim(),
      'phone': phone.trim(),
      'address': address.trim(),
      'description': description.trim(),
    });
    SqlSyncBus.instance.notify('organizations');
  }

  Future<void> acceptInvitation(Invitation invitation) async {
    await _api.post('/invitations/${invitation.id}/accept');
    SqlSyncBus.instance.notify('organizations');
    SqlSyncBus.instance.notify('team');
    SqlSyncBus.instance.notify('profile');
  }

  Future<void> declineInvitation(Invitation invitation) async {
    await _api.post('/invitations/${invitation.id}/decline');
    SqlSyncBus.instance.notify('organizations');
  }
}
