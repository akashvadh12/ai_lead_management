part of 'default.dart';

class AdminUpsertUserProfileVariablesBuilder {
  String uid;
  String name;
  String email;
  String phone;
  String status;

  final FirebaseDataConnect _dataConnect;
  AdminUpsertUserProfileVariablesBuilder(this._dataConnect, {required  this.uid,required  this.name,required  this.email,required  this.phone,required  this.status,});
  Deserializer<AdminUpsertUserProfileData> dataDeserializer = (dynamic json)  => AdminUpsertUserProfileData.fromJson(jsonDecode(json));
  Serializer<AdminUpsertUserProfileVariables> varsSerializer = (AdminUpsertUserProfileVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminUpsertUserProfileData, AdminUpsertUserProfileVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminUpsertUserProfileData, AdminUpsertUserProfileVariables> ref() {
    AdminUpsertUserProfileVariables vars= AdminUpsertUserProfileVariables(uid: uid,name: name,email: email,phone: phone,status: status,);
    return _dataConnect.mutation("AdminUpsertUserProfile", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminUpsertUserProfileUserProfileUpsert {
  final String uid;
  AdminUpsertUserProfileUserProfileUpsert.fromJson(dynamic json):
  
  uid = nativeFromJson<String>(json['uid']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertUserProfileUserProfileUpsert otherTyped = other as AdminUpsertUserProfileUserProfileUpsert;
    return uid == otherTyped.uid;
    
  }
  @override
  int get hashCode => uid.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['uid'] = nativeToJson<String>(uid);
    return json;
  }

  AdminUpsertUserProfileUserProfileUpsert({
    required this.uid,
  });
}

@immutable
class AdminUpsertUserProfileData {
  final AdminUpsertUserProfileUserProfileUpsert userProfile_upsert;
  AdminUpsertUserProfileData.fromJson(dynamic json):
  
  userProfile_upsert = AdminUpsertUserProfileUserProfileUpsert.fromJson(json['userProfile_upsert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertUserProfileData otherTyped = other as AdminUpsertUserProfileData;
    return userProfile_upsert == otherTyped.userProfile_upsert;
    
  }
  @override
  int get hashCode => userProfile_upsert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['userProfile_upsert'] = userProfile_upsert.toJson();
    return json;
  }

  AdminUpsertUserProfileData({
    required this.userProfile_upsert,
  });
}

@immutable
class AdminUpsertUserProfileVariables {
  final String uid;
  final String name;
  final String email;
  final String phone;
  final String status;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminUpsertUserProfileVariables.fromJson(Map<String, dynamic> json):
  
  uid = nativeFromJson<String>(json['uid']),
  name = nativeFromJson<String>(json['name']),
  email = nativeFromJson<String>(json['email']),
  phone = nativeFromJson<String>(json['phone']),
  status = nativeFromJson<String>(json['status']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpsertUserProfileVariables otherTyped = other as AdminUpsertUserProfileVariables;
    return uid == otherTyped.uid && 
    name == otherTyped.name && 
    email == otherTyped.email && 
    phone == otherTyped.phone && 
    status == otherTyped.status;
    
  }
  @override
  int get hashCode => Object.hashAll([uid.hashCode, name.hashCode, email.hashCode, phone.hashCode, status.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['uid'] = nativeToJson<String>(uid);
    json['name'] = nativeToJson<String>(name);
    json['email'] = nativeToJson<String>(email);
    json['phone'] = nativeToJson<String>(phone);
    json['status'] = nativeToJson<String>(status);
    return json;
  }

  AdminUpsertUserProfileVariables({
    required this.uid,
    required this.name,
    required this.email,
    required this.phone,
    required this.status,
  });
}

