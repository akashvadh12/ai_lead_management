part of 'default.dart';

class GetProjectPlanVariablesBuilder {
  String id;

  final FirebaseDataConnect _dataConnect;
  GetProjectPlanVariablesBuilder(this._dataConnect, {required  this.id,});
  Deserializer<GetProjectPlanData> dataDeserializer = (dynamic json)  => GetProjectPlanData.fromJson(jsonDecode(json));
  Serializer<GetProjectPlanVariables> varsSerializer = (GetProjectPlanVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<GetProjectPlanData, GetProjectPlanVariables>> execute() {
    return ref().execute();
  }

  QueryRef<GetProjectPlanData, GetProjectPlanVariables> ref() {
    GetProjectPlanVariables vars= GetProjectPlanVariables(id: id,);
    return _dataConnect.query("GetProjectPlan", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class GetProjectPlanProjectPlan {
  final String id;
  final String organizationId;
  final String projectId;
  final int version;
  final String title;
  final String summary;
  final String status;
  final String planJson;
  final String sourceMeetingIdsJson;
  final String sourceAnalysisIdsJson;
  final String instructions;
  final String provider;
  final String model;
  final String generatedBy;
  final String? parentPlanId;
  final Timestamp? lastSentAt;
  final String createdBy;
  final String createdByName;
  final Timestamp createdAt;
  final String updatedBy;
  final Timestamp updatedAt;
  GetProjectPlanProjectPlan.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  projectId = nativeFromJson<String>(json['projectId']),
  version = nativeFromJson<int>(json['version']),
  title = nativeFromJson<String>(json['title']),
  summary = nativeFromJson<String>(json['summary']),
  status = nativeFromJson<String>(json['status']),
  planJson = nativeFromJson<String>(json['planJson']),
  sourceMeetingIdsJson = nativeFromJson<String>(json['sourceMeetingIdsJson']),
  sourceAnalysisIdsJson = nativeFromJson<String>(json['sourceAnalysisIdsJson']),
  instructions = nativeFromJson<String>(json['instructions']),
  provider = nativeFromJson<String>(json['provider']),
  model = nativeFromJson<String>(json['model']),
  generatedBy = nativeFromJson<String>(json['generatedBy']),
  parentPlanId = json['parentPlanId'] == null ? null : nativeFromJson<String>(json['parentPlanId']),
  lastSentAt = json['lastSentAt'] == null ? null : Timestamp.fromJson(json['lastSentAt']),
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

    final GetProjectPlanProjectPlan otherTyped = other as GetProjectPlanProjectPlan;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    projectId == otherTyped.projectId && 
    version == otherTyped.version && 
    title == otherTyped.title && 
    summary == otherTyped.summary && 
    status == otherTyped.status && 
    planJson == otherTyped.planJson && 
    sourceMeetingIdsJson == otherTyped.sourceMeetingIdsJson && 
    sourceAnalysisIdsJson == otherTyped.sourceAnalysisIdsJson && 
    instructions == otherTyped.instructions && 
    provider == otherTyped.provider && 
    model == otherTyped.model && 
    generatedBy == otherTyped.generatedBy && 
    parentPlanId == otherTyped.parentPlanId && 
    lastSentAt == otherTyped.lastSentAt && 
    createdBy == otherTyped.createdBy && 
    createdByName == otherTyped.createdByName && 
    createdAt == otherTyped.createdAt && 
    updatedBy == otherTyped.updatedBy && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, projectId.hashCode, version.hashCode, title.hashCode, summary.hashCode, status.hashCode, planJson.hashCode, sourceMeetingIdsJson.hashCode, sourceAnalysisIdsJson.hashCode, instructions.hashCode, provider.hashCode, model.hashCode, generatedBy.hashCode, parentPlanId.hashCode, lastSentAt.hashCode, createdBy.hashCode, createdByName.hashCode, createdAt.hashCode, updatedBy.hashCode, updatedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['projectId'] = nativeToJson<String>(projectId);
    json['version'] = nativeToJson<int>(version);
    json['title'] = nativeToJson<String>(title);
    json['summary'] = nativeToJson<String>(summary);
    json['status'] = nativeToJson<String>(status);
    json['planJson'] = nativeToJson<String>(planJson);
    json['sourceMeetingIdsJson'] = nativeToJson<String>(sourceMeetingIdsJson);
    json['sourceAnalysisIdsJson'] = nativeToJson<String>(sourceAnalysisIdsJson);
    json['instructions'] = nativeToJson<String>(instructions);
    json['provider'] = nativeToJson<String>(provider);
    json['model'] = nativeToJson<String>(model);
    json['generatedBy'] = nativeToJson<String>(generatedBy);
    if (parentPlanId != null) {
      json['parentPlanId'] = nativeToJson<String?>(parentPlanId);
    }
    if (lastSentAt != null) {
      json['lastSentAt'] = lastSentAt!.toJson();
    }
    json['createdBy'] = nativeToJson<String>(createdBy);
    json['createdByName'] = nativeToJson<String>(createdByName);
    json['createdAt'] = createdAt.toJson();
    json['updatedBy'] = nativeToJson<String>(updatedBy);
    json['updatedAt'] = updatedAt.toJson();
    return json;
  }

  GetProjectPlanProjectPlan({
    required this.id,
    required this.organizationId,
    required this.projectId,
    required this.version,
    required this.title,
    required this.summary,
    required this.status,
    required this.planJson,
    required this.sourceMeetingIdsJson,
    required this.sourceAnalysisIdsJson,
    required this.instructions,
    required this.provider,
    required this.model,
    required this.generatedBy,
    this.parentPlanId,
    this.lastSentAt,
    required this.createdBy,
    required this.createdByName,
    required this.createdAt,
    required this.updatedBy,
    required this.updatedAt,
  });
}

@immutable
class GetProjectPlanData {
  final GetProjectPlanProjectPlan? projectPlan;
  GetProjectPlanData.fromJson(dynamic json):
  
  projectPlan = json['projectPlan'] == null ? null : GetProjectPlanProjectPlan.fromJson(json['projectPlan']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetProjectPlanData otherTyped = other as GetProjectPlanData;
    return projectPlan == otherTyped.projectPlan;
    
  }
  @override
  int get hashCode => projectPlan.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (projectPlan != null) {
      json['projectPlan'] = projectPlan!.toJson();
    }
    return json;
  }

  GetProjectPlanData({
    this.projectPlan,
  });
}

@immutable
class GetProjectPlanVariables {
  final String id;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  GetProjectPlanVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetProjectPlanVariables otherTyped = other as GetProjectPlanVariables;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  GetProjectPlanVariables({
    required this.id,
  });
}

