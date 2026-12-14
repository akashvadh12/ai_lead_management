part of 'default.dart';

class ListProjectAnalysesVariablesBuilder {
  String projectId;

  final FirebaseDataConnect _dataConnect;
  ListProjectAnalysesVariablesBuilder(this._dataConnect, {required  this.projectId,});
  Deserializer<ListProjectAnalysesData> dataDeserializer = (dynamic json)  => ListProjectAnalysesData.fromJson(jsonDecode(json));
  Serializer<ListProjectAnalysesVariables> varsSerializer = (ListProjectAnalysesVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<ListProjectAnalysesData, ListProjectAnalysesVariables>> execute() {
    return ref().execute();
  }

  QueryRef<ListProjectAnalysesData, ListProjectAnalysesVariables> ref() {
    ListProjectAnalysesVariables vars= ListProjectAnalysesVariables(projectId: projectId,);
    return _dataConnect.query("ListProjectAnalyses", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class ListProjectAnalysesAiAnalyses {
  final String id;
  final String organizationId;
  final String? leadId;
  final String? projectId;
  final String? meetingId;
  final String title;
  final String sourceType;
  final String sourceFileName;
  final String language;
  final String provider;
  final String? transcriptionModel;
  final String analysisModel;
  final AnyValue? transcript;
  final AnyValue analysis;
  final String? createdByUid;
  final ListProjectAnalysesAiAnalysesCreatedBy? createdBy;
  final Timestamp createdAt;
  ListProjectAnalysesAiAnalyses.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  leadId = json['leadId'] == null ? null : nativeFromJson<String>(json['leadId']),
  projectId = json['projectId'] == null ? null : nativeFromJson<String>(json['projectId']),
  meetingId = json['meetingId'] == null ? null : nativeFromJson<String>(json['meetingId']),
  title = nativeFromJson<String>(json['title']),
  sourceType = nativeFromJson<String>(json['sourceType']),
  sourceFileName = nativeFromJson<String>(json['sourceFileName']),
  language = nativeFromJson<String>(json['language']),
  provider = nativeFromJson<String>(json['provider']),
  transcriptionModel = json['transcriptionModel'] == null ? null : nativeFromJson<String>(json['transcriptionModel']),
  analysisModel = nativeFromJson<String>(json['analysisModel']),
  transcript = json['transcript'] == null ? null : AnyValue.fromJson(json['transcript']),
  analysis = AnyValue.fromJson(json['analysis']),
  createdByUid = json['createdByUid'] == null ? null : nativeFromJson<String>(json['createdByUid']),
  createdBy = json['createdBy'] == null ? null : ListProjectAnalysesAiAnalysesCreatedBy.fromJson(json['createdBy']),
  createdAt = Timestamp.fromJson(json['createdAt']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListProjectAnalysesAiAnalyses otherTyped = other as ListProjectAnalysesAiAnalyses;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    leadId == otherTyped.leadId && 
    projectId == otherTyped.projectId && 
    meetingId == otherTyped.meetingId && 
    title == otherTyped.title && 
    sourceType == otherTyped.sourceType && 
    sourceFileName == otherTyped.sourceFileName && 
    language == otherTyped.language && 
    provider == otherTyped.provider && 
    transcriptionModel == otherTyped.transcriptionModel && 
    analysisModel == otherTyped.analysisModel && 
    transcript == otherTyped.transcript && 
    analysis == otherTyped.analysis && 
    createdByUid == otherTyped.createdByUid && 
    createdBy == otherTyped.createdBy && 
    createdAt == otherTyped.createdAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, leadId.hashCode, projectId.hashCode, meetingId.hashCode, title.hashCode, sourceType.hashCode, sourceFileName.hashCode, language.hashCode, provider.hashCode, transcriptionModel.hashCode, analysisModel.hashCode, transcript.hashCode, analysis.hashCode, createdByUid.hashCode, createdBy.hashCode, createdAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    if (leadId != null) {
      json['leadId'] = nativeToJson<String?>(leadId);
    }
    if (projectId != null) {
      json['projectId'] = nativeToJson<String?>(projectId);
    }
    if (meetingId != null) {
      json['meetingId'] = nativeToJson<String?>(meetingId);
    }
    json['title'] = nativeToJson<String>(title);
    json['sourceType'] = nativeToJson<String>(sourceType);
    json['sourceFileName'] = nativeToJson<String>(sourceFileName);
    json['language'] = nativeToJson<String>(language);
    json['provider'] = nativeToJson<String>(provider);
    if (transcriptionModel != null) {
      json['transcriptionModel'] = nativeToJson<String?>(transcriptionModel);
    }
    json['analysisModel'] = nativeToJson<String>(analysisModel);
    if (transcript != null) {
      json['transcript'] = transcript!.toJson();
    }
    json['analysis'] = analysis.toJson();
    if (createdByUid != null) {
      json['createdByUid'] = nativeToJson<String?>(createdByUid);
    }
    if (createdBy != null) {
      json['createdBy'] = createdBy!.toJson();
    }
    json['createdAt'] = createdAt.toJson();
    return json;
  }

  ListProjectAnalysesAiAnalyses({
    required this.id,
    required this.organizationId,
    this.leadId,
    this.projectId,
    this.meetingId,
    required this.title,
    required this.sourceType,
    required this.sourceFileName,
    required this.language,
    required this.provider,
    this.transcriptionModel,
    required this.analysisModel,
    this.transcript,
    required this.analysis,
    this.createdByUid,
    this.createdBy,
    required this.createdAt,
  });
}

@immutable
class ListProjectAnalysesAiAnalysesCreatedBy {
  final String name;
  ListProjectAnalysesAiAnalysesCreatedBy.fromJson(dynamic json):
  
  name = nativeFromJson<String>(json['name']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListProjectAnalysesAiAnalysesCreatedBy otherTyped = other as ListProjectAnalysesAiAnalysesCreatedBy;
    return name == otherTyped.name;
    
  }
  @override
  int get hashCode => name.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['name'] = nativeToJson<String>(name);
    return json;
  }

  ListProjectAnalysesAiAnalysesCreatedBy({
    required this.name,
  });
}

@immutable
class ListProjectAnalysesData {
  final List<ListProjectAnalysesAiAnalyses> aiAnalyses;
  ListProjectAnalysesData.fromJson(dynamic json):
  
  aiAnalyses = (json['aiAnalyses'] as List<dynamic>)
        .map((e) => ListProjectAnalysesAiAnalyses.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListProjectAnalysesData otherTyped = other as ListProjectAnalysesData;
    return aiAnalyses == otherTyped.aiAnalyses;
    
  }
  @override
  int get hashCode => aiAnalyses.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['aiAnalyses'] = aiAnalyses.map((e) => e.toJson()).toList();
    return json;
  }

  ListProjectAnalysesData({
    required this.aiAnalyses,
  });
}

@immutable
class ListProjectAnalysesVariables {
  final String projectId;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  ListProjectAnalysesVariables.fromJson(Map<String, dynamic> json):
  
  projectId = nativeFromJson<String>(json['projectId']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListProjectAnalysesVariables otherTyped = other as ListProjectAnalysesVariables;
    return projectId == otherTyped.projectId;
    
  }
  @override
  int get hashCode => projectId.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['projectId'] = nativeToJson<String>(projectId);
    return json;
  }

  ListProjectAnalysesVariables({
    required this.projectId,
  });
}

