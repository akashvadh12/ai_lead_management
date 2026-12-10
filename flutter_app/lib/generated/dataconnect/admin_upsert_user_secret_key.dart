part of 'default.dart';

class AdminUpsertUserSecretKeyVariablesBuilder {
  String userUid;
  String provider;
  String encryptedKey;
  String iv;
  String salt;
  String authTag;
  int keyVersion;

  final FirebaseDataConnect _dataConnect;
  AdminUpsertUserSecretKeyVariablesBuilder(this._dataConnect, {required  this.userUid,required  this.provider,required  this.encryptedKey,required  this.iv,required  this.salt,required  this.authTag,required  this.keyVersion,});
  Deserializer<AdminUpsertUserSecretKeyData> dataDeserializer = (dynamic json)  => AdminUpsertUserSecretKeyData.fromJson(jsonDecode(json));
  Serializer<AdminUpsertUserSecretKeyVariables> varsSerializer = (AdminUpsertUserSecretKeyVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminUpsertUserSecretKeyData, AdminUpsertUserSecretKeyVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminUpsertUserSecretKeyData, AdminUpsertUserSecretKeyVariables> ref() {
    AdminUpsertUserSecretKeyVariables vars= AdminUpsertUserSecretKeyVariables(userUid: userUid,provider: provider,encryptedKey: encryptedKey,iv: iv,salt: salt,authTag: authTag,keyVersion: keyVersion,);
    return _dataConnect.mutation("AdminUpsertUserSecretKey", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminUpsertUserSecretKeyUserSecretKeyUpsert {
  final String userUid;
  final String provider;
  AdminUpsertUserSecretKeyUserSecretKeyUpsert.fromJson(dynamic json):
  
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

    final AdminUpsertUserSecretKeyUserSecretKeyUpsert otherTyped = other as AdminUpsertUserSecretKeyUserSecretKeyUpsert;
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

  AdminUpsertUserSecretKeyUserSecretKeyUpsert({
    required this.userUid,
    required this.provider,
  });
}

@immutable
class AdminUpsertUserSecretKeyData {
  final AdminUpsertUserSecretKeyUserSecretKeyUpsert userSecretKey_upsert;
  AdminUpsertUserSecretKeyData.fromJson(dynamic json):
  
  userSecretKey_upsert = AdminUpsertUserSecretKeyUserSecretKeyUpsert.fromJson(json['userSecretKey_upsert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertUserSecretKeyData otherTyped = other as AdminUpsertUserSecretKeyData;
    return userSecretKey_upsert == otherTyped.userSecretKey_upsert;
    
  }
  @override
  int get hashCode => userSecretKey_upsert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['userSecretKey_upsert'] = userSecretKey_upsert.toJson();
    return json;
  }

  AdminUpsertUserSecretKeyData({
    required this.userSecretKey_upsert,
  });
}

@immutable
class AdminUpsertUserSecretKeyVariables {
  final String userUid;
  final String provider;
  final String encryptedKey;
  final String iv;
  final String salt;
  final String authTag;
  final int keyVersion;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminUpsertUserSecretKeyVariables.fromJson(Map<String, dynamic> json):
  
  userUid = nativeFromJson<String>(json['userUid']),
  provider = nativeFromJson<String>(json['provider']),
  encryptedKey = nativeFromJson<String>(json['encryptedKey']),
  iv = nativeFromJson<String>(json['iv']),
  salt = nativeFromJson<String>(json['salt']),
  authTag = nativeFromJson<String>(json['authTag']),
  keyVersion = nativeFromJson<int>(json['keyVersion']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertUserSecretKeyVariables otherTyped = other as AdminUpsertUserSecretKeyVariables;
    return userUid == otherTyped.userUid && 
    provider == otherTyped.provider && 
    encryptedKey == otherTyped.encryptedKey && 
    iv == otherTyped.iv && 
    salt == otherTyped.salt && 
    authTag == otherTyped.authTag && 
    keyVersion == otherTyped.keyVersion;
    
  }
  @override
  int get hashCode => Object.hashAll([userUid.hashCode, provider.hashCode, encryptedKey.hashCode, iv.hashCode, salt.hashCode, authTag.hashCode, keyVersion.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['userUid'] = nativeToJson<String>(userUid);
    json['provider'] = nativeToJson<String>(provider);
    json['encryptedKey'] = nativeToJson<String>(encryptedKey);
    json['iv'] = nativeToJson<String>(iv);
    json['salt'] = nativeToJson<String>(salt);
    json['authTag'] = nativeToJson<String>(authTag);
    json['keyVersion'] = nativeToJson<int>(keyVersion);
    return json;
  }

  AdminUpsertUserSecretKeyVariables({
    required this.userUid,
    required this.provider,
    required this.encryptedKey,
    required this.iv,
    required this.salt,
    required this.authTag,
    required this.keyVersion,
  });
}

