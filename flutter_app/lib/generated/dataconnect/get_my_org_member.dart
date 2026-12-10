part of 'default.dart';

class GetMyOrgMemberVariablesBuilder {
  String organizationId;

  final FirebaseDataConnect _dataConnect;
  GetMyOrgMemberVariablesBuilder(this._dataConnect, {required  this.organizationId,});
  Deserializer<GetMyOrgMemberData> dataDeserializer = (dynamic json)  => GetMyOrgMemberData.fromJson(jsonDecode(json));
  Serializer<GetMyOrgMemberVariables> varsSerializer = (GetMyOrgMemberVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<GetMyOrgMemberData, GetMyOrgMemberVariables>> execute() {
    return ref().execute();
  }

  QueryRef<GetMyOrgMemberData, GetMyOrgMemberVariables> ref() {
    GetMyOrgMemberVariables vars= GetMyOrgMemberVariables(organizationId: organizationId,);
    return _dataConnect.query("GetMyOrgMember", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class GetMyOrgMemberOrganizationMember {
  final String organizationId;
  final String userUid;
  final String name;
  final String email;
  final String role;
  final String permissionsJson;
  final String status;
  final String? invitedBy;
  final Timestamp joinedAt;
  final Timestamp updatedAt;
  GetMyOrgMemberOrganizationMember.fromJson(dynamic json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  userUid = nativeFromJson<String>(json['userUid']),
  name = nativeFromJson<String>(json['name']),
  email = nativeFromJson<String>(json['email']),
  role = nativeFromJson<String>(json['role']),
  permissionsJson = nativeFromJson<String>(json['permissionsJson']),
  status = nativeFromJson<String>(json['status']),
  invitedBy = json['invitedBy'] == null ? null : nativeFromJson<String>(json['invitedBy']),
  joinedAt = Timestamp.fromJson(json['joinedAt']),
  updatedAt = Timestamp.fromJson(json['updatedAt']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetMyOrgMemberOrganizationMember otherTyped = other as GetMyOrgMemberOrganizationMember;
    return organizationId == otherTyped.organizationId && 
    userUid == otherTyped.userUid && 
    name == otherTyped.name && 
    email == otherTyped.email && 
    role == otherTyped.role && 
    permissionsJson == otherTyped.permissionsJson && 
    status == otherTyped.status && 
    invitedBy == otherTyped.invitedBy && 
    joinedAt == otherTyped.joinedAt && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, userUid.hashCode, name.hashCode, email.hashCode, role.hashCode, permissionsJson.hashCode, status.hashCode, invitedBy.hashCode, joinedAt.hashCode, updatedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['userUid'] = nativeToJson<String>(userUid);
    json['name'] = nativeToJson<String>(name);
    json['email'] = nativeToJson<String>(email);
    json['role'] = nativeToJson<String>(role);
    json['permissionsJson'] = nativeToJson<String>(permissionsJson);
    json['status'] = nativeToJson<String>(status);
    if (invitedBy != null) {
      json['invitedBy'] = nativeToJson<String?>(invitedBy);
    }
    json['joinedAt'] = joinedAt.toJson();
    json['updatedAt'] = updatedAt.toJson();
    return json;
  }

  GetMyOrgMemberOrganizationMember({
    required this.organizationId,
    required this.userUid,
    required this.name,
    required this.email,
    required this.role,
    required this.permissionsJson,
    required this.status,
    this.invitedBy,
    required this.joinedAt,
    required this.updatedAt,
  });
}

@immutable
class GetMyOrgMemberData {
  final GetMyOrgMemberOrganizationMember? organizationMember;
  GetMyOrgMemberData.fromJson(dynamic json):
  
  organizationMember = json['organizationMember'] == null ? null : GetMyOrgMemberOrganizationMember.fromJson(json['organizationMember']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetMyOrgMemberData otherTyped = other as GetMyOrgMemberData;
    return organizationMember == otherTyped.organizationMember;
    
  }
  @override
  int get hashCode => organizationMember.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (organizationMember != null) {
      json['organizationMember'] = organizationMember!.toJson();
    }
    return json;
  }

  GetMyOrgMemberData({
    this.organizationMember,
  });
}

@immutable
class GetMyOrgMemberVariables {
  final String organizationId;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  GetMyOrgMemberVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetMyOrgMemberVariables otherTyped = other as GetMyOrgMemberVariables;
    return organizationId == otherTyped.organizationId;
    
  }
  @override
  int get hashCode => organizationId.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    return json;
  }

  GetMyOrgMemberVariables({
    required this.organizationId,
  });
}

