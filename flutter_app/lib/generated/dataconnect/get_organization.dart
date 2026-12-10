part of 'default.dart';

class GetOrganizationVariablesBuilder {
  String id;

  final FirebaseDataConnect _dataConnect;
  GetOrganizationVariablesBuilder(this._dataConnect, {required  this.id,});
  Deserializer<GetOrganizationData> dataDeserializer = (dynamic json)  => GetOrganizationData.fromJson(jsonDecode(json));
  Serializer<GetOrganizationVariables> varsSerializer = (GetOrganizationVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<GetOrganizationData, GetOrganizationVariables>> execute() {
    return ref().execute();
  }

  QueryRef<GetOrganizationData, GetOrganizationVariables> ref() {
    GetOrganizationVariables vars= GetOrganizationVariables(id: id,);
    return _dataConnect.query("GetOrganization", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class GetOrganizationOrganization {
  final String id;
  final String name;
  final String slug;
  final String ownerUid;
  final GetOrganizationOrganizationOwner owner;
  final String? logoUrl;
  final String plan;
  final String status;
  final String industry;
  final String website;
  final String phone;
  final String address;
  final String description;
  final int maxMembers;
  final int maxLeads;
  final Timestamp createdAt;
  final String? updatedByUid;
  final Timestamp updatedAt;
  final List<GetOrganizationOrganizationOrganizationMembersOnOrganization> organizationMembers_on_organization;
  final List<GetOrganizationOrganizationOrganizationRolePermissionsOnOrganization> organizationRolePermissions_on_organization;
  GetOrganizationOrganization.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  name = nativeFromJson<String>(json['name']),
  slug = nativeFromJson<String>(json['slug']),
  ownerUid = nativeFromJson<String>(json['ownerUid']),
  owner = GetOrganizationOrganizationOwner.fromJson(json['owner']),
  logoUrl = json['logoUrl'] == null ? null : nativeFromJson<String>(json['logoUrl']),
  plan = nativeFromJson<String>(json['plan']),
  status = nativeFromJson<String>(json['status']),
  industry = nativeFromJson<String>(json['industry']),
  website = nativeFromJson<String>(json['website']),
  phone = nativeFromJson<String>(json['phone']),
  address = nativeFromJson<String>(json['address']),
  description = nativeFromJson<String>(json['description']),
  maxMembers = nativeFromJson<int>(json['maxMembers']),
  maxLeads = nativeFromJson<int>(json['maxLeads']),
  createdAt = Timestamp.fromJson(json['createdAt']),
  updatedByUid = json['updatedByUid'] == null ? null : nativeFromJson<String>(json['updatedByUid']),
  updatedAt = Timestamp.fromJson(json['updatedAt']),
  organizationMembers_on_organization = (json['organizationMembers_on_organization'] as List<dynamic>)
        .map((e) => GetOrganizationOrganizationOrganizationMembersOnOrganization.fromJson(e))
        .toList(),
  organizationRolePermissions_on_organization = (json['organizationRolePermissions_on_organization'] as List<dynamic>)
        .map((e) => GetOrganizationOrganizationOrganizationRolePermissionsOnOrganization.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetOrganizationOrganization otherTyped = other as GetOrganizationOrganization;
    return id == otherTyped.id && 
    name == otherTyped.name && 
    slug == otherTyped.slug && 
    ownerUid == otherTyped.ownerUid && 
    owner == otherTyped.owner && 
    logoUrl == otherTyped.logoUrl && 
    plan == otherTyped.plan && 
    status == otherTyped.status && 
    industry == otherTyped.industry && 
    website == otherTyped.website && 
    phone == otherTyped.phone && 
    address == otherTyped.address && 
    description == otherTyped.description && 
    maxMembers == otherTyped.maxMembers && 
    maxLeads == otherTyped.maxLeads && 
    createdAt == otherTyped.createdAt && 
    updatedByUid == otherTyped.updatedByUid && 
    updatedAt == otherTyped.updatedAt && 
    organizationMembers_on_organization == otherTyped.organizationMembers_on_organization && 
    organizationRolePermissions_on_organization == otherTyped.organizationRolePermissions_on_organization;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, name.hashCode, slug.hashCode, ownerUid.hashCode, owner.hashCode, logoUrl.hashCode, plan.hashCode, status.hashCode, industry.hashCode, website.hashCode, phone.hashCode, address.hashCode, description.hashCode, maxMembers.hashCode, maxLeads.hashCode, createdAt.hashCode, updatedByUid.hashCode, updatedAt.hashCode, organizationMembers_on_organization.hashCode, organizationRolePermissions_on_organization.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['name'] = nativeToJson<String>(name);
    json['slug'] = nativeToJson<String>(slug);
    json['ownerUid'] = nativeToJson<String>(ownerUid);
    json['owner'] = owner.toJson();
    if (logoUrl != null) {
      json['logoUrl'] = nativeToJson<String?>(logoUrl);
    }
    json['plan'] = nativeToJson<String>(plan);
    json['status'] = nativeToJson<String>(status);
    json['industry'] = nativeToJson<String>(industry);
    json['website'] = nativeToJson<String>(website);
    json['phone'] = nativeToJson<String>(phone);
    json['address'] = nativeToJson<String>(address);
    json['description'] = nativeToJson<String>(description);
    json['maxMembers'] = nativeToJson<int>(maxMembers);
    json['maxLeads'] = nativeToJson<int>(maxLeads);
    json['createdAt'] = createdAt.toJson();
    if (updatedByUid != null) {
      json['updatedByUid'] = nativeToJson<String?>(updatedByUid);
    }
    json['updatedAt'] = updatedAt.toJson();
    json['organizationMembers_on_organization'] = organizationMembers_on_organization.map((e) => e.toJson()).toList();
    json['organizationRolePermissions_on_organization'] = organizationRolePermissions_on_organization.map((e) => e.toJson()).toList();
    return json;
  }

  GetOrganizationOrganization({
    required this.id,
    required this.name,
    required this.slug,
    required this.ownerUid,
    required this.owner,
    this.logoUrl,
    required this.plan,
    required this.status,
    required this.industry,
    required this.website,
    required this.phone,
    required this.address,
    required this.description,
    required this.maxMembers,
    required this.maxLeads,
    required this.createdAt,
    this.updatedByUid,
    required this.updatedAt,
    required this.organizationMembers_on_organization,
    required this.organizationRolePermissions_on_organization,
  });
}

@immutable
class GetOrganizationOrganizationOwner {
  final String uid;
  final String name;
  final String email;
  GetOrganizationOrganizationOwner.fromJson(dynamic json):
  
  uid = nativeFromJson<String>(json['uid']),
  name = nativeFromJson<String>(json['name']),
  email = nativeFromJson<String>(json['email']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetOrganizationOrganizationOwner otherTyped = other as GetOrganizationOrganizationOwner;
    return uid == otherTyped.uid && 
    name == otherTyped.name && 
    email == otherTyped.email;
    
  }
  @override
  int get hashCode => Object.hashAll([uid.hashCode, name.hashCode, email.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['uid'] = nativeToJson<String>(uid);
    json['name'] = nativeToJson<String>(name);
    json['email'] = nativeToJson<String>(email);
    return json;
  }

  GetOrganizationOrganizationOwner({
    required this.uid,
    required this.name,
    required this.email,
  });
}

@immutable
class GetOrganizationOrganizationOrganizationMembersOnOrganization {
  final String userUid;
  GetOrganizationOrganizationOrganizationMembersOnOrganization.fromJson(dynamic json):
  
  userUid = nativeFromJson<String>(json['userUid']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetOrganizationOrganizationOrganizationMembersOnOrganization otherTyped = other as GetOrganizationOrganizationOrganizationMembersOnOrganization;
    return userUid == otherTyped.userUid;
    
  }
  @override
  int get hashCode => userUid.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['userUid'] = nativeToJson<String>(userUid);
    return json;
  }

  GetOrganizationOrganizationOrganizationMembersOnOrganization({
    required this.userUid,
  });
}

@immutable
class GetOrganizationOrganizationOrganizationRolePermissionsOnOrganization {
  final String role;
  final String permission;
  final bool allowed;
  GetOrganizationOrganizationOrganizationRolePermissionsOnOrganization.fromJson(dynamic json):
  
  role = nativeFromJson<String>(json['role']),
  permission = nativeFromJson<String>(json['permission']),
  allowed = nativeFromJson<bool>(json['allowed']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetOrganizationOrganizationOrganizationRolePermissionsOnOrganization otherTyped = other as GetOrganizationOrganizationOrganizationRolePermissionsOnOrganization;
    return role == otherTyped.role && 
    permission == otherTyped.permission && 
    allowed == otherTyped.allowed;
    
  }
  @override
  int get hashCode => Object.hashAll([role.hashCode, permission.hashCode, allowed.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['role'] = nativeToJson<String>(role);
    json['permission'] = nativeToJson<String>(permission);
    json['allowed'] = nativeToJson<bool>(allowed);
    return json;
  }

  GetOrganizationOrganizationOrganizationRolePermissionsOnOrganization({
    required this.role,
    required this.permission,
    required this.allowed,
  });
}

@immutable
class GetOrganizationData {
  final GetOrganizationOrganization? organization;
  GetOrganizationData.fromJson(dynamic json):
  
  organization = json['organization'] == null ? null : GetOrganizationOrganization.fromJson(json['organization']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetOrganizationData otherTyped = other as GetOrganizationData;
    return organization == otherTyped.organization;
    
  }
  @override
  int get hashCode => organization.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (organization != null) {
      json['organization'] = organization!.toJson();
    }
    return json;
  }

  GetOrganizationData({
    this.organization,
  });
}

@immutable
class GetOrganizationVariables {
  final String id;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  GetOrganizationVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetOrganizationVariables otherTyped = other as GetOrganizationVariables;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  GetOrganizationVariables({
    required this.id,
  });
}

