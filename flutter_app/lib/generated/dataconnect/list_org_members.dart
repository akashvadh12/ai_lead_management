part of 'default.dart';

class ListOrgMembersVariablesBuilder {
  String organizationId;

  final FirebaseDataConnect _dataConnect;
  ListOrgMembersVariablesBuilder(this._dataConnect, {required  this.organizationId,});
  Deserializer<ListOrgMembersData> dataDeserializer = (dynamic json)  => ListOrgMembersData.fromJson(jsonDecode(json));
  Serializer<ListOrgMembersVariables> varsSerializer = (ListOrgMembersVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<ListOrgMembersData, ListOrgMembersVariables>> execute() {
    return ref().execute();
  }

  QueryRef<ListOrgMembersData, ListOrgMembersVariables> ref() {
    ListOrgMembersVariables vars= ListOrgMembersVariables(organizationId: organizationId,);
    return _dataConnect.query("ListOrgMembers", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class ListOrgMembersOrganizationMembers {
  final String organizationId;
  final String userUid;
  final ListOrgMembersOrganizationMembersUser user;
  final String role;
  final String status;
  final String? invitedByUid;
  final Timestamp joinedAt;
  final Timestamp updatedAt;
  ListOrgMembersOrganizationMembers.fromJson(dynamic json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  userUid = nativeFromJson<String>(json['userUid']),
  user = ListOrgMembersOrganizationMembersUser.fromJson(json['user']),
  role = nativeFromJson<String>(json['role']),
  status = nativeFromJson<String>(json['status']),
  invitedByUid = json['invitedByUid'] == null ? null : nativeFromJson<String>(json['invitedByUid']),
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

    final ListOrgMembersOrganizationMembers otherTyped = other as ListOrgMembersOrganizationMembers;
    return organizationId == otherTyped.organizationId && 
    userUid == otherTyped.userUid && 
    user == otherTyped.user && 
    role == otherTyped.role && 
    status == otherTyped.status && 
    invitedByUid == otherTyped.invitedByUid && 
    joinedAt == otherTyped.joinedAt && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, userUid.hashCode, user.hashCode, role.hashCode, status.hashCode, invitedByUid.hashCode, joinedAt.hashCode, updatedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['userUid'] = nativeToJson<String>(userUid);
    json['user'] = user.toJson();
    json['role'] = nativeToJson<String>(role);
    json['status'] = nativeToJson<String>(status);
    if (invitedByUid != null) {
      json['invitedByUid'] = nativeToJson<String?>(invitedByUid);
    }
    json['joinedAt'] = joinedAt.toJson();
    json['updatedAt'] = updatedAt.toJson();
    return json;
  }

  ListOrgMembersOrganizationMembers({
    required this.organizationId,
    required this.userUid,
    required this.user,
    required this.role,
    required this.status,
    this.invitedByUid,
    required this.joinedAt,
    required this.updatedAt,
  });
}

@immutable
class ListOrgMembersOrganizationMembersUser {
  final String name;
  final String email;
  final String? photoUrl;
  ListOrgMembersOrganizationMembersUser.fromJson(dynamic json):
  
  name = nativeFromJson<String>(json['name']),
  email = nativeFromJson<String>(json['email']),
  photoUrl = json['photoUrl'] == null ? null : nativeFromJson<String>(json['photoUrl']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListOrgMembersOrganizationMembersUser otherTyped = other as ListOrgMembersOrganizationMembersUser;
    return name == otherTyped.name && 
    email == otherTyped.email && 
    photoUrl == otherTyped.photoUrl;
    
  }
  @override
  int get hashCode => Object.hashAll([name.hashCode, email.hashCode, photoUrl.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['name'] = nativeToJson<String>(name);
    json['email'] = nativeToJson<String>(email);
    if (photoUrl != null) {
      json['photoUrl'] = nativeToJson<String?>(photoUrl);
    }
    return json;
  }

  ListOrgMembersOrganizationMembersUser({
    required this.name,
    required this.email,
    this.photoUrl,
  });
}

@immutable
class ListOrgMembersData {
  final List<ListOrgMembersOrganizationMembers> organizationMembers;
  ListOrgMembersData.fromJson(dynamic json):
  
  organizationMembers = (json['organizationMembers'] as List<dynamic>)
        .map((e) => ListOrgMembersOrganizationMembers.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListOrgMembersData otherTyped = other as ListOrgMembersData;
    return organizationMembers == otherTyped.organizationMembers;
    
  }
  @override
  int get hashCode => organizationMembers.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationMembers'] = organizationMembers.map((e) => e.toJson()).toList();
    return json;
  }

  ListOrgMembersData({
    required this.organizationMembers,
  });
}

@immutable
class ListOrgMembersVariables {
  final String organizationId;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  ListOrgMembersVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListOrgMembersVariables otherTyped = other as ListOrgMembersVariables;
    return organizationId == otherTyped.organizationId;
    
  }
  @override
  int get hashCode => organizationId.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    return json;
  }

  ListOrgMembersVariables({
    required this.organizationId,
  });
}

