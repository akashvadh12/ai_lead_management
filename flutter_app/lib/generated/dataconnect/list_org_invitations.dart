part of 'default.dart';

class ListOrgInvitationsVariablesBuilder {
  String organizationId;

  final FirebaseDataConnect _dataConnect;
  ListOrgInvitationsVariablesBuilder(this._dataConnect, {required  this.organizationId,});
  Deserializer<ListOrgInvitationsData> dataDeserializer = (dynamic json)  => ListOrgInvitationsData.fromJson(jsonDecode(json));
  Serializer<ListOrgInvitationsVariables> varsSerializer = (ListOrgInvitationsVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<ListOrgInvitationsData, ListOrgInvitationsVariables>> execute() {
    return ref().execute();
  }

  QueryRef<ListOrgInvitationsData, ListOrgInvitationsVariables> ref() {
    ListOrgInvitationsVariables vars= ListOrgInvitationsVariables(organizationId: organizationId,);
    return _dataConnect.query("ListOrgInvitations", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class ListOrgInvitationsInvitations {
  final String id;
  final String organizationId;
  final String organizationName;
  final String email;
  final String role;
  final String status;
  final String invitedBy;
  final String invitedByName;
  final Timestamp createdAt;
  final Timestamp expiresAt;
  ListOrgInvitationsInvitations.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  organizationName = nativeFromJson<String>(json['organizationName']),
  email = nativeFromJson<String>(json['email']),
  role = nativeFromJson<String>(json['role']),
  status = nativeFromJson<String>(json['status']),
  invitedBy = nativeFromJson<String>(json['invitedBy']),
  invitedByName = nativeFromJson<String>(json['invitedByName']),
  createdAt = Timestamp.fromJson(json['createdAt']),
  expiresAt = Timestamp.fromJson(json['expiresAt']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListOrgInvitationsInvitations otherTyped = other as ListOrgInvitationsInvitations;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    organizationName == otherTyped.organizationName && 
    email == otherTyped.email && 
    role == otherTyped.role && 
    status == otherTyped.status && 
    invitedBy == otherTyped.invitedBy && 
    invitedByName == otherTyped.invitedByName && 
    createdAt == otherTyped.createdAt && 
    expiresAt == otherTyped.expiresAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, organizationName.hashCode, email.hashCode, role.hashCode, status.hashCode, invitedBy.hashCode, invitedByName.hashCode, createdAt.hashCode, expiresAt.hashCode]);
  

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
    json['createdAt'] = createdAt.toJson();
    json['expiresAt'] = expiresAt.toJson();
    return json;
  }

  ListOrgInvitationsInvitations({
    required this.id,
    required this.organizationId,
    required this.organizationName,
    required this.email,
    required this.role,
    required this.status,
    required this.invitedBy,
    required this.invitedByName,
    required this.createdAt,
    required this.expiresAt,
  });
}

@immutable
class ListOrgInvitationsData {
  final List<ListOrgInvitationsInvitations> invitations;
  ListOrgInvitationsData.fromJson(dynamic json):
  
  invitations = (json['invitations'] as List<dynamic>)
        .map((e) => ListOrgInvitationsInvitations.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListOrgInvitationsData otherTyped = other as ListOrgInvitationsData;
    return invitations == otherTyped.invitations;
    
  }
  @override
  int get hashCode => invitations.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['invitations'] = invitations.map((e) => e.toJson()).toList();
    return json;
  }

  ListOrgInvitationsData({
    required this.invitations,
  });
}

@immutable
class ListOrgInvitationsVariables {
  final String organizationId;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  ListOrgInvitationsVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListOrgInvitationsVariables otherTyped = other as ListOrgInvitationsVariables;
    return organizationId == otherTyped.organizationId;
    
  }
  @override
  int get hashCode => organizationId.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    return json;
  }

  ListOrgInvitationsVariables({
    required this.organizationId,
  });
}

