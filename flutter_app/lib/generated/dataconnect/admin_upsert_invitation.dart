part of 'default.dart';

class AdminUpsertInvitationVariablesBuilder {
  String id;
  String organizationId;
  String organizationName;
  String email;
  String role;
  String status;
  String invitedBy;
  String invitedByName;
  Timestamp expiresAt;

  final FirebaseDataConnect _dataConnect;
  AdminUpsertInvitationVariablesBuilder(this._dataConnect, {required  this.id,required  this.organizationId,required  this.organizationName,required  this.email,required  this.role,required  this.status,required  this.invitedBy,required  this.invitedByName,required  this.expiresAt,});
  Deserializer<AdminUpsertInvitationData> dataDeserializer = (dynamic json)  => AdminUpsertInvitationData.fromJson(jsonDecode(json));
  Serializer<AdminUpsertInvitationVariables> varsSerializer = (AdminUpsertInvitationVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminUpsertInvitationData, AdminUpsertInvitationVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminUpsertInvitationData, AdminUpsertInvitationVariables> ref() {
    AdminUpsertInvitationVariables vars= AdminUpsertInvitationVariables(id: id,organizationId: organizationId,organizationName: organizationName,email: email,role: role,status: status,invitedBy: invitedBy,invitedByName: invitedByName,expiresAt: expiresAt,);
    return _dataConnect.mutation("AdminUpsertInvitation", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminUpsertInvitationInvitationUpsert {
  final String id;
  AdminUpsertInvitationInvitationUpsert.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertInvitationInvitationUpsert otherTyped = other as AdminUpsertInvitationInvitationUpsert;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  AdminUpsertInvitationInvitationUpsert({
    required this.id,
  });
}

@immutable
class AdminUpsertInvitationData {
  final AdminUpsertInvitationInvitationUpsert invitation_upsert;
  AdminUpsertInvitationData.fromJson(dynamic json):
  
  invitation_upsert = AdminUpsertInvitationInvitationUpsert.fromJson(json['invitation_upsert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertInvitationData otherTyped = other as AdminUpsertInvitationData;
    return invitation_upsert == otherTyped.invitation_upsert;
    
  }
  @override
  int get hashCode => invitation_upsert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['invitation_upsert'] = invitation_upsert.toJson();
    return json;
  }

  AdminUpsertInvitationData({
    required this.invitation_upsert,
  });
}

@immutable
class AdminUpsertInvitationVariables {
  final String id;
  final String organizationId;
  final String organizationName;
  final String email;
  final String role;
  final String status;
  final String invitedBy;
  final String invitedByName;
  final Timestamp expiresAt;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminUpsertInvitationVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  organizationName = nativeFromJson<String>(json['organizationName']),
  email = nativeFromJson<String>(json['email']),
  role = nativeFromJson<String>(json['role']),
  status = nativeFromJson<String>(json['status']),
  invitedBy = nativeFromJson<String>(json['invitedBy']),
  invitedByName = nativeFromJson<String>(json['invitedByName']),
  expiresAt = Timestamp.fromJson(json['expiresAt']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertInvitationVariables otherTyped = other as AdminUpsertInvitationVariables;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    organizationName == otherTyped.organizationName && 
    email == otherTyped.email && 
    role == otherTyped.role && 
    status == otherTyped.status && 
    invitedBy == otherTyped.invitedBy && 
    invitedByName == otherTyped.invitedByName && 
    expiresAt == otherTyped.expiresAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, organizationName.hashCode, email.hashCode, role.hashCode, status.hashCode, invitedBy.hashCode, invitedByName.hashCode, expiresAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['organizationName'] = nativeToJson<String>(organizationName);
    json['email'] = nativeToJson<String>(email);
    json['role'] = nativeToJson<String>(role);
    json['status'] = nativeToJson<String>(status);
    json['invitedBy'] = nativeToJson<String>(invitedBy);
    json['invitedByName'] = nativeToJson<String>(invitedByName);
    json['expiresAt'] = expiresAt.toJson();
    return json;
  }

  AdminUpsertInvitationVariables({
    required this.id,
    required this.organizationId,
    required this.organizationName,
    required this.email,
    required this.role,
    required this.status,
    required this.invitedBy,
    required this.invitedByName,
    required this.expiresAt,
  });
}

