part of 'default.dart';

class AdminListMeetingsPageVariablesBuilder {
  Optional<String> _organizationId = Optional.optional(nativeFromJson, nativeToJson);
  int limit;
  int offset;

  final FirebaseDataConnect _dataConnect;
  AdminListMeetingsPageVariablesBuilder organizationId(String? t) {
   _organizationId.value = t;
   return this;
  }

  AdminListMeetingsPageVariablesBuilder(this._dataConnect, {required  this.limit,required  this.offset,});
  Deserializer<AdminListMeetingsPageData> dataDeserializer = (dynamic json)  => AdminListMeetingsPageData.fromJson(jsonDecode(json));
  Serializer<AdminListMeetingsPageVariables> varsSerializer = (AdminListMeetingsPageVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<AdminListMeetingsPageData, AdminListMeetingsPageVariables>> execute() {
    return ref().execute();
  }

  QueryRef<AdminListMeetingsPageData, AdminListMeetingsPageVariables> ref() {
    AdminListMeetingsPageVariables vars= AdminListMeetingsPageVariables(organizationId: _organizationId,limit: limit,offset: offset,);
    return _dataConnect.query("AdminListMeetingsPage", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminListMeetingsPageMeetings {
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
  final String createdBy;
  final String createdByName;
  final Timestamp createdAt;
  final Timestamp updatedAt;
  AdminListMeetingsPageMeetings.fromJson(dynamic json):
  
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
  createdBy = nativeFromJson<String>(json['createdBy']),
  createdByName = nativeFromJson<String>(json['createdByName']),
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

    final AdminListMeetingsPageMeetings otherTyped = other as AdminListMeetingsPageMeetings;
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
    createdBy == otherTyped.createdBy && 
    createdByName == otherTyped.createdByName && 
    createdAt == otherTyped.createdAt && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, leadId.hashCode, leadName.hashCode, projectId.hashCode, projectName.hashCode, title.hashCode, status.hashCode, source.hashCode, language.hashCode, durationSeconds.hashCode, analysisId.hashCode, summary.hashCode, errorMessage.hashCode, provider.hashCode, transcriptionModel.hashCode, analysisModel.hashCode, audioStoragePath.hashCode, audioFileName.hashCode, audioMimeType.hashCode, audioBytes.hashCode, createdBy.hashCode, createdByName.hashCode, createdAt.hashCode, updatedAt.hashCode]);
  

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
    json['createdBy'] = nativeToJson<String>(createdBy);
    json['createdByName'] = nativeToJson<String>(createdByName);
    json['createdAt'] = createdAt.toJson();
    json['updatedAt'] = updatedAt.toJson();
    return json;
  }

  AdminListMeetingsPageMeetings({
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
    required this.createdBy,
    required this.createdByName,
    required this.createdAt,
    required this.updatedAt,
  });
}

@immutable
class AdminListMeetingsPageData {
  final List<AdminListMeetingsPageMeetings> meetings;
  AdminListMeetingsPageData.fromJson(dynamic json):
  
  meetings = (json['meetings'] as List<dynamic>)
        .map((e) => AdminListMeetingsPageMeetings.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminListMeetingsPageData otherTyped = other as AdminListMeetingsPageData;
    return meetings == otherTyped.meetings;
    
  }
  @override
  int get hashCode => meetings.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['meetings'] = meetings.map((e) => e.toJson()).toList();
    return json;
  }

  AdminListMeetingsPageData({
    required this.meetings,
  });
}

@immutable
class AdminListMeetingsPageVariables {
  late final Optional<String>organizationId;
  final int limit;
  final int offset;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminListMeetingsPageVariables.fromJson(Map<String, dynamic> json):
  
  limit = nativeFromJson<int>(json['limit']),
  offset = nativeFromJson<int>(json['offset']) {
  
  
    organizationId = Optional.optional(nativeFromJson, nativeToJson);
    organizationId.value = json['organizationId'] == null ? null : nativeFromJson<String>(json['organizationId']);
  
  
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminListMeetingsPageVariables otherTyped = other as AdminListMeetingsPageVariables;
    return organizationId == otherTyped.organizationId && 
    limit == otherTyped.limit && 
    offset == otherTyped.offset;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, limit.hashCode, offset.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if(organizationId.state == OptionalState.set) {
      json['organizationId'] = organizationId.toJson();
    }
    json['limit'] = nativeToJson<int>(limit);
    json['offset'] = nativeToJson<int>(offset);
    return json;
  }

  AdminListMeetingsPageVariables({
    required this.organizationId,
    required this.limit,
    required this.offset,
  });
}

