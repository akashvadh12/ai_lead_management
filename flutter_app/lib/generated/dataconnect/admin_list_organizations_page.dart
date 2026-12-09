part of 'default.dart';

class AdminListOrganizationsPageVariablesBuilder {
  int limit;
  int offset;

  final FirebaseDataConnect _dataConnect;
  AdminListOrganizationsPageVariablesBuilder(this._dataConnect, {required  this.limit,required  this.offset,});
  Deserializer<AdminListOrganizationsPageData> dataDeserializer = (dynamic json)  => AdminListOrganizationsPageData.fromJson(jsonDecode(json));
  Serializer<AdminListOrganizationsPageVariables> varsSerializer = (AdminListOrganizationsPageVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<AdminListOrganizationsPageData, AdminListOrganizationsPageVariables>> execute() {
    return ref().execute();
  }

  QueryRef<AdminListOrganizationsPageData, AdminListOrganizationsPageVariables> ref() {
    AdminListOrganizationsPageVariables vars= AdminListOrganizationsPageVariables(limit: limit,offset: offset,);
    return _dataConnect.query("AdminListOrganizationsPage", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminListOrganizationsPageOrganizations {
  final String id;
  final String name;
  final String slug;
  final String ownerId;
  final String plan;
  final String status;
  final String industry;
  final String website;
  final String phone;
  final String address;
  final String description;
  final int maxMembers;
  final int maxLeads;
  final int memberCount;
  final String rolePermissionsJson;
  final Timestamp createdAt;
  final Timestamp updatedAt;
  AdminListOrganizationsPageOrganizations.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  name = nativeFromJson<String>(json['name']),
  slug = nativeFromJson<String>(json['slug']),
  ownerId = nativeFromJson<String>(json['ownerId']),
  plan = nativeFromJson<String>(json['plan']),
  status = nativeFromJson<String>(json['status']),
  industry = nativeFromJson<String>(json['industry']),
  website = nativeFromJson<String>(json['website']),
  phone = nativeFromJson<String>(json['phone']),
  address = nativeFromJson<String>(json['address']),
  description = nativeFromJson<String>(json['description']),
  maxMembers = nativeFromJson<int>(json['maxMembers']),
  maxLeads = nativeFromJson<int>(json['maxLeads']),
  memberCount = nativeFromJson<int>(json['memberCount']),
  rolePermissionsJson = nativeFromJson<String>(json['rolePermissionsJson']),
  createdAt = Timestamp.fromJson(json['createdAt']),
  updatedAt = Timestamp.fromJson(json['updatedAt']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminListOrganizationsPageOrganizations otherTyped = other as AdminListOrganizationsPageOrganizations;
    return id == otherTyped.id && 
    name == otherTyped.name && 
    slug == otherTyped.slug && 
    ownerId == otherTyped.ownerId && 
    plan == otherTyped.plan && 
    status == otherTyped.status && 
    industry == otherTyped.industry && 
    website == otherTyped.website && 
    phone == otherTyped.phone && 
    address == otherTyped.address && 
    description == otherTyped.description && 
    maxMembers == otherTyped.maxMembers && 
    maxLeads == otherTyped.maxLeads && 
    memberCount == otherTyped.memberCount && 
    rolePermissionsJson == otherTyped.rolePermissionsJson && 
    createdAt == otherTyped.createdAt && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, name.hashCode, slug.hashCode, ownerId.hashCode, plan.hashCode, status.hashCode, industry.hashCode, website.hashCode, phone.hashCode, address.hashCode, description.hashCode, maxMembers.hashCode, maxLeads.hashCode, memberCount.hashCode, rolePermissionsJson.hashCode, createdAt.hashCode, updatedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['name'] = nativeToJson<String>(name);
    json['slug'] = nativeToJson<String>(slug);
    json['ownerId'] = nativeToJson<String>(ownerId);
    json['plan'] = nativeToJson<String>(plan);
    json['status'] = nativeToJson<String>(status);
    json['industry'] = nativeToJson<String>(industry);
    json['website'] = nativeToJson<String>(website);
    json['phone'] = nativeToJson<String>(phone);
    json['address'] = nativeToJson<String>(address);
    json['description'] = nativeToJson<String>(description);
    json['maxMembers'] = nativeToJson<int>(maxMembers);
    json['maxLeads'] = nativeToJson<int>(maxLeads);
    json['memberCount'] = nativeToJson<int>(memberCount);
    json['rolePermissionsJson'] = nativeToJson<String>(rolePermissionsJson);
    json['createdAt'] = createdAt.toJson();
    json['updatedAt'] = updatedAt.toJson();
    return json;
  }

  AdminListOrganizationsPageOrganizations({
    required this.id,
    required this.name,
    required this.slug,
    required this.ownerId,
    required this.plan,
    required this.status,
    required this.industry,
    required this.website,
    required this.phone,
    required this.address,
    required this.description,
    required this.maxMembers,
    required this.maxLeads,
    required this.memberCount,
    required this.rolePermissionsJson,
    required this.createdAt,
    required this.updatedAt,
  });
}

@immutable
class AdminListOrganizationsPageData {
  final List<AdminListOrganizationsPageOrganizations> organizations;
  AdminListOrganizationsPageData.fromJson(dynamic json):
  
  organizations = (json['organizations'] as List<dynamic>)
        .map((e) => AdminListOrganizationsPageOrganizations.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminListOrganizationsPageData otherTyped = other as AdminListOrganizationsPageData;
    return organizations == otherTyped.organizations;
    
  }
  @override
  int get hashCode => organizations.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizations'] = organizations.map((e) => e.toJson()).toList();
    return json;
  }

  AdminListOrganizationsPageData({
    required this.organizations,
  });
}

@immutable
class AdminListOrganizationsPageVariables {
  final int limit;
  final int offset;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminListOrganizationsPageVariables.fromJson(Map<String, dynamic> json):
  
  limit = nativeFromJson<int>(json['limit']),
  offset = nativeFromJson<int>(json['offset']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminListOrganizationsPageVariables otherTyped = other as AdminListOrganizationsPageVariables;
    return limit == otherTyped.limit && 
    offset == otherTyped.offset;
    
  }
  @override
  int get hashCode => Object.hashAll([limit.hashCode, offset.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['limit'] = nativeToJson<int>(limit);
    json['offset'] = nativeToJson<int>(offset);
    return json;
  }

  AdminListOrganizationsPageVariables({
    required this.limit,
    required this.offset,
  });
}

