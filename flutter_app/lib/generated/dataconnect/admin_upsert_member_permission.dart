part of 'default.dart';

class AdminUpsertMemberPermissionVariablesBuilder {
  String organizationId;
  String userUid;
  String permission;
  bool allowed;

  final FirebaseDataConnect _dataConnect;
  AdminUpsertMemberPermissionVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.userUid,required  this.permission,required  this.allowed,});
  Deserializer<AdminUpsertMemberPermissionData> dataDeserializer = (dynamic json)  => AdminUpsertMemberPermissionData.fromJson(jsonDecode(json));
  Serializer<AdminUpsertMemberPermissionVariables> varsSerializer = (AdminUpsertMemberPermissionVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminUpsertMemberPermissionData, AdminUpsertMemberPermissionVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminUpsertMemberPermissionData, AdminUpsertMemberPermissionVariables> ref() {
    AdminUpsertMemberPermissionVariables vars= AdminUpsertMemberPermissionVariables(organizationId: organizationId,userUid: userUid,permission: permission,allowed: allowed,);
    return _dataConnect.mutation("AdminUpsertMemberPermission", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminUpsertMemberPermissionOrganizationMemberPermissionUpsert {
  final String organizationId;
  final String userUid;
  final String permission;
  AdminUpsertMemberPermissionOrganizationMemberPermissionUpsert.fromJson(dynamic json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  userUid = nativeFromJson<String>(json['userUid']),
  permission = nativeFromJson<String>(json['permission']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertMemberPermissionOrganizationMemberPermissionUpsert otherTyped = other as AdminUpsertMemberPermissionOrganizationMemberPermissionUpsert;
    return organizationId == otherTyped.organizationId && 
    userUid == otherTyped.userUid && 
    permission == otherTyped.permission;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, userUid.hashCode, permission.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['userUid'] = nativeToJson<String>(userUid);
    json['permission'] = nativeToJson<String>(permission);
    return json;
  }

  AdminUpsertMemberPermissionOrganizationMemberPermissionUpsert({
    required this.organizationId,
    required this.userUid,
    required this.permission,
  });
}

@immutable
class AdminUpsertMemberPermissionData {
  final AdminUpsertMemberPermissionOrganizationMemberPermissionUpsert organizationMemberPermission_upsert;
  AdminUpsertMemberPermissionData.fromJson(dynamic json):
  
  organizationMemberPermission_upsert = AdminUpsertMemberPermissionOrganizationMemberPermissionUpsert.fromJson(json['organizationMemberPermission_upsert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertMemberPermissionData otherTyped = other as AdminUpsertMemberPermissionData;
    return organizationMemberPermission_upsert == otherTyped.organizationMemberPermission_upsert;
    
  }
  @override
  int get hashCode => organizationMemberPermission_upsert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationMemberPermission_upsert'] = organizationMemberPermission_upsert.toJson();
    return json;
  }

  AdminUpsertMemberPermissionData({
    required this.organizationMemberPermission_upsert,
  });
}

@immutable
class AdminUpsertMemberPermissionVariables {
  final String organizationId;
  final String userUid;
  final String permission;
  final bool allowed;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminUpsertMemberPermissionVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  userUid = nativeFromJson<String>(json['userUid']),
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

    final AdminUpsertMemberPermissionVariables otherTyped = other as AdminUpsertMemberPermissionVariables;
    return organizationId == otherTyped.organizationId && 
    userUid == otherTyped.userUid && 
    permission == otherTyped.permission && 
    allowed == otherTyped.allowed;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, userUid.hashCode, permission.hashCode, allowed.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['userUid'] = nativeToJson<String>(userUid);
    json['permission'] = nativeToJson<String>(permission);
    json['allowed'] = nativeToJson<bool>(allowed);
    return json;
  }

  AdminUpsertMemberPermissionVariables({
    required this.organizationId,
    required this.userUid,
    required this.permission,
    required this.allowed,
  });
}

