part of 'default.dart';

class GetProjectVariablesBuilder {
  String id;

  final FirebaseDataConnect _dataConnect;
  GetProjectVariablesBuilder(this._dataConnect, {required  this.id,});
  Deserializer<GetProjectData> dataDeserializer = (dynamic json)  => GetProjectData.fromJson(jsonDecode(json));
  Serializer<GetProjectVariables> varsSerializer = (GetProjectVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<GetProjectData, GetProjectVariables>> execute() {
    return ref().execute();
  }

  QueryRef<GetProjectData, GetProjectVariables> ref() {
    GetProjectVariables vars= GetProjectVariables(id: id,);
    return _dataConnect.query("GetProject", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class GetProjectProject {
  final String id;
  final String organizationId;
  final String leadId;
  final String leadName;
  final String name;
  final String description;
  final String category;
  final String status;
  final String objectives;
  final String scope;
  final String deliverables;
  final double? budget;
  final String currency;
  final String timeline;
  final String technologiesJson;
  final String assignedTeamJson;
  final String overview;
  final int overviewVersion;
  final String createdBy;
  final Timestamp createdAt;
  final String updatedBy;
  final Timestamp updatedAt;
  GetProjectProject.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  leadId = nativeFromJson<String>(json['leadId']),
  leadName = nativeFromJson<String>(json['leadName']),
  name = nativeFromJson<String>(json['name']),
  description = nativeFromJson<String>(json['description']),
  category = nativeFromJson<String>(json['category']),
  status = nativeFromJson<String>(json['status']),
  objectives = nativeFromJson<String>(json['objectives']),
  scope = nativeFromJson<String>(json['scope']),
  deliverables = nativeFromJson<String>(json['deliverables']),
  budget = json['budget'] == null ? null : nativeFromJson<double>(json['budget']),
  currency = nativeFromJson<String>(json['currency']),
  timeline = nativeFromJson<String>(json['timeline']),
  technologiesJson = nativeFromJson<String>(json['technologiesJson']),
  assignedTeamJson = nativeFromJson<String>(json['assignedTeamJson']),
  overview = nativeFromJson<String>(json['overview']),
  overviewVersion = nativeFromJson<int>(json['overviewVersion']),
  createdBy = nativeFromJson<String>(json['createdBy']),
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

    final GetProjectProject otherTyped = other as GetProjectProject;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    leadId == otherTyped.leadId && 
    leadName == otherTyped.leadName && 
    name == otherTyped.name && 
    description == otherTyped.description && 
    category == otherTyped.category && 
    status == otherTyped.status && 
    objectives == otherTyped.objectives && 
    scope == otherTyped.scope && 
    deliverables == otherTyped.deliverables && 
    budget == otherTyped.budget && 
    currency == otherTyped.currency && 
    timeline == otherTyped.timeline && 
    technologiesJson == otherTyped.technologiesJson && 
    assignedTeamJson == otherTyped.assignedTeamJson && 
    overview == otherTyped.overview && 
    overviewVersion == otherTyped.overviewVersion && 
    createdBy == otherTyped.createdBy && 
    createdAt == otherTyped.createdAt && 
    updatedBy == otherTyped.updatedBy && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, leadId.hashCode, leadName.hashCode, name.hashCode, description.hashCode, category.hashCode, status.hashCode, objectives.hashCode, scope.hashCode, deliverables.hashCode, budget.hashCode, currency.hashCode, timeline.hashCode, technologiesJson.hashCode, assignedTeamJson.hashCode, overview.hashCode, overviewVersion.hashCode, createdBy.hashCode, createdAt.hashCode, updatedBy.hashCode, updatedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['leadId'] = nativeToJson<String>(leadId);
    json['leadName'] = nativeToJson<String>(leadName);
    json['name'] = nativeToJson<String>(name);
    json['description'] = nativeToJson<String>(description);
    json['category'] = nativeToJson<String>(category);
    json['status'] = nativeToJson<String>(status);
    json['objectives'] = nativeToJson<String>(objectives);
    json['scope'] = nativeToJson<String>(scope);
    json['deliverables'] = nativeToJson<String>(deliverables);
    if (budget != null) {
      json['budget'] = nativeToJson<double?>(budget);
    }
    json['currency'] = nativeToJson<String>(currency);
    json['timeline'] = nativeToJson<String>(timeline);
    json['technologiesJson'] = nativeToJson<String>(technologiesJson);
    json['assignedTeamJson'] = nativeToJson<String>(assignedTeamJson);
    json['overview'] = nativeToJson<String>(overview);
    json['overviewVersion'] = nativeToJson<int>(overviewVersion);
    json['createdBy'] = nativeToJson<String>(createdBy);
    json['createdAt'] = createdAt.toJson();
    json['updatedBy'] = nativeToJson<String>(updatedBy);
    json['updatedAt'] = updatedAt.toJson();
    return json;
  }

  GetProjectProject({
    required this.id,
    required this.organizationId,
    required this.leadId,
    required this.leadName,
    required this.name,
    required this.description,
    required this.category,
    required this.status,
    required this.objectives,
    required this.scope,
    required this.deliverables,
    this.budget,
    required this.currency,
    required this.timeline,
    required this.technologiesJson,
    required this.assignedTeamJson,
    required this.overview,
    required this.overviewVersion,
    required this.createdBy,
    required this.createdAt,
    required this.updatedBy,
    required this.updatedAt,
  });
}

@immutable
class GetProjectData {
  final GetProjectProject? project;
  GetProjectData.fromJson(dynamic json):
  
  project = json['project'] == null ? null : GetProjectProject.fromJson(json['project']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetProjectData otherTyped = other as GetProjectData;
    return project == otherTyped.project;
    
  }
  @override
  int get hashCode => project.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (project != null) {
      json['project'] = project!.toJson();
    }
    return json;
  }

  GetProjectData({
    this.project,
  });
}

@immutable
class GetProjectVariables {
  final String id;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  GetProjectVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetProjectVariables otherTyped = other as GetProjectVariables;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  GetProjectVariables({
    required this.id,
  });
}

