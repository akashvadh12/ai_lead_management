part of 'default.dart';

class AdminUpsertMemberVariablesBuilder {
  String organizationId;
  String userUid;
  String name;
  String email;
  String role;
  String permissionsJson;
  String status;
  Optional<String> _invitedBy = Optional.optional(nativeFromJson, nativeToJson);

  final FirebaseDataConnect _dataConnect;  AdminUpsertMemberVariablesBuilder invitedBy(String? t) {
   _invitedBy.value = t;
   return this;
  }

  AdminUpsertMemberVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.userUid,required  this.name,required  this.email,required  this.role,required  this.permissionsJson,required  this.status,});
  Deserializer<AdminUpsertMemberData> dataDeserializer = (dynamic json)  => AdminUpsertMemberData.fromJson(jsonDecode(json));
  Serializer<AdminUpsertMemberVariables> varsSerializer = (AdminUpsertMemberVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminUpsertMemberData, AdminUpsertMemberVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminUpsertMemberData, AdminUpsertMemberVariables> ref() {
    AdminUpsertMemberVariables vars= AdminUpsertMemberVariables(organizationId: organizationId,userUid: userUid,name: name,email: email,role: role,permissionsJson: permissionsJson,status: status,invitedBy: _invitedBy,);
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
  final String name;
  final String email;
  final String role;
  final String permissionsJson;
  final String status;
  late final Optional<String>invitedBy;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminUpsertMemberVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  userUid = nativeFromJson<String>(json['userUid']),
  name = nativeFromJson<String>(json['name']),
  email = nativeFromJson<String>(json['email']),
  role = nativeFromJson<String>(json['role']),
  permissionsJson = nativeFromJson<String>(json['permissionsJson']),
  status = nativeFromJson<String>(json['status']) {
  
  
  
  
  
  
  
  
  
    invitedBy = Optional.optional(nativeFromJson, nativeToJson);
    invitedBy.value = json['invitedBy'] == null ? null : nativeFromJson<String>(json['invitedBy']);
  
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
    name == otherTyped.name && 
    email == otherTyped.email && 
    role == otherTyped.role && 
    permissionsJson == otherTyped.permissionsJson && 
    status == otherTyped.status && 
    invitedBy == otherTyped.invitedBy;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, userUid.hashCode, name.hashCode, email.hashCode, role.hashCode, permissionsJson.hashCode, status.hashCode, invitedBy.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['userUid'] = nativeToJson<String>(userUid);
    json['name'] = nativeToJson<String>(name);
    json['email'] = nativeToJson<String>(email);
    json['role'] = nativeToJson<String>(role);
    json['permissionsJson'] = nativeToJson<String>(permissionsJson);
    json['status'] = nativeToJson<String>(status);
    if(invitedBy.state == OptionalState.set) {
      json['invitedBy'] = invitedBy.toJson();
    }
    return json;
  }

  AdminUpsertMemberVariables({
    required this.organizationId,
    required this.userUid,
    required this.name,
    required this.email,
    required this.role,
    required this.permissionsJson,
    required this.status,
    required this.invitedBy,
  });
}

