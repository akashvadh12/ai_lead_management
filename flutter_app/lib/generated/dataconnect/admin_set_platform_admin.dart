part of 'default.dart';

class AdminSetPlatformAdminVariablesBuilder {
  String uid;
  bool isPlatformAdmin;

  final FirebaseDataConnect _dataConnect;
  AdminSetPlatformAdminVariablesBuilder(this._dataConnect, {required  this.uid,required  this.isPlatformAdmin,});
  Deserializer<AdminSetPlatformAdminData> dataDeserializer = (dynamic json)  => AdminSetPlatformAdminData.fromJson(jsonDecode(json));
  Serializer<AdminSetPlatformAdminVariables> varsSerializer = (AdminSetPlatformAdminVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminSetPlatformAdminData, AdminSetPlatformAdminVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminSetPlatformAdminData, AdminSetPlatformAdminVariables> ref() {
    AdminSetPlatformAdminVariables vars= AdminSetPlatformAdminVariables(uid: uid,isPlatformAdmin: isPlatformAdmin,);
    return _dataConnect.mutation("AdminSetPlatformAdmin", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminSetPlatformAdminUserProfileUpdate {
  final String uid;
  AdminSetPlatformAdminUserProfileUpdate.fromJson(dynamic json):
  
  uid = nativeFromJson<String>(json['uid']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminSetPlatformAdminUserProfileUpdate otherTyped = other as AdminSetPlatformAdminUserProfileUpdate;
    return uid == otherTyped.uid;
    
  }
  @override
  int get hashCode => uid.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['uid'] = nativeToJson<String>(uid);
    return json;
  }

  AdminSetPlatformAdminUserProfileUpdate({
    required this.uid,
  });
}

@immutable
class AdminSetPlatformAdminData {
  final AdminSetPlatformAdminUserProfileUpdate? userProfile_update;
  AdminSetPlatformAdminData.fromJson(dynamic json):
  
  userProfile_update = json['userProfile_update'] == null ? null : AdminSetPlatformAdminUserProfileUpdate.fromJson(json['userProfile_update']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminSetPlatformAdminData otherTyped = other as AdminSetPlatformAdminData;
    return userProfile_update == otherTyped.userProfile_update;
    
  }
  @override
  int get hashCode => userProfile_update.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (userProfile_update != null) {
      json['userProfile_update'] = userProfile_update!.toJson();
    }
    return json;
  }

  AdminSetPlatformAdminData({
    this.userProfile_update,
  });
}

@immutable
class AdminSetPlatformAdminVariables {
  final String uid;
  final bool isPlatformAdmin;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminSetPlatformAdminVariables.fromJson(Map<String, dynamic> json):
  
  uid = nativeFromJson<String>(json['uid']),
  isPlatformAdmin = nativeFromJson<bool>(json['isPlatformAdmin']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminSetPlatformAdminVariables otherTyped = other as AdminSetPlatformAdminVariables;
    return uid == otherTyped.uid && 
    isPlatformAdmin == otherTyped.isPlatformAdmin;
    
  }
  @override
  int get hashCode => Object.hashAll([uid.hashCode, isPlatformAdmin.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['uid'] = nativeToJson<String>(uid);
    json['isPlatformAdmin'] = nativeToJson<bool>(isPlatformAdmin);
    return json;
  }

  AdminSetPlatformAdminVariables({
    required this.uid,
    required this.isPlatformAdmin,
  });
}

