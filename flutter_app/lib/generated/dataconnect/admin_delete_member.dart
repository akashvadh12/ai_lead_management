part of 'default.dart';

class AdminDeleteMemberVariablesBuilder {
  String organizationId;
  String userUid;

  final FirebaseDataConnect _dataConnect;
  AdminDeleteMemberVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.userUid,});
  Deserializer<AdminDeleteMemberData> dataDeserializer = (dynamic json)  => AdminDeleteMemberData.fromJson(jsonDecode(json));
  Serializer<AdminDeleteMemberVariables> varsSerializer = (AdminDeleteMemberVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminDeleteMemberData, AdminDeleteMemberVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminDeleteMemberData, AdminDeleteMemberVariables> ref() {
    AdminDeleteMemberVariables vars= AdminDeleteMemberVariables(organizationId: organizationId,userUid: userUid,);
    return _dataConnect.mutation("AdminDeleteMember", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminDeleteMemberOrganizationMemberDelete {
  final String organizationId;
  final String userUid;
  AdminDeleteMemberOrganizationMemberDelete.fromJson(dynamic json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  userUid = nativeFromJson<String>(json['userUid']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminDeleteMemberOrganizationMemberDelete otherTyped = other as AdminDeleteMemberOrganizationMemberDelete;
    return organizationId == otherTyped.organizationId && 
    userUid == otherTyped.userUid;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, userUid.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['userUid'] = nativeToJson<String>(userUid);
    return json;
  }

  AdminDeleteMemberOrganizationMemberDelete({
    required this.organizationId,
    required this.userUid,
  });
}

@immutable
class AdminDeleteMemberData {
  final AdminDeleteMemberOrganizationMemberDelete? organizationMember_delete;
  AdminDeleteMemberData.fromJson(dynamic json):
  
  organizationMember_delete = json['organizationMember_delete'] == null ? null : AdminDeleteMemberOrganizationMemberDelete.fromJson(json['organizationMember_delete']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminDeleteMemberData otherTyped = other as AdminDeleteMemberData;
    return organizationMember_delete == otherTyped.organizationMember_delete;
    
  }
  @override
  int get hashCode => organizationMember_delete.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (organizationMember_delete != null) {
      json['organizationMember_delete'] = organizationMember_delete!.toJson();
    }
    return json;
  }

  AdminDeleteMemberData({
    this.organizationMember_delete,
  });
}

@immutable
class AdminDeleteMemberVariables {
  final String organizationId;
  final String userUid;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminDeleteMemberVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  userUid = nativeFromJson<String>(json['userUid']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminDeleteMemberVariables otherTyped = other as AdminDeleteMemberVariables;
    return organizationId == otherTyped.organizationId && 
    userUid == otherTyped.userUid;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, userUid.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['userUid'] = nativeToJson<String>(userUid);
    return json;
  }

  AdminDeleteMemberVariables({
    required this.organizationId,
    required this.userUid,
  });
}

