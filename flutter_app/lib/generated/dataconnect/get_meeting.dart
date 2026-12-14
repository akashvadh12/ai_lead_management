part of 'default.dart';

class GetMeetingVariablesBuilder {
  String id;

  final FirebaseDataConnect _dataConnect;
  GetMeetingVariablesBuilder(this._dataConnect, {required  this.id,});
  Deserializer<GetMeetingData> dataDeserializer = (dynamic json)  => GetMeetingData.fromJson(jsonDecode(json));
  Serializer<GetMeetingVariables> varsSerializer = (GetMeetingVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<GetMeetingData, GetMeetingVariables>> execute() {
    return ref().execute();
  }

  QueryRef<GetMeetingData, GetMeetingVariables> ref() {
    GetMeetingVariables vars= GetMeetingVariables(id: id,);
    return _dataConnect.query("GetMeeting", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class GetMeetingMeeting {
  final String id;
  final String organizationId;
  final String? leadId;
  final GetMeetingMeetingLead? lead;
  final String? projectId;
  final GetMeetingMeetingProject? project;
  final String title;
  final String status;
  final String source;
  final String language;
  final int durationSeconds;
  final String summary;
  final String errorMessage;
  final String? audioStoragePath;
  final String? audioFileName;
  final String? audioMimeType;
  final int? audioBytes;
  final String? createdByUid;
  final GetMeetingMeetingCreatedBy? createdBy;
  final Timestamp createdAt;
  final String? updatedByUid;
  final Timestamp updatedAt;
  final List<GetMeetingMeetingMeetingTranscriptsOnMeeting> meetingTranscripts_on_meeting;
  final List<GetMeetingMeetingAiAnalysesOnMeeting> aiAnalyses_on_meeting;
  GetMeetingMeeting.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  leadId = json['leadId'] == null ? null : nativeFromJson<String>(json['leadId']),
  lead = json['lead'] == null ? null : GetMeetingMeetingLead.fromJson(json['lead']),
  projectId = json['projectId'] == null ? null : nativeFromJson<String>(json['projectId']),
  project = json['project'] == null ? null : GetMeetingMeetingProject.fromJson(json['project']),
  title = nativeFromJson<String>(json['title']),
  status = nativeFromJson<String>(json['status']),
  source = nativeFromJson<String>(json['source']),
  language = nativeFromJson<String>(json['language']),
  durationSeconds = nativeFromJson<int>(json['durationSeconds']),
  summary = nativeFromJson<String>(json['summary']),
  errorMessage = nativeFromJson<String>(json['errorMessage']),
  audioStoragePath = json['audioStoragePath'] == null ? null : nativeFromJson<String>(json['audioStoragePath']),
  audioFileName = json['audioFileName'] == null ? null : nativeFromJson<String>(json['audioFileName']),
  audioMimeType = json['audioMimeType'] == null ? null : nativeFromJson<String>(json['audioMimeType']),
  audioBytes = json['audioBytes'] == null ? null : nativeFromJson<int>(json['audioBytes']),
  createdByUid = json['createdByUid'] == null ? null : nativeFromJson<String>(json['createdByUid']),
  createdBy = json['createdBy'] == null ? null : GetMeetingMeetingCreatedBy.fromJson(json['createdBy']),
  createdAt = Timestamp.fromJson(json['createdAt']),
  updatedByUid = json['updatedByUid'] == null ? null : nativeFromJson<String>(json['updatedByUid']),
  updatedAt = Timestamp.fromJson(json['updatedAt']),
  meetingTranscripts_on_meeting = (json['meetingTranscripts_on_meeting'] as List<dynamic>)
        .map((e) => GetMeetingMeetingMeetingTranscriptsOnMeeting.fromJson(e))
        .toList(),
  aiAnalyses_on_meeting = (json['aiAnalyses_on_meeting'] as List<dynamic>)
        .map((e) => GetMeetingMeetingAiAnalysesOnMeeting.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetMeetingMeeting otherTyped = other as GetMeetingMeeting;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    leadId == otherTyped.leadId && 
    lead == otherTyped.lead && 
    projectId == otherTyped.projectId && 
    project == otherTyped.project && 
    title == otherTyped.title && 
    status == otherTyped.status && 
    source == otherTyped.source && 
    language == otherTyped.language && 
    durationSeconds == otherTyped.durationSeconds && 
    summary == otherTyped.summary && 
    errorMessage == otherTyped.errorMessage && 
    audioStoragePath == otherTyped.audioStoragePath && 
    audioFileName == otherTyped.audioFileName && 
    audioMimeType == otherTyped.audioMimeType && 
    audioBytes == otherTyped.audioBytes && 
    createdByUid == otherTyped.createdByUid && 
    createdBy == otherTyped.createdBy && 
    createdAt == otherTyped.createdAt && 
    updatedByUid == otherTyped.updatedByUid && 
    updatedAt == otherTyped.updatedAt && 
    meetingTranscripts_on_meeting == otherTyped.meetingTranscripts_on_meeting && 
    aiAnalyses_on_meeting == otherTyped.aiAnalyses_on_meeting;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, leadId.hashCode, lead.hashCode, projectId.hashCode, project.hashCode, title.hashCode, status.hashCode, source.hashCode, language.hashCode, durationSeconds.hashCode, summary.hashCode, errorMessage.hashCode, audioStoragePath.hashCode, audioFileName.hashCode, audioMimeType.hashCode, audioBytes.hashCode, createdByUid.hashCode, createdBy.hashCode, createdAt.hashCode, updatedByUid.hashCode, updatedAt.hashCode, meetingTranscripts_on_meeting.hashCode, aiAnalyses_on_meeting.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    if (leadId != null) {
      json['leadId'] = nativeToJson<String?>(leadId);
    }
    if (lead != null) {
      json['lead'] = lead!.toJson();
    }
    if (projectId != null) {
      json['projectId'] = nativeToJson<String?>(projectId);
    }
    if (project != null) {
      json['project'] = project!.toJson();
    }
    json['title'] = nativeToJson<String>(title);
    json['status'] = nativeToJson<String>(status);
    json['source'] = nativeToJson<String>(source);
    json['language'] = nativeToJson<String>(language);
    json['durationSeconds'] = nativeToJson<int>(durationSeconds);
    json['summary'] = nativeToJson<String>(summary);
    json['errorMessage'] = nativeToJson<String>(errorMessage);
    if (audioStoragePath != null) {
      json['audioStoragePath'] = nativeToJson<String?>(audioStoragePath);
    }
    if (audioFileName != null) {
      json['audioFileName'] = nativeToJson<String?>(audioFileName);
    }
    if (audioMimeType != null) {
      json['audioMimeType'] = nativeToJson<String?>(audioMimeType);
    }
    if (audioBytes != null) {
      json['audioBytes'] = nativeToJson<int?>(audioBytes);
    }
    if (createdByUid != null) {
      json['createdByUid'] = nativeToJson<String?>(createdByUid);
    }
    if (createdBy != null) {
      json['createdBy'] = createdBy!.toJson();
    }
    json['createdAt'] = createdAt.toJson();
    if (updatedByUid != null) {
      json['updatedByUid'] = nativeToJson<String?>(updatedByUid);
    }
    json['updatedAt'] = updatedAt.toJson();
    json['meetingTranscripts_on_meeting'] = meetingTranscripts_on_meeting.map((e) => e.toJson()).toList();
    json['aiAnalyses_on_meeting'] = aiAnalyses_on_meeting.map((e) => e.toJson()).toList();
    return json;
  }

  GetMeetingMeeting({
    required this.id,
    required this.organizationId,
    this.leadId,
    this.lead,
    this.projectId,
    this.project,
    required this.title,
    required this.status,
    required this.source,
    required this.language,
    required this.durationSeconds,
    required this.summary,
    required this.errorMessage,
    this.audioStoragePath,
    this.audioFileName,
    this.audioMimeType,
    this.audioBytes,
    this.createdByUid,
    this.createdBy,
    required this.createdAt,
    this.updatedByUid,
    required this.updatedAt,
    required this.meetingTranscripts_on_meeting,
    required this.aiAnalyses_on_meeting,
  });
}

@immutable
class GetMeetingMeetingLead {
  final String name;
  GetMeetingMeetingLead.fromJson(dynamic json):
  
  name = nativeFromJson<String>(json['name']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetMeetingMeetingLead otherTyped = other as GetMeetingMeetingLead;
    return name == otherTyped.name;
    
  }
  @override
  int get hashCode => name.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['name'] = nativeToJson<String>(name);
    return json;
  }

  GetMeetingMeetingLead({
    required this.name,
  });
}

@immutable
class GetMeetingMeetingProject {
  final String name;
  GetMeetingMeetingProject.fromJson(dynamic json):
  
  name = nativeFromJson<String>(json['name']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetMeetingMeetingProject otherTyped = other as GetMeetingMeetingProject;
    return name == otherTyped.name;
    
  }
  @override
  int get hashCode => name.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['name'] = nativeToJson<String>(name);
    return json;
  }

  GetMeetingMeetingProject({
    required this.name,
  });
}

@immutable
class GetMeetingMeetingCreatedBy {
  final String name;
  GetMeetingMeetingCreatedBy.fromJson(dynamic json):
  
  name = nativeFromJson<String>(json['name']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetMeetingMeetingCreatedBy otherTyped = other as GetMeetingMeetingCreatedBy;
    return name == otherTyped.name;
    
  }
  @override
  int get hashCode => name.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['name'] = nativeToJson<String>(name);
    return json;
  }

  GetMeetingMeetingCreatedBy({
    required this.name,
  });
}

@immutable
class GetMeetingMeetingMeetingTranscriptsOnMeeting {
  final String language;
  final bool isPrimary;
  final AnyValue transcript;
  final String provider;
  final String model;
  GetMeetingMeetingMeetingTranscriptsOnMeeting.fromJson(dynamic json):
  
