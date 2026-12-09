part of 'default.dart';

class AdminDeleteUserSecretKeyVariablesBuilder {
  String userUid;
  String provider;

  final FirebaseDataConnect _dataConnect;
  AdminDeleteUserSecretKeyVariablesBuilder(this._dataConnect, {required  this.userUid,required  this.provider,});
  Deserializer<AdminDeleteUserSecretKeyData> dataDeserializer = (dynamic json)  => AdminDeleteUserSecretKeyData.fromJson(jsonDecode(json));
  Serializer<AdminDeleteUserSecretKeyVariables> varsSerializer = (AdminDeleteUserSecretKeyVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminDeleteUserSecretKeyData, AdminDeleteUserSecretKeyVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminDeleteUserSecretKeyData, AdminDeleteUserSecretKeyVariables> ref() {
    AdminDeleteUserSecretKeyVariables vars= AdminDeleteUserSecretKeyVariables(userUid: userUid,provider: provider,);
    return _dataConnect.mutation("AdminDeleteUserSecretKey", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminDeleteUserSecretKeyUserSecretKeyDelete {
  final String userUid;
  final String provider;
  AdminDeleteUserSecretKeyUserSecretKeyDelete.fromJson(dynamic json):
  
  userUid = nativeFromJson<String>(json['userUid']),
  provider = nativeFromJson<String>(json['provider']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminDeleteUserSecretKeyUserSecretKeyDelete otherTyped = other as AdminDeleteUserSecretKeyUserSecretKeyDelete;
    return userUid == otherTyped.userUid && 
    provider == otherTyped.provider;
    
  }
  @override
  int get hashCode => Object.hashAll([userUid.hashCode, provider.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['userUid'] = nativeToJson<String>(userUid);
    json['provider'] = nativeToJson<String>(provider);
    return json;
  }

  AdminDeleteUserSecretKeyUserSecretKeyDelete({
    required this.userUid,
    required this.provider,
  });
}

@immutable
class AdminDeleteUserSecretKeyData {
  final AdminDeleteUserSecretKeyUserSecretKeyDelete? userSecretKey_delete;
  AdminDeleteUserSecretKeyData.fromJson(dynamic json):
  
  userSecretKey_delete = json['userSecretKey_delete'] == null ? null : AdminDeleteUserSecretKeyUserSecretKeyDelete.fromJson(json['userSecretKey_delete']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminDeleteUserSecretKeyData otherTyped = other as AdminDeleteUserSecretKeyData;
    return userSecretKey_delete == otherTyped.userSecretKey_delete;
    
  }
  @override
  int get hashCode => userSecretKey_delete.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (userSecretKey_delete != null) {
      json['userSecretKey_delete'] = userSecretKey_delete!.toJson();
    }
    return json;
  }

  AdminDeleteUserSecretKeyData({
    this.userSecretKey_delete,
  });
}

@immutable
class AdminDeleteUserSecretKeyVariables {
  final String userUid;
  final String provider;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminDeleteUserSecretKeyVariables.fromJson(Map<String, dynamic> json):
  
  userUid = nativeFromJson<String>(json['userUid']),
  provider = nativeFromJson<String>(json['provider']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminDeleteUserSecretKeyVariables otherTyped = other as AdminDeleteUserSecretKeyVariables;
    return userUid == otherTyped.userUid && 
    provider == otherTyped.provider;
    
  }
  @override
  int get hashCode => Object.hashAll([userUid.hashCode, provider.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['userUid'] = nativeToJson<String>(userUid);
    json['provider'] = nativeToJson<String>(provider);
    return json;
  }

  AdminDeleteUserSecretKeyVariables({
    required this.userUid,
    required this.provider,
  });
}

