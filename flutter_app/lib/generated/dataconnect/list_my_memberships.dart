part of 'default.dart';

class ListMyMembershipsVariablesBuilder {
  
  final FirebaseDataConnect _dataConnect;
  ListMyMembershipsVariablesBuilder(this._dataConnect, );
  Deserializer<ListMyMembershipsData> dataDeserializer = (dynamic json)  => ListMyMembershipsData.fromJson(jsonDecode(json));
  
  Future<QueryResult<ListMyMembershipsData, void>> execute() {
    return ref().execute();
  }

  QueryRef<ListMyMembershipsData, void> ref() {
    
    return _dataConnect.query("ListMyMemberships", dataDeserializer, emptySerializer, null);
  }
}

@immutable
class ListMyMembershipsOrganizationMembers {
  final ListMyMembershipsOrganizationMembersOrganization organization;
  final String role;
  final String permissionsJson;
  final String status;
  final Timestamp joinedAt;
  ListMyMembershipsOrganizationMembers.fromJson(dynamic json):
  
  organization = ListMyMembershipsOrganizationMembersOrganization.fromJson(json['organization']),
  role = nativeFromJson<String>(json['role']),
  permissionsJson = nativeFromJson<String>(json['permissionsJson']),
  status = nativeFromJson<String>(json['status']),
  joinedAt = Timestamp.fromJson(json['joinedAt']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListMyMembershipsOrganizationMembers otherTyped = other as ListMyMembershipsOrganizationMembers;
    return organization == otherTyped.organization && 
    role == otherTyped.role && 
    permissionsJson == otherTyped.permissionsJson && 
    status == otherTyped.status && 
    joinedAt == otherTyped.joinedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([organization.hashCode, role.hashCode, permissionsJson.hashCode, status.hashCode, joinedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organization'] = organization.toJson();
    json['role'] = nativeToJson<String>(role);
    json['permissionsJson'] = nativeToJson<String>(permissionsJson);
    json['status'] = nativeToJson<String>(status);
    json['joinedAt'] = joinedAt.toJson();
    return json;
  }

  ListMyMembershipsOrganizationMembers({
    required this.organization,
    required this.role,
    required this.permissionsJson,
    required this.status,
    required this.joinedAt,
  });
}

@immutable
class ListMyMembershipsOrganizationMembersOrganization {
  final String id;
  final String name;
  final String slug;
  final String plan;
  final String status;
  final String industry;
  final String website;
  final String phone;
  final String address;
  final String description;
  final String ownerId;
  final int maxMembers;
  final int maxLeads;
  final int memberCount;
  final String rolePermissionsJson;
  ListMyMembershipsOrganizationMembersOrganization.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  name = nativeFromJson<String>(json['name']),
  slug = nativeFromJson<String>(json['slug']),
  plan = nativeFromJson<String>(json['plan']),
  status = nativeFromJson<String>(json['status']),
  industry = nativeFromJson<String>(json['industry']),
  website = nativeFromJson<String>(json['website']),
  phone = nativeFromJson<String>(json['phone']),
  address = nativeFromJson<String>(json['address']),
  description = nativeFromJson<String>(json['description']),
  ownerId = nativeFromJson<String>(json['ownerId']),
  maxMembers = nativeFromJson<int>(json['maxMembers']),
  maxLeads = nativeFromJson<int>(json['maxLeads']),
  memberCount = nativeFromJson<int>(json['memberCount']),
  rolePermissionsJson = nativeFromJson<String>(json['rolePermissionsJson']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListMyMembershipsOrganizationMembersOrganization otherTyped = other as ListMyMembershipsOrganizationMembersOrganization;
    return id == otherTyped.id && 
    name == otherTyped.name && 
    slug == otherTyped.slug && 
    plan == otherTyped.plan && 
    status == otherTyped.status && 
    industry == otherTyped.industry && 
    website == otherTyped.website && 
    phone == otherTyped.phone && 
    address == otherTyped.address && 
    description == otherTyped.description && 
    ownerId == otherTyped.ownerId && 
    maxMembers == otherTyped.maxMembers && 
    maxLeads == otherTyped.maxLeads && 
    memberCount == otherTyped.memberCount && 
    rolePermissionsJson == otherTyped.rolePermissionsJson;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, name.hashCode, slug.hashCode, plan.hashCode, status.hashCode, industry.hashCode, website.hashCode, phone.hashCode, address.hashCode, description.hashCode, ownerId.hashCode, maxMembers.hashCode, maxLeads.hashCode, memberCount.hashCode, rolePermissionsJson.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['name'] = nativeToJson<String>(name);
    json['slug'] = nativeToJson<String>(slug);
    json['plan'] = nativeToJson<String>(plan);
    json['status'] = nativeToJson<String>(status);
    json['industry'] = nativeToJson<String>(industry);
    json['website'] = nativeToJson<String>(website);
    json['phone'] = nativeToJson<String>(phone);
    json['address'] = nativeToJson<String>(address);
    json['description'] = nativeToJson<String>(description);
    json['ownerId'] = nativeToJson<String>(ownerId);
    json['maxMembers'] = nativeToJson<int>(maxMembers);
    json['maxLeads'] = nativeToJson<int>(maxLeads);
    json['memberCount'] = nativeToJson<int>(memberCount);
    json['rolePermissionsJson'] = nativeToJson<String>(rolePermissionsJson);
    return json;
  }

  ListMyMembershipsOrganizationMembersOrganization({
    required this.id,
    required this.name,
    required this.slug,
    required this.plan,
    required this.status,
    required this.industry,
    required this.website,
    required this.phone,
    required this.address,
    required this.description,
    required this.ownerId,
    required this.maxMembers,
    required this.maxLeads,
    required this.memberCount,
    required this.rolePermissionsJson,
  });
}

@immutable
class ListMyMembershipsData {
  final List<ListMyMembershipsOrganizationMembers> organizationMembers;
  ListMyMembershipsData.fromJson(dynamic json):
  
  organizationMembers = (json['organizationMembers'] as List<dynamic>)
        .map((e) => ListMyMembershipsOrganizationMembers.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListMyMembershipsData otherTyped = other as ListMyMembershipsData;
    return organizationMembers == otherTyped.organizationMembers;
    
  }
  @override
  int get hashCode => organizationMembers.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationMembers'] = organizationMembers.map((e) => e.toJson()).toList();
    return json;
  }

  ListMyMembershipsData({
    required this.organizationMembers,
  });
}