  language = nativeFromJson<String>(json['language']),
  isPrimary = nativeFromJson<bool>(json['isPrimary']),
  transcript = AnyValue.fromJson(json['transcript']),
  provider = nativeFromJson<String>(json['provider']),
  model = nativeFromJson<String>(json['model']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetMeetingMeetingMeetingTranscriptsOnMeeting otherTyped = other as GetMeetingMeetingMeetingTranscriptsOnMeeting;
    return language == otherTyped.language && 
    isPrimary == otherTyped.isPrimary && 
    transcript == otherTyped.transcript && 
    provider == otherTyped.provider && 
    model == otherTyped.model;
    
  }
  @override
  int get hashCode => Object.hashAll([language.hashCode, isPrimary.hashCode, transcript.hashCode, provider.hashCode, model.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['language'] = nativeToJson<String>(language);
    json['isPrimary'] = nativeToJson<bool>(isPrimary);
    json['transcript'] = transcript.toJson();
    json['provider'] = nativeToJson<String>(provider);
    json['model'] = nativeToJson<String>(model);
    return json;
  }

  GetMeetingMeetingMeetingTranscriptsOnMeeting({
    required this.language,
    required this.isPrimary,
    required this.transcript,
    required this.provider,
    required this.model,
  });
}

@immutable
class GetMeetingMeetingAiAnalysesOnMeeting {
  final String id;
  final AnyValue analysis;
  final String provider;
  final String? transcriptionModel;
  final String analysisModel;
  GetMeetingMeetingAiAnalysesOnMeeting.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  analysis = AnyValue.fromJson(json['analysis']),
  provider = nativeFromJson<String>(json['provider']),
  transcriptionModel = json['transcriptionModel'] == null ? null : nativeFromJson<String>(json['transcriptionModel']),
  analysisModel = nativeFromJson<String>(json['analysisModel']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetMeetingMeetingAiAnalysesOnMeeting otherTyped = other as GetMeetingMeetingAiAnalysesOnMeeting;
    return id == otherTyped.id && 
    analysis == otherTyped.analysis && 
    provider == otherTyped.provider && 
    transcriptionModel == otherTyped.transcriptionModel && 
    analysisModel == otherTyped.analysisModel;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, analysis.hashCode, provider.hashCode, transcriptionModel.hashCode, analysisModel.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['analysis'] = analysis.toJson();
    json['provider'] = nativeToJson<String>(provider);
    if (transcriptionModel != null) {
      json['transcriptionModel'] = nativeToJson<String?>(transcriptionModel);
    }
    json['analysisModel'] = nativeToJson<String>(analysisModel);
    return json;
  }

  GetMeetingMeetingAiAnalysesOnMeeting({
    required this.id,
    required this.analysis,
    required this.provider,
    this.transcriptionModel,
    required this.analysisModel,
  });
}

@immutable
class GetMeetingData {
  final GetMeetingMeeting? meeting;
  GetMeetingData.fromJson(dynamic json):
  
  meeting = json['meeting'] == null ? null : GetMeetingMeeting.fromJson(json['meeting']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetMeetingData otherTyped = other as GetMeetingData;
    return meeting == otherTyped.meeting;
    
  }
  @override
  int get hashCode => meeting.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (meeting != null) {
      json['meeting'] = meeting!.toJson();
    }
    return json;
  }

  GetMeetingData({
    this.meeting,
  });
}

@immutable
class GetMeetingVariables {
  final String id;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  GetMeetingVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetMeetingVariables otherTyped = other as GetMeetingVariables;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  GetMeetingVariables({
    required this.id,
  });
}

