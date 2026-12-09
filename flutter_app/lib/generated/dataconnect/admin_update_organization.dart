part of 'default.dart';

class AdminUpdateOrganizationVariablesBuilder {
  String id;
  Optional<String> _name = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _plan = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _status = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _industry = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _website = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _phone = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _address = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _description = Optional.optional(nativeFromJson, nativeToJson);
  Optional<int> _maxMembers = Optional.optional(nativeFromJson, nativeToJson);
  Optional<int> _maxLeads = Optional.optional(nativeFromJson, nativeToJson);
  Optional<int> _memberCount = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _rolePermissionsJson = Optional.optional(nativeFromJson, nativeToJson);
  String updatedBy;

  final FirebaseDataConnect _dataConnect;  AdminUpdateOrganizationVariablesBuilder name(String? t) {
   _name.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder plan(String? t) {
   _plan.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder status(String? t) {
   _status.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder industry(String? t) {
   _industry.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder website(String? t) {
   _website.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder phone(String? t) {
   _phone.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder address(String? t) {
   _address.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder description(String? t) {
   _description.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder maxMembers(int? t) {
   _maxMembers.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder maxLeads(int? t) {
   _maxLeads.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder memberCount(int? t) {
   _memberCount.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder rolePermissionsJson(String? t) {
   _rolePermissionsJson.value = t;
   return this;
  }

  AdminUpdateOrganizationVariablesBuilder(this._dataConnect, {required  this.id,required  this.updatedBy,});
  Deserializer<AdminUpdateOrganizationData> dataDeserializer = (dynamic json)  => AdminUpdateOrganizationData.fromJson(jsonDecode(json));
  Serializer<AdminUpdateOrganizationVariables> varsSerializer = (AdminUpdateOrganizationVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminUpdateOrganizationData, AdminUpdateOrganizationVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminUpdateOrganizationData, AdminUpdateOrganizationVariables> ref() {
    AdminUpdateOrganizationVariables vars= AdminUpdateOrganizationVariables(id: id,name: _name,plan: _plan,status: _status,industry: _industry,website: _website,phone: _phone,address: _address,description: _description,maxMembers: _maxMembers,maxLeads: _maxLeads,memberCount: _memberCount,rolePermissionsJson: _rolePermissionsJson,updatedBy: updatedBy,);
    return _dataConnect.mutation("AdminUpdateOrganization", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminUpdateOrganizationOrganizationUpdate {
  final String id;
  AdminUpdateOrganizationOrganizationUpdate.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpdateOrganizationOrganizationUpdate otherTyped = other as AdminUpdateOrganizationOrganizationUpdate;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  AdminUpdateOrganizationOrganizationUpdate({
    required this.id,
  });
}

@immutable
class AdminUpdateOrganizationData {
  final AdminUpdateOrganizationOrganizationUpdate? organization_update;
  AdminUpdateOrganizationData.fromJson(dynamic json):
  
  organization_update = json['organization_update'] == null ? null : AdminUpdateOrganizationOrganizationUpdate.fromJson(json['organization_update']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpdateOrganizationData otherTyped = other as AdminUpdateOrganizationData;
    return organization_update == otherTyped.organization_update;
    
  }
  @override
  int get hashCode => organization_update.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (organization_update != null) {
      json['organization_update'] = organization_update!.toJson();
    }
    return json;
  }

  AdminUpdateOrganizationData({
    this.organization_update,
  });
}

@immutable
class AdminUpdateOrganizationVariables {
  final String id;
  late final Optional<String>name;
  late final Optional<String>plan;
  late final Optional<String>status;
  late final Optional<String>industry;
  late final Optional<String>website;
  late final Optional<String>phone;
  late final Optional<String>address;
  late final Optional<String>description;
  late final Optional<int>maxMembers;
  late final Optional<int>maxLeads;
  late final Optional<int>memberCount;
  late final Optional<String>rolePermissionsJson;
  final String updatedBy;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminUpdateOrganizationVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']),
  updatedBy = nativeFromJson<String>(json['updatedBy']) {
  
  
  
    name = Optional.optional(nativeFromJson, nativeToJson);
    name.value = json['name'] == null ? null : nativeFromJson<String>(json['name']);
  
  
    plan = Optional.optional(nativeFromJson, nativeToJson);
    plan.value = json['plan'] == null ? null : nativeFromJson<String>(json['plan']);
  
  
    status = Optional.optional(nativeFromJson, nativeToJson);
    status.value = json['status'] == null ? null : nativeFromJson<String>(json['status']);
  
  
    industry = Optional.optional(nativeFromJson, nativeToJson);
    industry.value = json['industry'] == null ? null : nativeFromJson<String>(json['industry']);
  
  
    website = Optional.optional(nativeFromJson, nativeToJson);
    website.value = json['website'] == null ? null : nativeFromJson<String>(json['website']);
  
  
    phone = Optional.optional(nativeFromJson, nativeToJson);
    phone.value = json['phone'] == null ? null : nativeFromJson<String>(json['phone']);
  
  
    address = Optional.optional(nativeFromJson, nativeToJson);
    address.value = json['address'] == null ? null : nativeFromJson<String>(json['address']);
  
  
    description = Optional.optional(nativeFromJson, nativeToJson);
    description.value = json['description'] == null ? null : nativeFromJson<String>(json['description']);
  
  
    maxMembers = Optional.optional(nativeFromJson, nativeToJson);
    maxMembers.value = json['maxMembers'] == null ? null : nativeFromJson<int>(json['maxMembers']);
  
  
    maxLeads = Optional.optional(nativeFromJson, nativeToJson);
    maxLeads.value = json['maxLeads'] == null ? null : nativeFromJson<int>(json['maxLeads']);
  
  
    memberCount = Optional.optional(nativeFromJson, nativeToJson);
    memberCount.value = json['memberCount'] == null ? null : nativeFromJson<int>(json['memberCount']);
  
  
    rolePermissionsJson = Optional.optional(nativeFromJson, nativeToJson);
    rolePermissionsJson.value = json['rolePermissionsJson'] == null ? null : nativeFromJson<String>(json['rolePermissionsJson']);
  
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpdateOrganizationVariables otherTyped = other as AdminUpdateOrganizationVariables;
    return id == otherTyped.id && 
    name == otherTyped.name && 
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
    updatedBy == otherTyped.updatedBy;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, name.hashCode, plan.hashCode, status.hashCode, industry.hashCode, website.hashCode, phone.hashCode, address.hashCode, description.hashCode, maxMembers.hashCode, maxLeads.hashCode, memberCount.hashCode, rolePermissionsJson.hashCode, updatedBy.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    if(name.state == OptionalState.set) {
      json['name'] = name.toJson();
    }
    if(plan.state == OptionalState.set) {
      json['plan'] = plan.toJson();
    }
    if(status.state == OptionalState.set) {
      json['status'] = status.toJson();
    }
    if(industry.state == OptionalState.set) {
      json['industry'] = industry.toJson();
    }
    if(website.state == OptionalState.set) {
      json['website'] = website.toJson();
    }
    if(phone.state == OptionalState.set) {
      json['phone'] = phone.toJson();
    }
    if(address.state == OptionalState.set) {
      json['address'] = address.toJson();
    }
    if(description.state == OptionalState.set) {
      json['description'] = description.toJson();
    }
    if(maxMembers.state == OptionalState.set) {
      json['maxMembers'] = maxMembers.toJson();
    }
    if(maxLeads.state == OptionalState.set) {
      json['maxLeads'] = maxLeads.toJson();
    }
    if(memberCount.state == OptionalState.set) {
      json['memberCount'] = memberCount.toJson();
    }
    if(rolePermissionsJson.state == OptionalState.set) {
      json['rolePermissionsJson'] = rolePermissionsJson.toJson();
    }
    json['updatedBy'] = nativeToJson<String>(updatedBy);
    return json;
  }

  AdminUpdateOrganizationVariables({
    required this.id,
    required this.name,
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
    required this.updatedBy,
  });
}

