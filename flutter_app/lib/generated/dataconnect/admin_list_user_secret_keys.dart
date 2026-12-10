part of 'default.dart';

class AdminListUserSecretKeysVariablesBuilder {
  String userUid;

  final FirebaseDataConnect _dataConnect;
  AdminListUserSecretKeysVariablesBuilder(this._dataConnect, {required  this.userUid,});
  Deserializer<AdminListUserSecretKeysData> dataDeserializer = (dynamic json)  => AdminListUserSecretKeysData.fromJson(jsonDecode(json));
  Serializer<AdminListUserSecretKeysVariables> varsSerializer = (AdminListUserSecretKeysVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<AdminListUserSecretKeysData, AdminListUserSecretKeysVariables>> execute() {
    return ref().execute();
  }

  QueryRef<AdminListUserSecretKeysData, AdminListUserSecretKeysVariables> ref() {
    AdminListUserSecretKeysVariables vars= AdminListUserSecretKeysVariables(userUid: userUid,);
    return _dataConnect.query("AdminListUserSecretKeys", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminListUserSecretKeysUserSecretKeys {
  final String provider;
  final String encryptedKey;
  final String iv;
  final String salt;
  final String authTag;
  final int keyVersion;
  AdminListUserSecretKeysUserSecretKeys.fromJson(dynamic json):
  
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

    final AdminListUserSecretKeysUserSecretKeys otherTyped = other as AdminListUserSecretKeysUserSecretKeys;
    return provider == otherTyped.provider && 
    encryptedKey == otherTyped.encryptedKey && 
    iv == otherTyped.iv && 
    salt == otherTyped.salt && 
    authTag == otherTyped.authTag && 
    keyVersion == otherTyped.keyVersion;
    
  }
  @override
  int get hashCode => Object.hashAll([provider.hashCode, encryptedKey.hashCode, iv.hashCode, salt.hashCode, authTag.hashCode, keyVersion.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['provider'] = nativeToJson<String>(provider);
    json['encryptedKey'] = nativeToJson<String>(encryptedKey);
    json['iv'] = nativeToJson<String>(iv);
    json['salt'] = nativeToJson<String>(salt);
    json['authTag'] = nativeToJson<String>(authTag);
    json['keyVersion'] = nativeToJson<int>(keyVersion);
    return json;
  }

  AdminListUserSecretKeysUserSecretKeys({
    required this.provider,
    required this.encryptedKey,
    required this.iv,
    required this.salt,
    required this.authTag,
    required this.keyVersion,
  });
}

@immutable
class AdminListUserSecretKeysData {
  final List<AdminListUserSecretKeysUserSecretKeys> userSecretKeys;
  AdminListUserSecretKeysData.fromJson(dynamic json):
  
  userSecretKeys = (json['userSecretKeys'] as List<dynamic>)
        .map((e) => AdminListUserSecretKeysUserSecretKeys.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminListUserSecretKeysData otherTyped = other as AdminListUserSecretKeysData;
    return userSecretKeys == otherTyped.userSecretKeys;
    
  }
  @override
  int get hashCode => userSecretKeys.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['userSecretKeys'] = userSecretKeys.map((e) => e.toJson()).toList();
    return json;
  }

  AdminListUserSecretKeysData({
    required this.userSecretKeys,
  });
}

@immutable
class AdminListUserSecretKeysVariables {
  final String userUid;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminListUserSecretKeysVariables.fromJson(Map<String, dynamic> json):
  
  userUid = nativeFromJson<String>(json['userUid']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminListUserSecretKeysVariables otherTyped = other as AdminListUserSecretKeysVariables;
    return userUid == otherTyped.userUid;
    
  }
  @override
  int get hashCode => userUid.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['userUid'] = nativeToJson<String>(userUid);
    return json;
  }

  AdminListUserSecretKeysVariables({
    required this.userUid,
  });
}

