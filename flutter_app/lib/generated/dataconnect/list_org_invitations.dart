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
  final ListOrgInvitationsInvitationsOrganization organization;
  final String email;
  final String role;
  final String status;
  final String? invitedByUid;
  final ListOrgInvitationsInvitationsInvitedBy? invitedBy;
  final Timestamp createdAt;
  final Timestamp expiresAt;
  ListOrgInvitationsInvitations.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  organization = ListOrgInvitationsInvitationsOrganization.fromJson(json['organization']),
  email = nativeFromJson<String>(json['email']),
  role = nativeFromJson<String>(json['role']),
  status = nativeFromJson<String>(json['status']),
  invitedByUid = json['invitedByUid'] == null ? null : nativeFromJson<String>(json['invitedByUid']),
  invitedBy = json['invitedBy'] == null ? null : ListOrgInvitationsInvitationsInvitedBy.fromJson(json['invitedBy']),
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
    organization == otherTyped.organization && 
    email == otherTyped.email && 
    role == otherTyped.role && 
    status == otherTyped.status && 
    invitedByUid == otherTyped.invitedByUid && 
    invitedBy == otherTyped.invitedBy && 
    createdAt == otherTyped.createdAt && 
    expiresAt == otherTyped.expiresAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, organization.hashCode, email.hashCode, role.hashCode, status.hashCode, invitedByUid.hashCode, invitedBy.hashCode, createdAt.hashCode, expiresAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['organization'] = organization.toJson();
    json['email'] = nativeToJson<String>(email);
    json['role'] = nativeToJson<String>(role);
    json['status'] = nativeToJson<String>(status);
    if (invitedByUid != null) {
      json['invitedByUid'] = nativeToJson<String?>(invitedByUid);
    }
    if (invitedBy != null) {
      json['invitedBy'] = invitedBy!.toJson();
    }
    json['createdAt'] = createdAt.toJson();
    json['expiresAt'] = expiresAt.toJson();
    return json;
  }

  ListOrgInvitationsInvitations({
    required this.id,
    required this.organizationId,
    required this.organization,
    required this.email,
    required this.role,
    required this.status,
    this.invitedByUid,
    this.invitedBy,
    required this.createdAt,
    required this.expiresAt,
  });
}

@immutable
class ListOrgInvitationsInvitationsOrganization {
  final String name;
  ListOrgInvitationsInvitationsOrganization.fromJson(dynamic json):
  
  name = nativeFromJson<String>(json['name']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListOrgInvitationsInvitationsOrganization otherTyped = other as ListOrgInvitationsInvitationsOrganization;
    return name == otherTyped.name;
    
  }
  @override
  int get hashCode => name.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['name'] = nativeToJson<String>(name);
    return json;
  }

  ListOrgInvitationsInvitationsOrganization({
    required this.name,
  });
}

@immutable
class ListOrgInvitationsInvitationsInvitedBy {
  final String name;
  ListOrgInvitationsInvitationsInvitedBy.fromJson(dynamic json):
  
  name = nativeFromJson<String>(json['name']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListOrgInvitationsInvitationsInvitedBy otherTyped = other as ListOrgInvitationsInvitationsInvitedBy;
    return name == otherTyped.name;
    
  }
  @override
  int get hashCode => name.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['name'] = nativeToJson<String>(name);
    return json;
  }

  ListOrgInvitationsInvitationsInvitedBy({
    required this.name,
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

