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
  final String organizationName;
  final String email;
  final String role;
  final String status;
  final String invitedByName;
  final Timestamp createdAt;
  final Timestamp expiresAt;
  ListMyPendingInvitationsInvitations.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  organizationName = nativeFromJson<String>(json['organizationName']),
  email = nativeFromJson<String>(json['email']),
  role = nativeFromJson<String>(json['role']),
  status = nativeFromJson<String>(json['status']),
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

    final ListMyPendingInvitationsInvitations otherTyped = other as ListMyPendingInvitationsInvitations;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    organizationName == otherTyped.organizationName && 
    email == otherTyped.email && 
    role == otherTyped.role && 
    status == otherTyped.status && 
    invitedByName == otherTyped.invitedByName && 
    createdAt == otherTyped.createdAt && 
    expiresAt == otherTyped.expiresAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, organizationName.hashCode, email.hashCode, role.hashCode, status.hashCode, invitedByName.hashCode, createdAt.hashCode, expiresAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['organizationName'] = nativeToJson<String>(organizationName);
    json['email'] = nativeToJson<String>(email);
    json['role'] = nativeToJson<String>(role);
    json['status'] = nativeToJson<String>(status);
    json['invitedByName'] = nativeToJson<String>(invitedByName);
    json['createdAt'] = createdAt.toJson();
    json['expiresAt'] = expiresAt.toJson();
    return json;
  }

  ListMyPendingInvitationsInvitations({
    required this.id,
    required this.organizationId,
    required this.organizationName,
    required this.email,
    required this.role,
    required this.status,
    required this.invitedByName,
    required this.createdAt,
    required this.expiresAt,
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

