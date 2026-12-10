part of 'default.dart';

class GetMyProfileVariablesBuilder {
  
  final FirebaseDataConnect _dataConnect;
  GetMyProfileVariablesBuilder(this._dataConnect, );
  Deserializer<GetMyProfileData> dataDeserializer = (dynamic json)  => GetMyProfileData.fromJson(jsonDecode(json));
  
  Future<QueryResult<GetMyProfileData, void>> execute() {
    return ref().execute();
  }

  QueryRef<GetMyProfileData, void> ref() {
    
    return _dataConnect.query("GetMyProfile", dataDeserializer, emptySerializer, null);
  }
}

@immutable
class GetMyProfileUserProfile {
  final String uid;
  final String name;
  final String email;
  final String phone;
  final String? photoUrl;
  final String status;
  final String themeMode;
  final String? activeOrganizationId;
  final String aiProvider;
  final String aiBaseUrl;
  final String aiTranscriptionModel;
  final String aiAnalysisModel;
  final String aiSpeechModel;
  final Timestamp createdAt;
  final Timestamp updatedAt;
  GetMyProfileUserProfile.fromJson(dynamic json):
  
  uid = nativeFromJson<String>(json['uid']),
  name = nativeFromJson<String>(json['name']),
  email = nativeFromJson<String>(json['email']),
  phone = nativeFromJson<String>(json['phone']),
  photoUrl = json['photoUrl'] == null ? null : nativeFromJson<String>(json['photoUrl']),
  status = nativeFromJson<String>(json['status']),
  themeMode = nativeFromJson<String>(json['themeMode']),
  activeOrganizationId = json['activeOrganizationId'] == null ? null : nativeFromJson<String>(json['activeOrganizationId']),
  aiProvider = nativeFromJson<String>(json['aiProvider']),
  aiBaseUrl = nativeFromJson<String>(json['aiBaseUrl']),
  aiTranscriptionModel = nativeFromJson<String>(json['aiTranscriptionModel']),
  aiAnalysisModel = nativeFromJson<String>(json['aiAnalysisModel']),
  aiSpeechModel = nativeFromJson<String>(json['aiSpeechModel']),
  createdAt = Timestamp.fromJson(json['createdAt']),
  updatedAt = Timestamp.fromJson(json['updatedAt']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetMyProfileUserProfile otherTyped = other as GetMyProfileUserProfile;
    return uid == otherTyped.uid && 
    name == otherTyped.name && 
    email == otherTyped.email && 
    phone == otherTyped.phone && 
    photoUrl == otherTyped.photoUrl && 
    status == otherTyped.status && 
    themeMode == otherTyped.themeMode && 
    activeOrganizationId == otherTyped.activeOrganizationId && 
    aiProvider == otherTyped.aiProvider && 
    aiBaseUrl == otherTyped.aiBaseUrl && 
    aiTranscriptionModel == otherTyped.aiTranscriptionModel && 
    aiAnalysisModel == otherTyped.aiAnalysisModel && 
    aiSpeechModel == otherTyped.aiSpeechModel && 
    createdAt == otherTyped.createdAt && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([uid.hashCode, name.hashCode, email.hashCode, phone.hashCode, photoUrl.hashCode, status.hashCode, themeMode.hashCode, activeOrganizationId.hashCode, aiProvider.hashCode, aiBaseUrl.hashCode, aiTranscriptionModel.hashCode, aiAnalysisModel.hashCode, aiSpeechModel.hashCode, createdAt.hashCode, updatedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['uid'] = nativeToJson<String>(uid);
    json['name'] = nativeToJson<String>(name);
    json['email'] = nativeToJson<String>(email);
    json['phone'] = nativeToJson<String>(phone);
    if (photoUrl != null) {
      json['photoUrl'] = nativeToJson<String?>(photoUrl);
    }
    json['status'] = nativeToJson<String>(status);
    json['themeMode'] = nativeToJson<String>(themeMode);
    if (activeOrganizationId != null) {
      json['activeOrganizationId'] = nativeToJson<String?>(activeOrganizationId);
    }
    json['aiProvider'] = nativeToJson<String>(aiProvider);
    json['aiBaseUrl'] = nativeToJson<String>(aiBaseUrl);
    json['aiTranscriptionModel'] = nativeToJson<String>(aiTranscriptionModel);
    json['aiAnalysisModel'] = nativeToJson<String>(aiAnalysisModel);
    json['aiSpeechModel'] = nativeToJson<String>(aiSpeechModel);
    json['createdAt'] = createdAt.toJson();
    json['updatedAt'] = updatedAt.toJson();
    return json;
  }

  GetMyProfileUserProfile({
    required this.uid,
    required this.name,
    required this.email,
    required this.phone,
    this.photoUrl,
    required this.status,
    required this.themeMode,
    this.activeOrganizationId,
    required this.aiProvider,
    required this.aiBaseUrl,
    required this.aiTranscriptionModel,
    required this.aiAnalysisModel,
    required this.aiSpeechModel,
    required this.createdAt,
    required this.updatedAt,
  });
}

@immutable
class GetMyProfileData {
  final GetMyProfileUserProfile? userProfile;
  GetMyProfileData.fromJson(dynamic json):
  
  userProfile = json['userProfile'] == null ? null : GetMyProfileUserProfile.fromJson(json['userProfile']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetMyProfileData otherTyped = other as GetMyProfileData;
    return userProfile == otherTyped.userProfile;
    
  }
  @override
  int get hashCode => userProfile.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (userProfile != null) {
      json['userProfile'] = userProfile!.toJson();
    }
    return json;
  }

  GetMyProfileData({
    this.userProfile,
  });
}

