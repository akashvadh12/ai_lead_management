part of 'default.dart';

class UpdateMyPreferencesVariablesBuilder {
  Optional<String> _themeMode = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _activeOrganizationId = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _aiProvider = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _aiBaseUrl = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _aiTranscriptionModel = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _aiAnalysisModel = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _aiSpeechModel = Optional.optional(nativeFromJson, nativeToJson);

  final FirebaseDataConnect _dataConnect;
  UpdateMyPreferencesVariablesBuilder themeMode(String? t) {
   _themeMode.value = t;
   return this;
  }
  UpdateMyPreferencesVariablesBuilder activeOrganizationId(String? t) {
   _activeOrganizationId.value = t;
   return this;
  }
  UpdateMyPreferencesVariablesBuilder aiProvider(String? t) {
   _aiProvider.value = t;
   return this;
  }
  UpdateMyPreferencesVariablesBuilder aiBaseUrl(String? t) {
   _aiBaseUrl.value = t;
   return this;
  }
  UpdateMyPreferencesVariablesBuilder aiTranscriptionModel(String? t) {
   _aiTranscriptionModel.value = t;
   return this;
  }
  UpdateMyPreferencesVariablesBuilder aiAnalysisModel(String? t) {
   _aiAnalysisModel.value = t;
   return this;
  }
  UpdateMyPreferencesVariablesBuilder aiSpeechModel(String? t) {
   _aiSpeechModel.value = t;
   return this;
  }

  UpdateMyPreferencesVariablesBuilder(this._dataConnect, );
  Deserializer<UpdateMyPreferencesData> dataDeserializer = (dynamic json)  => UpdateMyPreferencesData.fromJson(jsonDecode(json));
  Serializer<UpdateMyPreferencesVariables> varsSerializer = (UpdateMyPreferencesVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<UpdateMyPreferencesData, UpdateMyPreferencesVariables>> execute() {
    return ref().execute();
  }

  MutationRef<UpdateMyPreferencesData, UpdateMyPreferencesVariables> ref() {
    UpdateMyPreferencesVariables vars= UpdateMyPreferencesVariables(themeMode: _themeMode,activeOrganizationId: _activeOrganizationId,aiProvider: _aiProvider,aiBaseUrl: _aiBaseUrl,aiTranscriptionModel: _aiTranscriptionModel,aiAnalysisModel: _aiAnalysisModel,aiSpeechModel: _aiSpeechModel,);
    return _dataConnect.mutation("UpdateMyPreferences", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class UpdateMyPreferencesUserProfileUpdate {
  final String uid;
  UpdateMyPreferencesUserProfileUpdate.fromJson(dynamic json):
  
  uid = nativeFromJson<String>(json['uid']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateMyPreferencesUserProfileUpdate otherTyped = other as UpdateMyPreferencesUserProfileUpdate;
    return uid == otherTyped.uid;
    
  }
  @override
  int get hashCode => uid.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['uid'] = nativeToJson<String>(uid);
    return json;
  }

  UpdateMyPreferencesUserProfileUpdate({
    required this.uid,
  });
}

@immutable
class UpdateMyPreferencesData {
  final UpdateMyPreferencesUserProfileUpdate? userProfile_update;
  UpdateMyPreferencesData.fromJson(dynamic json):
  
  userProfile_update = json['userProfile_update'] == null ? null : UpdateMyPreferencesUserProfileUpdate.fromJson(json['userProfile_update']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateMyPreferencesData otherTyped = other as UpdateMyPreferencesData;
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

  UpdateMyPreferencesData({
    this.userProfile_update,
  });
}

@immutable
class UpdateMyPreferencesVariables {
  late final Optional<String>themeMode;
  late final Optional<String>activeOrganizationId;
  late final Optional<String>aiProvider;
  late final Optional<String>aiBaseUrl;
  late final Optional<String>aiTranscriptionModel;
  late final Optional<String>aiAnalysisModel;
  late final Optional<String>aiSpeechModel;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  UpdateMyPreferencesVariables.fromJson(Map<String, dynamic> json) {
  
  
    themeMode = Optional.optional(nativeFromJson, nativeToJson);
    themeMode.value = json['themeMode'] == null ? null : nativeFromJson<String>(json['themeMode']);
  
  
    activeOrganizationId = Optional.optional(nativeFromJson, nativeToJson);
    activeOrganizationId.value = json['activeOrganizationId'] == null ? null : nativeFromJson<String>(json['activeOrganizationId']);
  
  
    aiProvider = Optional.optional(nativeFromJson, nativeToJson);
    aiProvider.value = json['aiProvider'] == null ? null : nativeFromJson<String>(json['aiProvider']);
  
  
    aiBaseUrl = Optional.optional(nativeFromJson, nativeToJson);
    aiBaseUrl.value = json['aiBaseUrl'] == null ? null : nativeFromJson<String>(json['aiBaseUrl']);
  
  
    aiTranscriptionModel = Optional.optional(nativeFromJson, nativeToJson);
    aiTranscriptionModel.value = json['aiTranscriptionModel'] == null ? null : nativeFromJson<String>(json['aiTranscriptionModel']);
  
  
    aiAnalysisModel = Optional.optional(nativeFromJson, nativeToJson);
    aiAnalysisModel.value = json['aiAnalysisModel'] == null ? null : nativeFromJson<String>(json['aiAnalysisModel']);
  
  
    aiSpeechModel = Optional.optional(nativeFromJson, nativeToJson);
    aiSpeechModel.value = json['aiSpeechModel'] == null ? null : nativeFromJson<String>(json['aiSpeechModel']);
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateMyPreferencesVariables otherTyped = other as UpdateMyPreferencesVariables;
    return themeMode == otherTyped.themeMode && 
    activeOrganizationId == otherTyped.activeOrganizationId && 
    aiProvider == otherTyped.aiProvider && 
    aiBaseUrl == otherTyped.aiBaseUrl && 
    aiTranscriptionModel == otherTyped.aiTranscriptionModel && 
    aiAnalysisModel == otherTyped.aiAnalysisModel && 
    aiSpeechModel == otherTyped.aiSpeechModel;
    
  }
  @override
  int get hashCode => Object.hashAll([themeMode.hashCode, activeOrganizationId.hashCode, aiProvider.hashCode, aiBaseUrl.hashCode, aiTranscriptionModel.hashCode, aiAnalysisModel.hashCode, aiSpeechModel.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if(themeMode.state == OptionalState.set) {
      json['themeMode'] = themeMode.toJson();
    }
    if(activeOrganizationId.state == OptionalState.set) {
      json['activeOrganizationId'] = activeOrganizationId.toJson();
    }
    if(aiProvider.state == OptionalState.set) {
      json['aiProvider'] = aiProvider.toJson();
    }
    if(aiBaseUrl.state == OptionalState.set) {
      json['aiBaseUrl'] = aiBaseUrl.toJson();
    }
    if(aiTranscriptionModel.state == OptionalState.set) {
      json['aiTranscriptionModel'] = aiTranscriptionModel.toJson();
    }
    if(aiAnalysisModel.state == OptionalState.set) {
      json['aiAnalysisModel'] = aiAnalysisModel.toJson();
    }
    if(aiSpeechModel.state == OptionalState.set) {
      json['aiSpeechModel'] = aiSpeechModel.toJson();
    }
    return json;
  }

  UpdateMyPreferencesVariables({
    required this.themeMode,
    required this.activeOrganizationId,
    required this.aiProvider,
    required this.aiBaseUrl,
    required this.aiTranscriptionModel,
    required this.aiAnalysisModel,
    required this.aiSpeechModel,
  });
}

