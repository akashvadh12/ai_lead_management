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
  final String leadName;
  final String? projectId;
  final String projectName;
  final String title;
  final String status;
  final String source;
  final String language;
  final int durationSeconds;
  final String? analysisId;
  final String summary;
  final String errorMessage;
  final String provider;
  final String? transcriptionModel;
  final String? analysisModel;
  final String? audioStoragePath;
  final String? audioFileName;
  final String? audioMimeType;
  final int? audioBytes;
  final String? transcriptJson;
  final String? transcriptsJson;
  final String? analysisJson;
  final String createdBy;
  final String createdByName;
  final Timestamp createdAt;
  final String updatedBy;
  final Timestamp updatedAt;
  GetMeetingMeeting.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  leadId = json['leadId'] == null ? null : nativeFromJson<String>(json['leadId']),
  leadName = nativeFromJson<String>(json['leadName']),
  projectId = json['projectId'] == null ? null : nativeFromJson<String>(json['projectId']),
  projectName = nativeFromJson<String>(json['projectName']),
  title = nativeFromJson<String>(json['title']),
  status = nativeFromJson<String>(json['status']),
  source = nativeFromJson<String>(json['source']),
  language = nativeFromJson<String>(json['language']),
  durationSeconds = nativeFromJson<int>(json['durationSeconds']),
  analysisId = json['analysisId'] == null ? null : nativeFromJson<String>(json['analysisId']),
  summary = nativeFromJson<String>(json['summary']),
  errorMessage = nativeFromJson<String>(json['errorMessage']),
  provider = nativeFromJson<String>(json['provider']),
  transcriptionModel = json['transcriptionModel'] == null ? null : nativeFromJson<String>(json['transcriptionModel']),
  analysisModel = json['analysisModel'] == null ? null : nativeFromJson<String>(json['analysisModel']),
  audioStoragePath = json['audioStoragePath'] == null ? null : nativeFromJson<String>(json['audioStoragePath']),
  audioFileName = json['audioFileName'] == null ? null : nativeFromJson<String>(json['audioFileName']),
  audioMimeType = json['audioMimeType'] == null ? null : nativeFromJson<String>(json['audioMimeType']),
  audioBytes = json['audioBytes'] == null ? null : nativeFromJson<int>(json['audioBytes']),
  transcriptJson = json['transcriptJson'] == null ? null : nativeFromJson<String>(json['transcriptJson']),
  transcriptsJson = json['transcriptsJson'] == null ? null : nativeFromJson<String>(json['transcriptsJson']),
  analysisJson = json['analysisJson'] == null ? null : nativeFromJson<String>(json['analysisJson']),
  createdBy = nativeFromJson<String>(json['createdBy']),
  createdByName = nativeFromJson<String>(json['createdByName']),
  createdAt = Timestamp.fromJson(json['createdAt']),
  updatedBy = nativeFromJson<String>(json['updatedBy']),
  updatedAt = Timestamp.fromJson(json['updatedAt']);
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
    leadName == otherTyped.leadName && 
    projectId == otherTyped.projectId && 
    projectName == otherTyped.projectName && 
    title == otherTyped.title && 
    status == otherTyped.status && 
    source == otherTyped.source && 
    language == otherTyped.language && 
    durationSeconds == otherTyped.durationSeconds && 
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
    analysisJson == otherTyped.analysisJson && 
    createdBy == otherTyped.createdBy && 
    createdByName == otherTyped.createdByName && 
    createdAt == otherTyped.createdAt && 
    updatedBy == otherTyped.updatedBy && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, leadId.hashCode, leadName.hashCode, projectId.hashCode, projectName.hashCode, title.hashCode, status.hashCode, source.hashCode, language.hashCode, durationSeconds.hashCode, analysisId.hashCode, summary.hashCode, errorMessage.hashCode, provider.hashCode, transcriptionModel.hashCode, analysisModel.hashCode, audioStoragePath.hashCode, audioFileName.hashCode, audioMimeType.hashCode, audioBytes.hashCode, transcriptJson.hashCode, transcriptsJson.hashCode, analysisJson.hashCode, createdBy.hashCode, createdByName.hashCode, createdAt.hashCode, updatedBy.hashCode, updatedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    if (leadId != null) {
      json['leadId'] = nativeToJson<String?>(leadId);
    }
    json['leadName'] = nativeToJson<String>(leadName);
    if (projectId != null) {
      json['projectId'] = nativeToJson<String?>(projectId);
    }
    json['projectName'] = nativeToJson<String>(projectName);
    json['title'] = nativeToJson<String>(title);
    json['status'] = nativeToJson<String>(status);
    json['source'] = nativeToJson<String>(source);
    json['language'] = nativeToJson<String>(language);
    json['durationSeconds'] = nativeToJson<int>(durationSeconds);
    if (analysisId != null) {
      json['analysisId'] = nativeToJson<String?>(analysisId);
    }
    json['summary'] = nativeToJson<String>(summary);
    json['errorMessage'] = nativeToJson<String>(errorMessage);
    json['provider'] = nativeToJson<String>(provider);
    if (transcriptionModel != null) {
      json['transcriptionModel'] = nativeToJson<String?>(transcriptionModel);
    }
    if (analysisModel != null) {
      json['analysisModel'] = nativeToJson<String?>(analysisModel);
    }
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
    if (transcriptJson != null) {
      json['transcriptJson'] = nativeToJson<String?>(transcriptJson);
    }
    if (transcriptsJson != null) {
      json['transcriptsJson'] = nativeToJson<String?>(transcriptsJson);
    }
    if (analysisJson != null) {
      json['analysisJson'] = nativeToJson<String?>(analysisJson);
    }
    json['createdBy'] = nativeToJson<String>(createdBy);
    json['createdByName'] = nativeToJson<String>(createdByName);
    json['createdAt'] = createdAt.toJson();
    json['updatedBy'] = nativeToJson<String>(updatedBy);
    json['updatedAt'] = updatedAt.toJson();
    return json;
  }

  GetMeetingMeeting({
    required this.id,
    required this.organizationId,
    this.leadId,
    required this.leadName,
    this.projectId,
    required this.projectName,
    required this.title,
    required this.status,
    required this.source,
    required this.language,
    required this.durationSeconds,
    this.analysisId,
    required this.summary,
    required this.errorMessage,
    required this.provider,
    this.transcriptionModel,
    this.analysisModel,
    this.audioStoragePath,
    this.audioFileName,
    this.audioMimeType,
    this.audioBytes,
    this.transcriptJson,
    this.transcriptsJson,
    this.analysisJson,
    required this.createdBy,
    required this.createdByName,
    required this.createdAt,
    required this.updatedBy,
    required this.updatedAt,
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

