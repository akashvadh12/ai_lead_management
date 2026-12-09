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
  final String ownerId;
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
  final int memberCount;
  final String rolePermissionsJson;
  final Timestamp createdAt;
  final String updatedBy;
  final Timestamp updatedAt;
  GetOrganizationOrganization.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  name = nativeFromJson<String>(json['name']),
  slug = nativeFromJson<String>(json['slug']),
  ownerId = nativeFromJson<String>(json['ownerId']),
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
  memberCount = nativeFromJson<int>(json['memberCount']),
  rolePermissionsJson = nativeFromJson<String>(json['rolePermissionsJson']),
  createdAt = Timestamp.fromJson(json['createdAt']),
  updatedBy = nativeFromJson<String>(json['updatedBy']),
  updatedAt = Timestamp.fromJson(json['updatedAt']);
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
    ownerId == otherTyped.ownerId && 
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
    memberCount == otherTyped.memberCount && 
    rolePermissionsJson == otherTyped.rolePermissionsJson && 
    createdAt == otherTyped.createdAt && 
    updatedBy == otherTyped.updatedBy && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, name.hashCode, slug.hashCode, ownerId.hashCode, logoUrl.hashCode, plan.hashCode, status.hashCode, industry.hashCode, website.hashCode, phone.hashCode, address.hashCode, description.hashCode, maxMembers.hashCode, maxLeads.hashCode, memberCount.hashCode, rolePermissionsJson.hashCode, createdAt.hashCode, updatedBy.hashCode, updatedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['name'] = nativeToJson<String>(name);
    json['slug'] = nativeToJson<String>(slug);
    json['ownerId'] = nativeToJson<String>(ownerId);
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
    json['memberCount'] = nativeToJson<int>(memberCount);
    json['rolePermissionsJson'] = nativeToJson<String>(rolePermissionsJson);
    json['createdAt'] = createdAt.toJson();
    json['updatedBy'] = nativeToJson<String>(updatedBy);
    json['updatedAt'] = updatedAt.toJson();
    return json;
  }

  GetOrganizationOrganization({
    required this.id,
    required this.name,
    required this.slug,
    required this.ownerId,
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
    required this.memberCount,
    required this.rolePermissionsJson,
    required this.createdAt,
    required this.updatedBy,
    required this.updatedAt,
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

