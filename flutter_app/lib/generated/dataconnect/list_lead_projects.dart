part of 'default.dart';

class ListLeadProjectsVariablesBuilder {
  String leadId;

  final FirebaseDataConnect _dataConnect;
  ListLeadProjectsVariablesBuilder(this._dataConnect, {required  this.leadId,});
  Deserializer<ListLeadProjectsData> dataDeserializer = (dynamic json)  => ListLeadProjectsData.fromJson(jsonDecode(json));
  Serializer<ListLeadProjectsVariables> varsSerializer = (ListLeadProjectsVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<ListLeadProjectsData, ListLeadProjectsVariables>> execute() {
    return ref().execute();
  }

  QueryRef<ListLeadProjectsData, ListLeadProjectsVariables> ref() {
    ListLeadProjectsVariables vars= ListLeadProjectsVariables(leadId: leadId,);
    return _dataConnect.query("ListLeadProjects", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class ListLeadProjectsProjects {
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
  ListLeadProjectsProjects.fromJson(dynamic json):
  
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

    final ListLeadProjectsProjects otherTyped = other as ListLeadProjectsProjects;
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

  ListLeadProjectsProjects({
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
class ListLeadProjectsData {
  final List<ListLeadProjectsProjects> projects;
  ListLeadProjectsData.fromJson(dynamic json):
  
  projects = (json['projects'] as List<dynamic>)
        .map((e) => ListLeadProjectsProjects.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListLeadProjectsData otherTyped = other as ListLeadProjectsData;
    return projects == otherTyped.projects;
    
  }
  @override
  int get hashCode => projects.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['projects'] = projects.map((e) => e.toJson()).toList();
    return json;
  }

  ListLeadProjectsData({
    required this.projects,
  });
}

@immutable
class ListLeadProjectsVariables {
  final String leadId;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  ListLeadProjectsVariables.fromJson(Map<String, dynamic> json):
  
  leadId = nativeFromJson<String>(json['leadId']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListLeadProjectsVariables otherTyped = other as ListLeadProjectsVariables;
    return leadId == otherTyped.leadId;
    
  }
  @override
  int get hashCode => leadId.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['leadId'] = nativeToJson<String>(leadId);
    return json;
  }

  ListLeadProjectsVariables({
    required this.leadId,
  });
}

