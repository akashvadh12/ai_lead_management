part of 'default.dart';

class AdminUpsertRolePermissionVariablesBuilder {
  String organizationId;
  String role;
  String permission;
  bool allowed;
  Optional<String> _updatedByUid = Optional.optional(nativeFromJson, nativeToJson);

  final FirebaseDataConnect _dataConnect;  AdminUpsertRolePermissionVariablesBuilder updatedByUid(String? t) {
   _updatedByUid.value = t;
   return this;
  }

  AdminUpsertRolePermissionVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.role,required  this.permission,required  this.allowed,});
  Deserializer<AdminUpsertRolePermissionData> dataDeserializer = (dynamic json)  => AdminUpsertRolePermissionData.fromJson(jsonDecode(json));
  Serializer<AdminUpsertRolePermissionVariables> varsSerializer = (AdminUpsertRolePermissionVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminUpsertRolePermissionData, AdminUpsertRolePermissionVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminUpsertRolePermissionData, AdminUpsertRolePermissionVariables> ref() {
    AdminUpsertRolePermissionVariables vars= AdminUpsertRolePermissionVariables(organizationId: organizationId,role: role,permission: permission,allowed: allowed,updatedByUid: _updatedByUid,);
    return _dataConnect.mutation("AdminUpsertRolePermission", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminUpsertRolePermissionOrganizationRolePermissionUpsert {
  final String organizationId;
  final String role;
  final String permission;
  AdminUpsertRolePermissionOrganizationRolePermissionUpsert.fromJson(dynamic json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  role = nativeFromJson<String>(json['role']),
  permission = nativeFromJson<String>(json['permission']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertRolePermissionOrganizationRolePermissionUpsert otherTyped = other as AdminUpsertRolePermissionOrganizationRolePermissionUpsert;
    return organizationId == otherTyped.organizationId && 
    role == otherTyped.role && 
    permission == otherTyped.permission;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, role.hashCode, permission.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['role'] = nativeToJson<String>(role);
    json['permission'] = nativeToJson<String>(permission);
    return json;
  }

  AdminUpsertRolePermissionOrganizationRolePermissionUpsert({
    required this.organizationId,
    required this.role,
    required this.permission,
  });
}

@immutable
class AdminUpsertRolePermissionData {
  final AdminUpsertRolePermissionOrganizationRolePermissionUpsert organizationRolePermission_upsert;
  AdminUpsertRolePermissionData.fromJson(dynamic json):
  
  organizationRolePermission_upsert = AdminUpsertRolePermissionOrganizationRolePermissionUpsert.fromJson(json['organizationRolePermission_upsert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertRolePermissionData otherTyped = other as AdminUpsertRolePermissionData;
    return organizationRolePermission_upsert == otherTyped.organizationRolePermission_upsert;
    
  }
  @override
  int get hashCode => organizationRolePermission_upsert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationRolePermission_upsert'] = organizationRolePermission_upsert.toJson();
    return json;
  }

  AdminUpsertRolePermissionData({
    required this.organizationRolePermission_upsert,
  });
}

@immutable
class AdminUpsertRolePermissionVariables {
  final String organizationId;
  final String role;
  final String permission;
  final bool allowed;
  late final Optional<String>updatedByUid;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminUpsertRolePermissionVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  role = nativeFromJson<String>(json['role']),
  permission = nativeFromJson<String>(json['permission']),
  allowed = nativeFromJson<bool>(json['allowed']) {
  
  
  
  
  
  
    updatedByUid = Optional.optional(nativeFromJson, nativeToJson);
    updatedByUid.value = json['updatedByUid'] == null ? null : nativeFromJson<String>(json['updatedByUid']);
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertRolePermissionVariables otherTyped = other as AdminUpsertRolePermissionVariables;
    return organizationId == otherTyped.organizationId && 
    role == otherTyped.role && 
    permission == otherTyped.permission && 
    allowed == otherTyped.allowed && 
    updatedByUid == otherTyped.updatedByUid;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, role.hashCode, permission.hashCode, allowed.hashCode, updatedByUid.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['role'] = nativeToJson<String>(role);
    json['permission'] = nativeToJson<String>(permission);
    json['allowed'] = nativeToJson<bool>(allowed);
    if(updatedByUid.state == OptionalState.set) {
      json['updatedByUid'] = updatedByUid.toJson();
    }
    return json;
  }

  AdminUpsertRolePermissionVariables({
    required this.organizationId,
    required this.role,
    required this.permission,
    required this.allowed,
    required this.updatedByUid,
  });
}

