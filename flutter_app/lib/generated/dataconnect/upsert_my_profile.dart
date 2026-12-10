part of 'default.dart';

class UpsertMyProfileVariablesBuilder {
  String name;
  String email;
  String phone;
  Optional<String> _photoUrl = Optional.optional(nativeFromJson, nativeToJson);

  final FirebaseDataConnect _dataConnect;  UpsertMyProfileVariablesBuilder photoUrl(String? t) {
   _photoUrl.value = t;
   return this;
  }

  UpsertMyProfileVariablesBuilder(this._dataConnect, {required  this.name,required  this.email,required  this.phone,});
  Deserializer<UpsertMyProfileData> dataDeserializer = (dynamic json)  => UpsertMyProfileData.fromJson(jsonDecode(json));
  Serializer<UpsertMyProfileVariables> varsSerializer = (UpsertMyProfileVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<UpsertMyProfileData, UpsertMyProfileVariables>> execute() {
    return ref().execute();
  }

  MutationRef<UpsertMyProfileData, UpsertMyProfileVariables> ref() {
    UpsertMyProfileVariables vars= UpsertMyProfileVariables(name: name,email: email,phone: phone,photoUrl: _photoUrl,);
    return _dataConnect.mutation("UpsertMyProfile", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class UpsertMyProfileUserProfileUpsert {
  final String uid;
  UpsertMyProfileUserProfileUpsert.fromJson(dynamic json):
  
  uid = nativeFromJson<String>(json['uid']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpsertMyProfileUserProfileUpsert otherTyped = other as UpsertMyProfileUserProfileUpsert;
    return uid == otherTyped.uid;
    
  }
  @override
  int get hashCode => uid.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['uid'] = nativeToJson<String>(uid);
    return json;
  }

  UpsertMyProfileUserProfileUpsert({
    required this.uid,
  });
}

@immutable
class UpsertMyProfileData {
  final UpsertMyProfileUserProfileUpsert userProfile_upsert;
  UpsertMyProfileData.fromJson(dynamic json):
  
  userProfile_upsert = UpsertMyProfileUserProfileUpsert.fromJson(json['userProfile_upsert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpsertMyProfileData otherTyped = other as UpsertMyProfileData;
    return userProfile_upsert == otherTyped.userProfile_upsert;
    
  }
  @override
  int get hashCode => userProfile_upsert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['userProfile_upsert'] = userProfile_upsert.toJson();
    return json;
  }

  UpsertMyProfileData({
    required this.userProfile_upsert,
  });
}

@immutable
class UpsertMyProfileVariables {
  final String name;
  final String email;
  final String phone;
  late final Optional<String>photoUrl;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  UpsertMyProfileVariables.fromJson(Map<String, dynamic> json):
  
  name = nativeFromJson<String>(json['name']),
  email = nativeFromJson<String>(json['email']),
  phone = nativeFromJson<String>(json['phone']) {
  
  
  
  
  
    photoUrl = Optional.optional(nativeFromJson, nativeToJson);
    photoUrl.value = json['photoUrl'] == null ? null : nativeFromJson<String>(json['photoUrl']);
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpsertMyProfileVariables otherTyped = other as UpsertMyProfileVariables;
    return name == otherTyped.name && 
    email == otherTyped.email && 
    phone == otherTyped.phone && 
    photoUrl == otherTyped.photoUrl;
    
  }
  @override
  int get hashCode => Object.hashAll([name.hashCode, email.hashCode, phone.hashCode, photoUrl.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['name'] = nativeToJson<String>(name);
    json['email'] = nativeToJson<String>(email);
    json['phone'] = nativeToJson<String>(phone);
    if(photoUrl.state == OptionalState.set) {
      json['photoUrl'] = photoUrl.toJson();
    }
    return json;
  }

  UpsertMyProfileVariables({
    required this.name,
    required this.email,
    required this.phone,
    required this.photoUrl,
  });
}

