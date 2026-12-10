part of 'default.dart';

class ListProjectPlansVariablesBuilder {
  String projectId;

  final FirebaseDataConnect _dataConnect;
  ListProjectPlansVariablesBuilder(this._dataConnect, {required  this.projectId,});
  Deserializer<ListProjectPlansData> dataDeserializer = (dynamic json)  => ListProjectPlansData.fromJson(jsonDecode(json));
  Serializer<ListProjectPlansVariables> varsSerializer = (ListProjectPlansVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<ListProjectPlansData, ListProjectPlansVariables>> execute() {
    return ref().execute();
  }

  QueryRef<ListProjectPlansData, ListProjectPlansVariables> ref() {
    ListProjectPlansVariables vars= ListProjectPlansVariables(projectId: projectId,);
    return _dataConnect.query("ListProjectPlans", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class ListProjectPlansProjectPlans {
  final String id;
  final String organizationId;
  final String projectId;
  final int version;
  final String title;
  final String summary;
  final String status;
  final String provider;
  final String model;
  final String generatedBy;
  final String? parentPlanId;
  final Timestamp? lastSentAt;
  final String createdBy;
  final String createdByName;
  final Timestamp createdAt;
  final Timestamp updatedAt;
  ListProjectPlansProjectPlans.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  projectId = nativeFromJson<String>(json['projectId']),
  version = nativeFromJson<int>(json['version']),
  title = nativeFromJson<String>(json['title']),
  summary = nativeFromJson<String>(json['summary']),
  status = nativeFromJson<String>(json['status']),
  provider = nativeFromJson<String>(json['provider']),
  model = nativeFromJson<String>(json['model']),
  generatedBy = nativeFromJson<String>(json['generatedBy']),
  parentPlanId = json['parentPlanId'] == null ? null : nativeFromJson<String>(json['parentPlanId']),
  lastSentAt = json['lastSentAt'] == null ? null : Timestamp.fromJson(json['lastSentAt']),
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

    final ListProjectPlansProjectPlans otherTyped = other as ListProjectPlansProjectPlans;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    projectId == otherTyped.projectId && 
    version == otherTyped.version && 
    title == otherTyped.title && 
    summary == otherTyped.summary && 
    status == otherTyped.status && 
    provider == otherTyped.provider && 
    model == otherTyped.model && 
    generatedBy == otherTyped.generatedBy && 
    parentPlanId == otherTyped.parentPlanId && 
    lastSentAt == otherTyped.lastSentAt && 
    createdBy == otherTyped.createdBy && 
    createdByName == otherTyped.createdByName && 
    createdAt == otherTyped.createdAt && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, projectId.hashCode, version.hashCode, title.hashCode, summary.hashCode, status.hashCode, provider.hashCode, model.hashCode, generatedBy.hashCode, parentPlanId.hashCode, lastSentAt.hashCode, createdBy.hashCode, createdByName.hashCode, createdAt.hashCode, updatedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['projectId'] = nativeToJson<String>(projectId);
    json['version'] = nativeToJson<int>(version);
    json['title'] = nativeToJson<String>(title);
    json['summary'] = nativeToJson<String>(summary);
    json['status'] = nativeToJson<String>(status);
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
    json['updatedAt'] = updatedAt.toJson();
    return json;
  }

  ListProjectPlansProjectPlans({
    required this.id,
    required this.organizationId,
    required this.projectId,
    required this.version,
    required this.title,
    required this.summary,
    required this.status,
    required this.provider,
    required this.model,
    required this.generatedBy,
    this.parentPlanId,
    this.lastSentAt,
    required this.createdBy,
    required this.createdByName,
    required this.createdAt,
    required this.updatedAt,
  });
}

@immutable
class ListProjectPlansData {
  final List<ListProjectPlansProjectPlans> projectPlans;
  ListProjectPlansData.fromJson(dynamic json):
  
  projectPlans = (json['projectPlans'] as List<dynamic>)
        .map((e) => ListProjectPlansProjectPlans.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListProjectPlansData otherTyped = other as ListProjectPlansData;
    return projectPlans == otherTyped.projectPlans;
    
  }
  @override
  int get hashCode => projectPlans.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['projectPlans'] = projectPlans.map((e) => e.toJson()).toList();
    return json;
  }

  ListProjectPlansData({
    required this.projectPlans,
  });
}

@immutable
class ListProjectPlansVariables {
  final String projectId;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  ListProjectPlansVariables.fromJson(Map<String, dynamic> json):
  
  projectId = nativeFromJson<String>(json['projectId']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListProjectPlansVariables otherTyped = other as ListProjectPlansVariables;
    return projectId == otherTyped.projectId;
    
  }
  @override
  int get hashCode => projectId.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['projectId'] = nativeToJson<String>(projectId);
    return json;
  }

  ListProjectPlansVariables({
    required this.projectId,
  });
}

