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
  final String title;
  final String sourceType;
  final String sourceFileName;
  final String language;
  final String provider;
  final String? transcriptionModel;
  final String analysisModel;
  final String transcriptJson;
  final String analysisJson;
  final String createdBy;
  final String createdByName;
  final Timestamp createdAt;
  ListProjectAnalysesAiAnalyses.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  leadId = json['leadId'] == null ? null : nativeFromJson<String>(json['leadId']),
  projectId = json['projectId'] == null ? null : nativeFromJson<String>(json['projectId']),
  title = nativeFromJson<String>(json['title']),
  sourceType = nativeFromJson<String>(json['sourceType']),
  sourceFileName = nativeFromJson<String>(json['sourceFileName']),
  language = nativeFromJson<String>(json['language']),
  provider = nativeFromJson<String>(json['provider']),
  transcriptionModel = json['transcriptionModel'] == null ? null : nativeFromJson<String>(json['transcriptionModel']),
  analysisModel = nativeFromJson<String>(json['analysisModel']),
  transcriptJson = nativeFromJson<String>(json['transcriptJson']),
  analysisJson = nativeFromJson<String>(json['analysisJson']),
  createdBy = nativeFromJson<String>(json['createdBy']),
  createdByName = nativeFromJson<String>(json['createdByName']),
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
    title == otherTyped.title && 
    sourceType == otherTyped.sourceType && 
    sourceFileName == otherTyped.sourceFileName && 
    language == otherTyped.language && 
    provider == otherTyped.provider && 
    transcriptionModel == otherTyped.transcriptionModel && 
    analysisModel == otherTyped.analysisModel && 
    transcriptJson == otherTyped.transcriptJson && 
    analysisJson == otherTyped.analysisJson && 
    createdBy == otherTyped.createdBy && 
    createdByName == otherTyped.createdByName && 
    createdAt == otherTyped.createdAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, leadId.hashCode, projectId.hashCode, title.hashCode, sourceType.hashCode, sourceFileName.hashCode, language.hashCode, provider.hashCode, transcriptionModel.hashCode, analysisModel.hashCode, transcriptJson.hashCode, analysisJson.hashCode, createdBy.hashCode, createdByName.hashCode, createdAt.hashCode]);
  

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
    json['title'] = nativeToJson<String>(title);
    json['sourceType'] = nativeToJson<String>(sourceType);
    json['sourceFileName'] = nativeToJson<String>(sourceFileName);
    json['language'] = nativeToJson<String>(language);
    json['provider'] = nativeToJson<String>(provider);
    if (transcriptionModel != null) {
      json['transcriptionModel'] = nativeToJson<String?>(transcriptionModel);
    }
    json['analysisModel'] = nativeToJson<String>(analysisModel);
    json['transcriptJson'] = nativeToJson<String>(transcriptJson);
    json['analysisJson'] = nativeToJson<String>(analysisJson);
    json['createdBy'] = nativeToJson<String>(createdBy);
    json['createdByName'] = nativeToJson<String>(createdByName);
    json['createdAt'] = createdAt.toJson();
    return json;
  }

  ListProjectAnalysesAiAnalyses({
    required this.id,
    required this.organizationId,
    this.leadId,
    this.projectId,
    required this.title,
    required this.sourceType,
    required this.sourceFileName,
    required this.language,
    required this.provider,
    this.transcriptionModel,
    required this.analysisModel,
    required this.transcriptJson,
    required this.analysisJson,
    required this.createdBy,
    required this.createdByName,
    required this.createdAt,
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

