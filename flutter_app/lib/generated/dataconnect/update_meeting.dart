part of 'default.dart';

class UpdateMeetingVariablesBuilder {
  String id;
  Optional<String> _title = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _status = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _leadId = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _leadName = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _projectId = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _projectName = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _analysisId = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _summary = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _errorMessage = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _provider = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _transcriptionModel = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _analysisModel = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _audioStoragePath = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _audioFileName = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _audioMimeType = Optional.optional(nativeFromJson, nativeToJson);
  Optional<int> _audioBytes = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _transcriptJson = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _transcriptsJson = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _analysisJson = Optional.optional(nativeFromJson, nativeToJson);

  final FirebaseDataConnect _dataConnect;  UpdateMeetingVariablesBuilder title(String? t) {
   _title.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder status(String? t) {
   _status.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder leadId(String? t) {
   _leadId.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder leadName(String? t) {
   _leadName.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder projectId(String? t) {
   _projectId.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder projectName(String? t) {
   _projectName.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder analysisId(String? t) {
   _analysisId.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder summary(String? t) {
   _summary.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder errorMessage(String? t) {
   _errorMessage.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder provider(String? t) {
   _provider.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder transcriptionModel(String? t) {
   _transcriptionModel.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder analysisModel(String? t) {
   _analysisModel.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder audioStoragePath(String? t) {
   _audioStoragePath.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder audioFileName(String? t) {
   _audioFileName.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder audioMimeType(String? t) {
   _audioMimeType.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder audioBytes(int? t) {
   _audioBytes.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder transcriptJson(String? t) {
   _transcriptJson.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder transcriptsJson(String? t) {
   _transcriptsJson.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder analysisJson(String? t) {
   _analysisJson.value = t;
   return this;
  }

  UpdateMeetingVariablesBuilder(this._dataConnect, {required  this.id,});
  Deserializer<UpdateMeetingData> dataDeserializer = (dynamic json)  => UpdateMeetingData.fromJson(jsonDecode(json));
  Serializer<UpdateMeetingVariables> varsSerializer = (UpdateMeetingVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<UpdateMeetingData, UpdateMeetingVariables>> execute() {
    return ref().execute();
  }

  MutationRef<UpdateMeetingData, UpdateMeetingVariables> ref() {
    UpdateMeetingVariables vars= UpdateMeetingVariables(id: id,title: _title,status: _status,leadId: _leadId,leadName: _leadName,projectId: _projectId,projectName: _projectName,analysisId: _analysisId,summary: _summary,errorMessage: _errorMessage,provider: _provider,transcriptionModel: _transcriptionModel,analysisModel: _analysisModel,audioStoragePath: _audioStoragePath,audioFileName: _audioFileName,audioMimeType: _audioMimeType,audioBytes: _audioBytes,transcriptJson: _transcriptJson,transcriptsJson: _transcriptsJson,analysisJson: _analysisJson,);
    return _dataConnect.mutation("UpdateMeeting", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class UpdateMeetingMeetingUpdate {
  final String id;
  UpdateMeetingMeetingUpdate.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateMeetingMeetingUpdate otherTyped = other as UpdateMeetingMeetingUpdate;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  UpdateMeetingMeetingUpdate({
    required this.id,
  });
}

@immutable
class UpdateMeetingData {
  final UpdateMeetingMeetingUpdate? meeting_update;
  UpdateMeetingData.fromJson(dynamic json):
  
  meeting_update = json['meeting_update'] == null ? null : UpdateMeetingMeetingUpdate.fromJson(json['meeting_update']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateMeetingData otherTyped = other as UpdateMeetingData;
    return meeting_update == otherTyped.meeting_update;
    
  }
  @override
  int get hashCode => meeting_update.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (meeting_update != null) {
      json['meeting_update'] = meeting_update!.toJson();
    }
    return json;
  }

  UpdateMeetingData({
    this.meeting_update,
  });
}

@immutable
class UpdateMeetingVariables {
  final String id;
  late final Optional<String>title;
  late final Optional<String>status;
  late final Optional<String>leadId;
  late final Optional<String>leadName;
  late final Optional<String>projectId;
  late final Optional<String>projectName;
  late final Optional<String>analysisId;
  late final Optional<String>summary;
  late final Optional<String>errorMessage;
  late final Optional<String>provider;
  late final Optional<String>transcriptionModel;
  late final Optional<String>analysisModel;
  late final Optional<String>audioStoragePath;
  late final Optional<String>audioFileName;
  late final Optional<String>audioMimeType;
  late final Optional<int>audioBytes;
  late final Optional<String>transcriptJson;
  late final Optional<String>transcriptsJson;
  late final Optional<String>analysisJson;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  UpdateMeetingVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']) {
  
  
  
    title = Optional.optional(nativeFromJson, nativeToJson);
    title.value = json['title'] == null ? null : nativeFromJson<String>(json['title']);
  
  
    status = Optional.optional(nativeFromJson, nativeToJson);
    status.value = json['status'] == null ? null : nativeFromJson<String>(json['status']);
  
  
    leadId = Optional.optional(nativeFromJson, nativeToJson);
    leadId.value = json['leadId'] == null ? null : nativeFromJson<String>(json['leadId']);
  
  
    leadName = Optional.optional(nativeFromJson, nativeToJson);
    leadName.value = json['leadName'] == null ? null : nativeFromJson<String>(json['leadName']);
  
  
    projectId = Optional.optional(nativeFromJson, nativeToJson);
    projectId.value = json['projectId'] == null ? null : nativeFromJson<String>(json['projectId']);
  
  
    projectName = Optional.optional(nativeFromJson, nativeToJson);
    projectName.value = json['projectName'] == null ? null : nativeFromJson<String>(json['projectName']);
  
  
    analysisId = Optional.optional(nativeFromJson, nativeToJson);
    analysisId.value = json['analysisId'] == null ? null : nativeFromJson<String>(json['analysisId']);
  
  
    summary = Optional.optional(nativeFromJson, nativeToJson);
    summary.value = json['summary'] == null ? null : nativeFromJson<String>(json['summary']);
  
  
    errorMessage = Optional.optional(nativeFromJson, nativeToJson);
    errorMessage.value = json['errorMessage'] == null ? null : nativeFromJson<String>(json['errorMessage']);
  
  
    provider = Optional.optional(nativeFromJson, nativeToJson);
    provider.value = json['provider'] == null ? null : nativeFromJson<String>(json['provider']);
  
  
    transcriptionModel = Optional.optional(nativeFromJson, nativeToJson);
    transcriptionModel.value = json['transcriptionModel'] == null ? null : nativeFromJson<String>(json['transcriptionModel']);
  
  
    analysisModel = Optional.optional(nativeFromJson, nativeToJson);
    analysisModel.value = json['analysisModel'] == null ? null : nativeFromJson<String>(json['analysisModel']);
  
  
    audioStoragePath = Optional.optional(nativeFromJson, nativeToJson);
    audioStoragePath.value = json['audioStoragePath'] == null ? null : nativeFromJson<String>(json['audioStoragePath']);
  
  
    audioFileName = Optional.optional(nativeFromJson, nativeToJson);
    audioFileName.value = json['audioFileName'] == null ? null : nativeFromJson<String>(json['audioFileName']);
  
  
    audioMimeType = Optional.optional(nativeFromJson, nativeToJson);
    audioMimeType.value = json['audioMimeType'] == null ? null : nativeFromJson<String>(json['audioMimeType']);
  
  
    audioBytes = Optional.optional(nativeFromJson, nativeToJson);
    audioBytes.value = json['audioBytes'] == null ? null : nativeFromJson<int>(json['audioBytes']);
  
  
    transcriptJson = Optional.optional(nativeFromJson, nativeToJson);
    transcriptJson.value = json['transcriptJson'] == null ? null : nativeFromJson<String>(json['transcriptJson']);
  
  
    transcriptsJson = Optional.optional(nativeFromJson, nativeToJson);
    transcriptsJson.value = json['transcriptsJson'] == null ? null : nativeFromJson<String>(json['transcriptsJson']);
  
  
    analysisJson = Optional.optional(nativeFromJson, nativeToJson);
    analysisJson.value = json['analysisJson'] == null ? null : nativeFromJson<String>(json['analysisJson']);
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateMeetingVariables otherTyped = other as UpdateMeetingVariables;
    return id == otherTyped.id && 
    title == otherTyped.title && 
    status == otherTyped.status && 
    leadId == otherTyped.leadId && 
    leadName == otherTyped.leadName && 
    projectId == otherTyped.projectId && 
    projectName == otherTyped.projectName && 
    analysisId == otherTyped.analysisId && 
    summary == otherTyped.summary && 
    errorMessage == otherTyped.errorMessage && 
    provider == otherTyped.provider && 
    transcriptionModel == otherTyped.transcriptionModel && 
    analysisModel == otherTyped.analysisModel && 
    audioStoragePath == otherTyped.audioStoragePath && 
    audioFileName == otherTyped.audioFileName && 
    audioMimeType == otherTyped.audioMimeType && 
    audioBytes == otherTyped.audioBytes && 
    transcriptJson == otherTyped.transcriptJson && 
    transcriptsJson == otherTyped.transcriptsJson && 
    analysisJson == otherTyped.analysisJson;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, title.hashCode, status.hashCode, leadId.hashCode, leadName.hashCode, projectId.hashCode, projectName.hashCode, analysisId.hashCode, summary.hashCode, errorMessage.hashCode, provider.hashCode, transcriptionModel.hashCode, analysisModel.hashCode, audioStoragePath.hashCode, audioFileName.hashCode, audioMimeType.hashCode, audioBytes.hashCode, transcriptJson.hashCode, transcriptsJson.hashCode, analysisJson.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    if(title.state == OptionalState.set) {
      json['title'] = title.toJson();
    }
    if(status.state == OptionalState.set) {
      json['status'] = status.toJson();
    }
    if(leadId.state == OptionalState.set) {
      json['leadId'] = leadId.toJson();
    }
    if(leadName.state == OptionalState.set) {
      json['leadName'] = leadName.toJson();
    }
    if(projectId.state == OptionalState.set) {
      json['projectId'] = projectId.toJson();
    }
    if(projectName.state == OptionalState.set) {
      json['projectName'] = projectName.toJson();
    }
    if(analysisId.state == OptionalState.set) {
      json['analysisId'] = analysisId.toJson();
    }
    if(summary.state == OptionalState.set) {
      json['summary'] = summary.toJson();
    }
    if(errorMessage.state == OptionalState.set) {
      json['errorMessage'] = errorMessage.toJson();
    }
    if(provider.state == OptionalState.set) {
      json['provider'] = provider.toJson();
    }
    if(transcriptionModel.state == OptionalState.set) {
      json['transcriptionModel'] = transcriptionModel.toJson();
    }
    if(analysisModel.state == OptionalState.set) {
      json['analysisModel'] = analysisModel.toJson();
    }
    if(audioStoragePath.state == OptionalState.set) {
      json['audioStoragePath'] = audioStoragePath.toJson();
    }
    if(audioFileName.state == OptionalState.set) {
      json['audioFileName'] = audioFileName.toJson();
    }
    if(audioMimeType.state == OptionalState.set) {
      json['audioMimeType'] = audioMimeType.toJson();
    }
    if(audioBytes.state == OptionalState.set) {
      json['audioBytes'] = audioBytes.toJson();
    }
    if(transcriptJson.state == OptionalState.set) {
      json['transcriptJson'] = transcriptJson.toJson();
    }
    if(transcriptsJson.state == OptionalState.set) {
      json['transcriptsJson'] = transcriptsJson.toJson();
    }
    if(analysisJson.state == OptionalState.set) {
      json['analysisJson'] = analysisJson.toJson();
    }
    return json;
  }

  UpdateMeetingVariables({
    required this.id,
    required this.title,
    required this.status,
    required this.leadId,
    required this.leadName,
    required this.projectId,
    required this.projectName,
    required this.analysisId,
    required this.summary,
    required this.errorMessage,
    required this.provider,
    required this.transcriptionModel,
    required this.analysisModel,
    required this.audioStoragePath,
    required this.audioFileName,
    required this.audioMimeType,
    required this.audioBytes,
    required this.transcriptJson,
    required this.transcriptsJson,
    required this.analysisJson,
  });
}

