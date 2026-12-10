part of 'default.dart';

class AdminUpdateInvitationStatusVariablesBuilder {
  String id;
  String status;

  final FirebaseDataConnect _dataConnect;
  AdminUpdateInvitationStatusVariablesBuilder(this._dataConnect, {required  this.id,required  this.status,});
  Deserializer<AdminUpdateInvitationStatusData> dataDeserializer = (dynamic json)  => AdminUpdateInvitationStatusData.fromJson(jsonDecode(json));
  Serializer<AdminUpdateInvitationStatusVariables> varsSerializer = (AdminUpdateInvitationStatusVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminUpdateInvitationStatusData, AdminUpdateInvitationStatusVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminUpdateInvitationStatusData, AdminUpdateInvitationStatusVariables> ref() {
    AdminUpdateInvitationStatusVariables vars= AdminUpdateInvitationStatusVariables(id: id,status: status,);
    return _dataConnect.mutation("AdminUpdateInvitationStatus", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminUpdateInvitationStatusInvitationUpdate {
  final String id;
  AdminUpdateInvitationStatusInvitationUpdate.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpdateInvitationStatusInvitationUpdate otherTyped = other as AdminUpdateInvitationStatusInvitationUpdate;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  AdminUpdateInvitationStatusInvitationUpdate({
    required this.id,
  });
}

@immutable
class AdminUpdateInvitationStatusData {
  final AdminUpdateInvitationStatusInvitationUpdate? invitation_update;
  AdminUpdateInvitationStatusData.fromJson(dynamic json):
  
  invitation_update = json['invitation_update'] == null ? null : AdminUpdateInvitationStatusInvitationUpdate.fromJson(json['invitation_update']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpdateInvitationStatusData otherTyped = other as AdminUpdateInvitationStatusData;
    return invitation_update == otherTyped.invitation_update;
    
  }
  @override
  int get hashCode => invitation_update.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (invitation_update != null) {
      json['invitation_update'] = invitation_update!.toJson();
    }
    return json;
  }

  AdminUpdateInvitationStatusData({
    this.invitation_update,
  });
}

@immutable
class AdminUpdateInvitationStatusVariables {
  final String id;
  final String status;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminUpdateInvitationStatusVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']),
  status = nativeFromJson<String>(json['status']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpdateInvitationStatusVariables otherTyped = other as AdminUpdateInvitationStatusVariables;
    return id == otherTyped.id && 
    status == otherTyped.status;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, status.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['status'] = nativeToJson<String>(status);
    return json;
  }

  AdminUpdateInvitationStatusVariables({
    required this.id,
    required this.status,
  });
}

