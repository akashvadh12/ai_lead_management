import '../../../core/utils/firestore_utils.dart';

/// `organizations/{organizationId}` document.
class Organization {
  const Organization({
    required this.id,
    required this.name,
    required this.slug,
    required this.ownerId,
    this.description = '',
    this.industry = '',
    this.website = '',
    this.phone = '',
    this.address = '',
    this.logoUrl,
    this.plan = 'free',
    this.status = 'active',
    this.memberCount = 0,
    this.maxMembers,
    this.rolePermissions = const {},
    this.createdAt,
    this.updatedAt,
  });

  final String id;
  final String name;
  final String slug;
  final String ownerId;
  final String description;
  final String industry;
  final String website;
  final String phone;
  final String address;
  final String? logoUrl;
  final String plan;
  final String status;
  final int memberCount;
  final int? maxMembers;

  /// Per-role permission overrides configured by the organisation.
  final Map<String, List<String>> rolePermissions;
  final DateTime? createdAt;
  final DateTime? updatedAt;

  factory Organization.fromMap(String id, Map<String, dynamic> data) {
    final rolePerms = <String, List<String>>{};
    final raw = data['rolePermissions'];
    if (raw is Map) {
      raw.forEach((key, value) {
        if (key is String) rolePerms[key] = asStringList(value);
      });
    }
    final limits = data['usageLimits'];
    return Organization(
      id: id,
      name: asString(data['name']),
      slug: asString(data['slug']),
      ownerId: asString(data['ownerId']),
      description: asString(data['description']),
      industry: asString(data['industry']),
      website: asString(data['website']),
      phone: asString(data['phone']),
      address: asString(data['address']),
      logoUrl: asNullableString(data['logoUrl']),
      plan: asString(data['plan'], 'free'),
      status: asString(data['status'], 'active'),
      memberCount: asNum(data['memberCount'])?.toInt() ?? 0,
      maxMembers: limits is Map ? asNum(limits['maxMembers'])?.toInt() : null,
      rolePermissions: rolePerms,
      createdAt: asDateTime(data['createdAt']),
      updatedAt: asDateTime(data['updatedAt']),
    );
  }
}
