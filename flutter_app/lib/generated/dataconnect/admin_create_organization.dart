part of 'default.dart';

class AdminCreateOrganizationVariablesBuilder {
  String name;
  String slug;
  String ownerId;
  String plan;
  String status;
  String industry;
  String website;
  String phone;
  String address;
  String description;
  int maxMembers;
  int maxLeads;
  String rolePermissionsJson;
  String updatedBy;

  final FirebaseDataConnect _dataConnect;
  AdminCreateOrganizationVariablesBuilder(this._dataConnect, {required  this.name,required  this.slug,required  this.ownerId,required  this.plan,required  this.status,required  this.industry,required  this.website,required  this.phone,required  this.address,required  this.description,required  this.maxMembers,required  this.maxLeads,required  this.rolePermissionsJson,required  this.updatedBy,});
  Deserializer<AdminCreateOrganizationData> dataDeserializer = (dynamic json)  => AdminCreateOrganizationData.fromJson(jsonDecode(json));
  Serializer<AdminCreateOrganizationVariables> varsSerializer = (AdminCreateOrganizationVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminCreateOrganizationData, AdminCreateOrganizationVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminCreateOrganizationData, AdminCreateOrganizationVariables> ref() {
    AdminCreateOrganizationVariables vars= AdminCreateOrganizationVariables(name: name,slug: slug,ownerId: ownerId,plan: plan,status: status,industry: industry,website: website,phone: phone,address: address,description: description,maxMembers: maxMembers,maxLeads: maxLeads,rolePermissionsJson: rolePermissionsJson,updatedBy: updatedBy,);
    return _dataConnect.mutation("AdminCreateOrganization", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminCreateOrganizationOrganizationInsert {
  final String id;
  AdminCreateOrganizationOrganizationInsert.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminCreateOrganizationOrganizationInsert otherTyped = other as AdminCreateOrganizationOrganizationInsert;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  AdminCreateOrganizationOrganizationInsert({
    required this.id,
  });
}

@immutable
class AdminCreateOrganizationData {
  final AdminCreateOrganizationOrganizationInsert organization_insert;
  AdminCreateOrganizationData.fromJson(dynamic json):
  
  organization_insert = AdminCreateOrganizationOrganizationInsert.fromJson(json['organization_insert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminCreateOrganizationData otherTyped = other as AdminCreateOrganizationData;
    return organization_insert == otherTyped.organization_insert;
    
  }
  @override
  int get hashCode => organization_insert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organization_insert'] = organization_insert.toJson();
    return json;
  }

  AdminCreateOrganizationData({
    required this.organization_insert,
  });
}

@immutable
class AdminCreateOrganizationVariables {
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
  final String rolePermissionsJson;
  final String updatedBy;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminCreateOrganizationVariables.fromJson(Map<String, dynamic> json):
  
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
  rolePermissionsJson = nativeFromJson<String>(json['rolePermissionsJson']),
  updatedBy = nativeFromJson<String>(json['updatedBy']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminCreateOrganizationVariables otherTyped = other as AdminCreateOrganizationVariables;
    return name == otherTyped.name && 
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
    rolePermissionsJson == otherTyped.rolePermissionsJson && 
    updatedBy == otherTyped.updatedBy;
    
  }
  @override
  int get hashCode => Object.hashAll([name.hashCode, slug.hashCode, ownerId.hashCode, plan.hashCode, status.hashCode, industry.hashCode, website.hashCode, phone.hashCode, address.hashCode, description.hashCode, maxMembers.hashCode, maxLeads.hashCode, rolePermissionsJson.hashCode, updatedBy.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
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
    json['rolePermissionsJson'] = nativeToJson<String>(rolePermissionsJson);
    json['updatedBy'] = nativeToJson<String>(updatedBy);
    return json;
  }

  AdminCreateOrganizationVariables({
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
    required this.rolePermissionsJson,
    required this.updatedBy,
  });
}

