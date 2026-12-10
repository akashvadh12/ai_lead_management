part of 'default.dart';

class AdminUpsertPlatformAdminVariablesBuilder {
  String uid;
  String email;
  String name;
  bool active;
  String updatedBy;

  final FirebaseDataConnect _dataConnect;
  AdminUpsertPlatformAdminVariablesBuilder(this._dataConnect, {required  this.uid,required  this.email,required  this.name,required  this.active,required  this.updatedBy,});
  Deserializer<AdminUpsertPlatformAdminData> dataDeserializer = (dynamic json)  => AdminUpsertPlatformAdminData.fromJson(jsonDecode(json));
  Serializer<AdminUpsertPlatformAdminVariables> varsSerializer = (AdminUpsertPlatformAdminVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminUpsertPlatformAdminData, AdminUpsertPlatformAdminVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminUpsertPlatformAdminData, AdminUpsertPlatformAdminVariables> ref() {
    AdminUpsertPlatformAdminVariables vars= AdminUpsertPlatformAdminVariables(uid: uid,email: email,name: name,active: active,updatedBy: updatedBy,);
    return _dataConnect.mutation("AdminUpsertPlatformAdmin", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminUpsertPlatformAdminPlatformAdminUpsert {
  final String uid;
  AdminUpsertPlatformAdminPlatformAdminUpsert.fromJson(dynamic json):
  
  uid = nativeFromJson<String>(json['uid']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertPlatformAdminPlatformAdminUpsert otherTyped = other as AdminUpsertPlatformAdminPlatformAdminUpsert;
    return uid == otherTyped.uid;
    
  }
  @override
  int get hashCode => uid.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['uid'] = nativeToJson<String>(uid);
    return json;
  }

  AdminUpsertPlatformAdminPlatformAdminUpsert({
    required this.uid,
  });
}

@immutable
class AdminUpsertPlatformAdminData {
  final AdminUpsertPlatformAdminPlatformAdminUpsert platformAdmin_upsert;
  AdminUpsertPlatformAdminData.fromJson(dynamic json):
  
  platformAdmin_upsert = AdminUpsertPlatformAdminPlatformAdminUpsert.fromJson(json['platformAdmin_upsert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertPlatformAdminData otherTyped = other as AdminUpsertPlatformAdminData;
    return platformAdmin_upsert == otherTyped.platformAdmin_upsert;
    
  }
  @override
  int get hashCode => platformAdmin_upsert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['platformAdmin_upsert'] = platformAdmin_upsert.toJson();
    return json;
  }

  AdminUpsertPlatformAdminData({
    required this.platformAdmin_upsert,
  });
}

@immutable
class AdminUpsertPlatformAdminVariables {
  final String uid;
  final String email;
  final String name;
  final bool active;
  final String updatedBy;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminUpsertPlatformAdminVariables.fromJson(Map<String, dynamic> json):
  
  uid = nativeFromJson<String>(json['uid']),
  email = nativeFromJson<String>(json['email']),
  name = nativeFromJson<String>(json['name']),
  active = nativeFromJson<bool>(json['active']),
  updatedBy = nativeFromJson<String>(json['updatedBy']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertPlatformAdminVariables otherTyped = other as AdminUpsertPlatformAdminVariables;
    return uid == otherTyped.uid && 
    email == otherTyped.email && 
    name == otherTyped.name && 
    active == otherTyped.active && 
    updatedBy == otherTyped.updatedBy;
    
  }
  @override
  int get hashCode => Object.hashAll([uid.hashCode, email.hashCode, name.hashCode, active.hashCode, updatedBy.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['uid'] = nativeToJson<String>(uid);
    json['email'] = nativeToJson<String>(email);
    json['name'] = nativeToJson<String>(name);
    json['active'] = nativeToJson<bool>(active);
    json['updatedBy'] = nativeToJson<String>(updatedBy);
    return json;
  }

  AdminUpsertPlatformAdminVariables({
    required this.uid,
    required this.email,
    required this.name,
    required this.active,
    required this.updatedBy,
  });
}

