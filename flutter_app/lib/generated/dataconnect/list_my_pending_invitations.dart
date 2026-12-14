part of 'default.dart';

class ListMyPendingInvitationsVariablesBuilder {
  
  final FirebaseDataConnect _dataConnect;
  ListMyPendingInvitationsVariablesBuilder(this._dataConnect, );
  Deserializer<ListMyPendingInvitationsData> dataDeserializer = (dynamic json)  => ListMyPendingInvitationsData.fromJson(jsonDecode(json));
  
  Future<QueryResult<ListMyPendingInvitationsData, void>> execute() {
    return ref().execute();
  }

  QueryRef<ListMyPendingInvitationsData, void> ref() {
    
    return _dataConnect.query("ListMyPendingInvitations", dataDeserializer, emptySerializer, null);
  }
}

@immutable
class ListMyPendingInvitationsInvitations {
  final String id;
  final String organizationId;
  final ListMyPendingInvitationsInvitationsOrganization organization;
  final String email;
  final String role;
  final String status;
  final ListMyPendingInvitationsInvitationsInvitedBy? invitedBy;
  final Timestamp createdAt;
  final Timestamp expiresAt;
  ListMyPendingInvitationsInvitations.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  organization = ListMyPendingInvitationsInvitationsOrganization.fromJson(json['organization']),
  email = nativeFromJson<String>(json['email']),
  role = nativeFromJson<String>(json['role']),
  status = nativeFromJson<String>(json['status']),
  invitedBy = json['invitedBy'] == null ? null : ListMyPendingInvitationsInvitationsInvitedBy.fromJson(json['invitedBy']),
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

    final ListMyPendingInvitationsInvitations otherTyped = other as ListMyPendingInvitationsInvitations;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    organization == otherTyped.organization && 
    email == otherTyped.email && 
    role == otherTyped.role && 
    status == otherTyped.status && 
    invitedBy == otherTyped.invitedBy && 
    createdAt == otherTyped.createdAt && 
    expiresAt == otherTyped.expiresAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, organization.hashCode, email.hashCode, role.hashCode, status.hashCode, invitedBy.hashCode, createdAt.hashCode, expiresAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['organization'] = organization.toJson();
    json['email'] = nativeToJson<String>(email);
    json['role'] = nativeToJson<String>(role);
    json['status'] = nativeToJson<String>(status);
    if (invitedBy != null) {
      json['invitedBy'] = invitedBy!.toJson();
    }
    json['createdAt'] = createdAt.toJson();
    json['expiresAt'] = expiresAt.toJson();
    return json;
  }

  ListMyPendingInvitationsInvitations({
    required this.id,
    required this.organizationId,
    required this.organization,
    required this.email,
    required this.role,
    required this.status,
    this.invitedBy,
    required this.createdAt,
    required this.expiresAt,
  });
}

@immutable
class ListMyPendingInvitationsInvitationsOrganization {
  final String name;
  ListMyPendingInvitationsInvitationsOrganization.fromJson(dynamic json):
  
  name = nativeFromJson<String>(json['name']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListMyPendingInvitationsInvitationsOrganization otherTyped = other as ListMyPendingInvitationsInvitationsOrganization;
    return name == otherTyped.name;
    
  }
  @override
  int get hashCode => name.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['name'] = nativeToJson<String>(name);
    return json;
  }

  ListMyPendingInvitationsInvitationsOrganization({
    required this.name,
  });
}

@immutable
class ListMyPendingInvitationsInvitationsInvitedBy {
  final String uid;
  final String name;
  ListMyPendingInvitationsInvitationsInvitedBy.fromJson(dynamic json):
  
  uid = nativeFromJson<String>(json['uid']),
  name = nativeFromJson<String>(json['name']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListMyPendingInvitationsInvitationsInvitedBy otherTyped = other as ListMyPendingInvitationsInvitationsInvitedBy;
    return uid == otherTyped.uid && 
    name == otherTyped.name;
    
  }
  @override
  int get hashCode => Object.hashAll([uid.hashCode, name.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['uid'] = nativeToJson<String>(uid);
    json['name'] = nativeToJson<String>(name);
    return json;
  }

  ListMyPendingInvitationsInvitationsInvitedBy({
    required this.uid,
    required this.name,
  });
}

@immutable
class ListMyPendingInvitationsData {
  final List<ListMyPendingInvitationsInvitations> invitations;
  ListMyPendingInvitationsData.fromJson(dynamic json):
  
  invitations = (json['invitations'] as List<dynamic>)
        .map((e) => ListMyPendingInvitationsInvitations.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListMyPendingInvitationsData otherTyped = other as ListMyPendingInvitationsData;
    return invitations == otherTyped.invitations;
    
  }
  @override
  int get hashCode => invitations.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['invitations'] = invitations.map((e) => e.toJson()).toList();
    return json;
  }

  ListMyPendingInvitationsData({
    required this.invitations,
  });
}

