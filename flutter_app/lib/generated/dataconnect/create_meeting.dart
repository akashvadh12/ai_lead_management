part of 'default.dart';

class CreateMeetingVariablesBuilder {
  String organizationId;
  Optional<String> _leadId = Optional.optional(nativeFromJson, nativeToJson);
  String leadName;
  Optional<String> _projectId = Optional.optional(nativeFromJson, nativeToJson);
  String projectName;
  String title;
  String status;
  String source;
  String language;
  int durationSeconds;
  String provider;
  Optional<String> _transcriptionModel = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _analysisModel = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _transcriptJson = Optional.optional(nativeFromJson, nativeToJson);
  String createdByName;

  final FirebaseDataConnect _dataConnect;  CreateMeetingVariablesBuilder leadId(String? t) {
   _leadId.value = t;
   return this;
  }
  CreateMeetingVariablesBuilder projectId(String? t) {
   _projectId.value = t;
   return this;
  }
  CreateMeetingVariablesBuilder transcriptionModel(String? t) {
   _transcriptionModel.value = t;
   return this;
  }
  CreateMeetingVariablesBuilder analysisModel(String? t) {
   _analysisModel.value = t;
   return this;
  }
  CreateMeetingVariablesBuilder transcriptJson(String? t) {
   _transcriptJson.value = t;
   return this;
  }

  CreateMeetingVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.leadName,required  this.projectName,required  this.title,required  this.status,required  this.source,required  this.language,required  this.durationSeconds,required  this.provider,required  this.createdByName,});
  Deserializer<CreateMeetingData> dataDeserializer = (dynamic json)  => CreateMeetingData.fromJson(jsonDecode(json));
  Serializer<CreateMeetingVariables> varsSerializer = (CreateMeetingVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<CreateMeetingData, CreateMeetingVariables>> execute() {
    return ref().execute();
  }

  MutationRef<CreateMeetingData, CreateMeetingVariables> ref() {
    CreateMeetingVariables vars= CreateMeetingVariables(organizationId: organizationId,leadId: _leadId,leadName: leadName,projectId: _projectId,projectName: projectName,title: title,status: status,source: source,language: language,durationSeconds: durationSeconds,provider: provider,transcriptionModel: _transcriptionModel,analysisModel: _analysisModel,transcriptJson: _transcriptJson,createdByName: createdByName,);
    return _dataConnect.mutation("CreateMeeting", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class CreateMeetingMeetingInsert {
  final String id;
  CreateMeetingMeetingInsert.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateMeetingMeetingInsert otherTyped = other as CreateMeetingMeetingInsert;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  CreateMeetingMeetingInsert({
    required this.id,
  });
}

@immutable
class CreateMeetingData {
  final CreateMeetingMeetingInsert meeting_insert;
  CreateMeetingData.fromJson(dynamic json):
  
  meeting_insert = CreateMeetingMeetingInsert.fromJson(json['meeting_insert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateMeetingData otherTyped = other as CreateMeetingData;
    return meeting_insert == otherTyped.meeting_insert;
    
  }
  @override
  int get hashCode => meeting_insert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['meeting_insert'] = meeting_insert.toJson();
    return json;
  }

  CreateMeetingData({
    required this.meeting_insert,
  });
}

@immutable
class CreateMeetingVariables {
  final String organizationId;
  late final Optional<String>leadId;
  final String leadName;
  late final Optional<String>projectId;
  final String projectName;
  final String title;
  final String status;
  final String source;
  final String language;
  final int durationSeconds;
  final String provider;
  late final Optional<String>transcriptionModel;
  late final Optional<String>analysisModel;
  late final Optional<String>transcriptJson;
  final String createdByName;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  CreateMeetingVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  leadName = nativeFromJson<String>(json['leadName']),
  projectName = nativeFromJson<String>(json['projectName']),
  title = nativeFromJson<String>(json['title']),
  status = nativeFromJson<String>(json['status']),
  source = nativeFromJson<String>(json['source']),
  language = nativeFromJson<String>(json['language']),
  durationSeconds = nativeFromJson<int>(json['durationSeconds']),
  provider = nativeFromJson<String>(json['provider']),
  createdByName = nativeFromJson<String>(json['createdByName']) {
  
  
  
    leadId = Optional.optional(nativeFromJson, nativeToJson);
    leadId.value = json['leadId'] == null ? null : nativeFromJson<String>(json['leadId']);
  
  
  
    projectId = Optional.optional(nativeFromJson, nativeToJson);
    projectId.value = json['projectId'] == null ? null : nativeFromJson<String>(json['projectId']);
  
  
  
  
  
  
  
  
  
    transcriptionModel = Optional.optional(nativeFromJson, nativeToJson);
    transcriptionModel.value = json['transcriptionModel'] == null ? null : nativeFromJson<String>(json['transcriptionModel']);
  
  
    analysisModel = Optional.optional(nativeFromJson, nativeToJson);
    analysisModel.value = json['analysisModel'] == null ? null : nativeFromJson<String>(json['analysisModel']);
  
  
    transcriptJson = Optional.optional(nativeFromJson, nativeToJson);
    transcriptJson.value = json['transcriptJson'] == null ? null : nativeFromJson<String>(json['transcriptJson']);
  
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateMeetingVariables otherTyped = other as CreateMeetingVariables;
    return organizationId == otherTyped.organizationId && 
    leadId == otherTyped.leadId && 
    leadName == otherTyped.leadName && 
    projectId == otherTyped.projectId && 
    projectName == otherTyped.projectName && 
    title == otherTyped.title && 
    status == otherTyped.status && 
    source == otherTyped.source && 
    language == otherTyped.language && 
    durationSeconds == otherTyped.durationSeconds && 
    provider == otherTyped.provider && 
    transcriptionModel == otherTyped.transcriptionModel && 
    analysisModel == otherTyped.analysisModel && 
    transcriptJson == otherTyped.transcriptJson && 
    createdByName == otherTyped.createdByName;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, leadId.hashCode, leadName.hashCode, projectId.hashCode, projectName.hashCode, title.hashCode, status.hashCode, source.hashCode, language.hashCode, durationSeconds.hashCode, provider.hashCode, transcriptionModel.hashCode, analysisModel.hashCode, transcriptJson.hashCode, createdByName.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    if(leadId.state == OptionalState.set) {
      json['leadId'] = leadId.toJson();
    }
    json['leadName'] = nativeToJson<String>(leadName);
    if(projectId.state == OptionalState.set) {
      json['projectId'] = projectId.toJson();
    }
    json['projectName'] = nativeToJson<String>(projectName);
    json['title'] = nativeToJson<String>(title);
    json['status'] = nativeToJson<String>(status);
    json['source'] = nativeToJson<String>(source);
    json['language'] = nativeToJson<String>(language);
    json['durationSeconds'] = nativeToJson<int>(durationSeconds);
    json['provider'] = nativeToJson<String>(provider);
    if(transcriptionModel.state == OptionalState.set) {
      json['transcriptionModel'] = transcriptionModel.toJson();
    }
    if(analysisModel.state == OptionalState.set) {
      json['analysisModel'] = analysisModel.toJson();
    }
    if(transcriptJson.state == OptionalState.set) {
      json['transcriptJson'] = transcriptJson.toJson();
    }
    json['createdByName'] = nativeToJson<String>(createdByName);
    return json;
  }

  CreateMeetingVariables({
    required this.organizationId,
    required this.leadId,
    required this.leadName,
    required this.projectId,
    required this.projectName,
    required this.title,
    required this.status,
    required this.source,
    required this.language,
    required this.durationSeconds,
    required this.provider,
    required this.transcriptionModel,
    required this.analysisModel,
    required this.transcriptJson,
    required this.createdByName,
  });
}

