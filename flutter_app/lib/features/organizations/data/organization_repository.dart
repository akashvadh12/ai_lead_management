import '../../../core/errors/app_exception.dart';
import '../../../core/firebase/callable_client.dart';
import '../../../core/permissions/app_permissions.dart';
import '../../../core/utils/firestore_utils.dart';
import '../../../generated/dataconnect/default.dart';
import '../domain/invitation.dart';
import '../domain/membership.dart';
import '../domain/org_member.dart';
import '../domain/organization.dart';

/// Organization data access backed by Firebase SQL Connect + Cloud Functions.
class OrganizationRepository {
  OrganizationRepository(this._callable, [DefaultConnector? connector]) : _connector = connector;

  final CallableClient _callable;
  final DefaultConnector? _connector;

  DefaultConnector get _dc => _connector ?? DefaultConnector.instance;

  Stream<List<Membership>> watchMemberships(String uid) => watchSql<List<Membership>>(() async {
        final res = await _dc.listMyMemberships().execute();
        final list = res.data.organizationMembers
            .map(
              (m) => Membership(
                organizationId: m.organization.id,
                organizationName: m.organization.name,
                role: OrgRole.fromKey(m.role),
                status: m.status,
                joinedAt: m.joinedAt.toDateTime(),
              ),
            )
            .toList()
          ..sort((a, b) => a.organizationName.toLowerCase().compareTo(b.organizationName.toLowerCase()));
        return list;
      }, const ['organizations', 'team']);

  Stream<Organization?> watchOrganization(String orgId) => watchSql<Organization?>(() async {
        final res = await _dc.getOrganization(id: orgId).execute();
        final o = res.data.organization;
        if (o == null) return null;
        final rawRoleMap = decodeJsonMap(o.rolePermissionsJson);
        final rolePerms = <String, List<String>>{};
        rawRoleMap.forEach((key, value) {
          rolePerms[key] = asStringList(value);
        });
        return Organization(
          id: o.id,
          name: o.name,
          slug: o.slug,
          ownerId: o.ownerId,
          description: o.description,
          industry: o.industry,
          website: o.website,
          phone: o.phone,
          address: o.address,
          logoUrl: o.logoUrl,
          plan: o.plan,
          status: o.status,
          memberCount: o.memberCount,
          maxMembers: o.maxMembers,
          rolePermissions: rolePerms,
          createdAt: o.createdAt.toDateTime(),
          updatedAt: o.updatedAt.toDateTime(),
        );
      }, const ['organizations']);

  Stream<OrgMember?> watchMember(String orgId, String uid) => watchSql<OrgMember?>(() async {
        final res = await _dc.getMyOrgMember(organizationId: orgId).execute();
        final m = res.data.organizationMember;
        if (m == null) return null;
        return OrgMember(
          userId: m.userUid,
          name: m.name,
          email: m.email,
          role: OrgRole.fromKey(m.role),
          permissions: decodeStringList(m.permissionsJson),
          status: m.status,
          invitedBy: m.invitedBy,
          joinedAt: m.joinedAt.toDateTime(),
        );
      }, const ['organizations', 'team']);

  Stream<List<Invitation>> watchMyInvitations(String email) => watchSql<List<Invitation>>(() async {
        final res = await _dc.listMyPendingInvitations().execute();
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
    final res = await _callable.call('createOrganization', {
      'name': trimmedName,
      'industry': industry.trim(),
      'website': website.trim(),
      'phone': phone.trim(),
      'address': address.trim(),
      'description': description.trim(),
    });
    SqlSyncBus.instance.notify('organizations');
    SqlSyncBus.instance.notify('profile');
    return (res['organizationId'] as String?) ?? '';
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
    await _dc
        .updateOrganizationProfile(
          id: orgId,
          name: name.trim(),
          industry: industry.trim(),
          website: website.trim(),
          phone: phone.trim(),
          address: address.trim(),
          description: description.trim(),
        )
        .execute();
    SqlSyncBus.instance.notify('organizations');
  }

  Future<void> acceptInvitation(Invitation invitation) async {
    await _callable.call('acceptInvitation', {
      'organizationId': invitation.organizationId,
      'invitationId': invitation.id,
    });
    SqlSyncBus.instance.notify('organizations');
    SqlSyncBus.instance.notify('team');
    SqlSyncBus.instance.notify('profile');
  }

  Future<void> declineInvitation(Invitation invitation) async {
    await _callable.call('declineInvitation', {
      'organizationId': invitation.organizationId,
      'invitationId': invitation.id,
    });
    SqlSyncBus.instance.notify('organizations');
  }
}
