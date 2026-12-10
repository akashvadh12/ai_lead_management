part of 'default.dart';

class AdminUpsertMemberVariablesBuilder {
  String organizationId;
  String userUid;
  String role;
  String status;
  Optional<String> _invitedByUid = Optional.optional(nativeFromJson, nativeToJson);

  final FirebaseDataConnect _dataConnect;  AdminUpsertMemberVariablesBuilder invitedByUid(String? t) {
   _invitedByUid.value = t;
   return this;
  }

  AdminUpsertMemberVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.userUid,required  this.role,required  this.status,});
  Deserializer<AdminUpsertMemberData> dataDeserializer = (dynamic json)  => AdminUpsertMemberData.fromJson(jsonDecode(json));
  Serializer<AdminUpsertMemberVariables> varsSerializer = (AdminUpsertMemberVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminUpsertMemberData, AdminUpsertMemberVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminUpsertMemberData, AdminUpsertMemberVariables> ref() {
    AdminUpsertMemberVariables vars= AdminUpsertMemberVariables(organizationId: organizationId,userUid: userUid,role: role,status: status,invitedByUid: _invitedByUid,);
    return _dataConnect.mutation("AdminUpsertMember", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminUpsertMemberOrganizationMemberUpsert {
  final String organizationId;
  final String userUid;
  AdminUpsertMemberOrganizationMemberUpsert.fromJson(dynamic json):
  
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

    final AdminUpsertMemberOrganizationMemberUpsert otherTyped = other as AdminUpsertMemberOrganizationMemberUpsert;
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

  AdminUpsertMemberOrganizationMemberUpsert({
    required this.organizationId,
    required this.userUid,
  });
}

@immutable
class AdminUpsertMemberData {
  final AdminUpsertMemberOrganizationMemberUpsert organizationMember_upsert;
  AdminUpsertMemberData.fromJson(dynamic json):
  
  organizationMember_upsert = AdminUpsertMemberOrganizationMemberUpsert.fromJson(json['organizationMember_upsert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertMemberData otherTyped = other as AdminUpsertMemberData;
    return organizationMember_upsert == otherTyped.organizationMember_upsert;
    
  }
  @override
  int get hashCode => organizationMember_upsert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationMember_upsert'] = organizationMember_upsert.toJson();
    return json;
  }

  AdminUpsertMemberData({
    required this.organizationMember_upsert,
  });
}

@immutable
class AdminUpsertMemberVariables {
  final String organizationId;
  final String userUid;
  final String role;
  final String status;
  late final Optional<String>invitedByUid;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminUpsertMemberVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  userUid = nativeFromJson<String>(json['userUid']),
  role = nativeFromJson<String>(json['role']),
  status = nativeFromJson<String>(json['status']) {
  
  
  
  
  
  
    invitedByUid = Optional.optional(nativeFromJson, nativeToJson);
    invitedByUid.value = json['invitedByUid'] == null ? null : nativeFromJson<String>(json['invitedByUid']);
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertMemberVariables otherTyped = other as AdminUpsertMemberVariables;
    return organizationId == otherTyped.organizationId && 
    userUid == otherTyped.userUid && 
    role == otherTyped.role && 
    status == otherTyped.status && 
    invitedByUid == otherTyped.invitedByUid;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, userUid.hashCode, role.hashCode, status.hashCode, invitedByUid.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['userUid'] = nativeToJson<String>(userUid);
    json['role'] = nativeToJson<String>(role);
    json['status'] = nativeToJson<String>(status);
    if(invitedByUid.state == OptionalState.set) {
      json['invitedByUid'] = invitedByUid.toJson();
    }
    return json;
  }

  AdminUpsertMemberVariables({
    required this.organizationId,
    required this.userUid,
    required this.role,
    required this.status,
    required this.invitedByUid,
  });
}

