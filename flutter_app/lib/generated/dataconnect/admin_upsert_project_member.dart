part of 'default.dart';

class AdminUpsertProjectMemberVariablesBuilder {
  String projectId;
  String organizationId;
  String userUid;
  String roleTag;

  final FirebaseDataConnect _dataConnect;
  AdminUpsertProjectMemberVariablesBuilder(this._dataConnect, {required  this.projectId,required  this.organizationId,required  this.userUid,required  this.roleTag,});
  Deserializer<AdminUpsertProjectMemberData> dataDeserializer = (dynamic json)  => AdminUpsertProjectMemberData.fromJson(jsonDecode(json));
  Serializer<AdminUpsertProjectMemberVariables> varsSerializer = (AdminUpsertProjectMemberVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminUpsertProjectMemberData, AdminUpsertProjectMemberVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminUpsertProjectMemberData, AdminUpsertProjectMemberVariables> ref() {
    AdminUpsertProjectMemberVariables vars= AdminUpsertProjectMemberVariables(projectId: projectId,organizationId: organizationId,userUid: userUid,roleTag: roleTag,);
    return _dataConnect.mutation("AdminUpsertProjectMember", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminUpsertProjectMemberProjectMemberUpsert {
  final String projectId;
  final String userUid;
  AdminUpsertProjectMemberProjectMemberUpsert.fromJson(dynamic json):
  
  projectId = nativeFromJson<String>(json['projectId']),
  userUid = nativeFromJson<String>(json['userUid']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertProjectMemberProjectMemberUpsert otherTyped = other as AdminUpsertProjectMemberProjectMemberUpsert;
    return projectId == otherTyped.projectId && 
    userUid == otherTyped.userUid;
    
  }
  @override
  int get hashCode => Object.hashAll([projectId.hashCode, userUid.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['projectId'] = nativeToJson<String>(projectId);
    json['userUid'] = nativeToJson<String>(userUid);
    return json;
  }

  AdminUpsertProjectMemberProjectMemberUpsert({
    required this.projectId,
    required this.userUid,
  });
}

@immutable
class AdminUpsertProjectMemberData {
  final AdminUpsertProjectMemberProjectMemberUpsert projectMember_upsert;
  AdminUpsertProjectMemberData.fromJson(dynamic json):
  
  projectMember_upsert = AdminUpsertProjectMemberProjectMemberUpsert.fromJson(json['projectMember_upsert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertProjectMemberData otherTyped = other as AdminUpsertProjectMemberData;
    return projectMember_upsert == otherTyped.projectMember_upsert;
    
  }
  @override
  int get hashCode => projectMember_upsert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['projectMember_upsert'] = projectMember_upsert.toJson();
    return json;
  }

  AdminUpsertProjectMemberData({
    required this.projectMember_upsert,
  });
}

@immutable
class AdminUpsertProjectMemberVariables {
  final String projectId;
  final String organizationId;
  final String userUid;
  final String roleTag;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminUpsertProjectMemberVariables.fromJson(Map<String, dynamic> json):
  
  projectId = nativeFromJson<String>(json['projectId']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  userUid = nativeFromJson<String>(json['userUid']),
  roleTag = nativeFromJson<String>(json['roleTag']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertProjectMemberVariables otherTyped = other as AdminUpsertProjectMemberVariables;
    return projectId == otherTyped.projectId && 
    organizationId == otherTyped.organizationId && 
    userUid == otherTyped.userUid && 
    roleTag == otherTyped.roleTag;
    
  }
  @override
  int get hashCode => Object.hashAll([projectId.hashCode, organizationId.hashCode, userUid.hashCode, roleTag.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['projectId'] = nativeToJson<String>(projectId);
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['userUid'] = nativeToJson<String>(userUid);
    json['roleTag'] = nativeToJson<String>(roleTag);
    return json;
  }

  AdminUpsertProjectMemberVariables({
    required this.projectId,
    required this.organizationId,
    required this.userUid,
    required this.roleTag,
  });
}

