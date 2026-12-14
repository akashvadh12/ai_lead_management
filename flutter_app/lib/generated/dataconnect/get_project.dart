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
  final GetProjectProjectLead lead;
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
  final List<String> technologies;
  final String overview;
  final int overviewVersion;
  final String? createdByUid;
  final Timestamp createdAt;
  final String? updatedByUid;
  final Timestamp updatedAt;
  final List<GetProjectProjectProjectMembersOnProject> projectMembers_on_project;
  GetProjectProject.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  leadId = nativeFromJson<String>(json['leadId']),
  lead = GetProjectProjectLead.fromJson(json['lead']),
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
  technologies = (json['technologies'] as List<dynamic>)
        .map((e) => nativeFromJson<String>(e))
        .toList(),
  overview = nativeFromJson<String>(json['overview']),
  overviewVersion = nativeFromJson<int>(json['overviewVersion']),
  createdByUid = json['createdByUid'] == null ? null : nativeFromJson<String>(json['createdByUid']),
  createdAt = Timestamp.fromJson(json['createdAt']),
  updatedByUid = json['updatedByUid'] == null ? null : nativeFromJson<String>(json['updatedByUid']),
  updatedAt = Timestamp.fromJson(json['updatedAt']),
  projectMembers_on_project = (json['projectMembers_on_project'] as List<dynamic>)
        .map((e) => GetProjectProjectProjectMembersOnProject.fromJson(e))
        .toList();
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
    lead == otherTyped.lead && 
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
    technologies == otherTyped.technologies && 
    overview == otherTyped.overview && 
    overviewVersion == otherTyped.overviewVersion && 
    createdByUid == otherTyped.createdByUid && 
    createdAt == otherTyped.createdAt && 
    updatedByUid == otherTyped.updatedByUid && 
    updatedAt == otherTyped.updatedAt && 
    projectMembers_on_project == otherTyped.projectMembers_on_project;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, leadId.hashCode, lead.hashCode, name.hashCode, description.hashCode, category.hashCode, status.hashCode, objectives.hashCode, scope.hashCode, deliverables.hashCode, budget.hashCode, currency.hashCode, timeline.hashCode, technologies.hashCode, overview.hashCode, overviewVersion.hashCode, createdByUid.hashCode, createdAt.hashCode, updatedByUid.hashCode, updatedAt.hashCode, projectMembers_on_project.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['leadId'] = nativeToJson<String>(leadId);
    json['lead'] = lead.toJson();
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
    json['technologies'] = technologies.map((e) => nativeToJson<String>(e)).toList();
    json['overview'] = nativeToJson<String>(overview);
    json['overviewVersion'] = nativeToJson<int>(overviewVersion);
    if (createdByUid != null) {
      json['createdByUid'] = nativeToJson<String?>(createdByUid);
    }
    json['createdAt'] = createdAt.toJson();
    if (updatedByUid != null) {
      json['updatedByUid'] = nativeToJson<String?>(updatedByUid);
    }
    json['updatedAt'] = updatedAt.toJson();
    json['projectMembers_on_project'] = projectMembers_on_project.map((e) => e.toJson()).toList();
    return json;
  }

  GetProjectProject({
    required this.id,
    required this.organizationId,
    required this.leadId,
    required this.lead,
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
    required this.technologies,
    required this.overview,
    required this.overviewVersion,
    this.createdByUid,
    required this.createdAt,
    this.updatedByUid,
    required this.updatedAt,
    required this.projectMembers_on_project,
  });
}

@immutable
class GetProjectProjectLead {
  final String name;
  GetProjectProjectLead.fromJson(dynamic json):
  
  name = nativeFromJson<String>(json['name']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetProjectProjectLead otherTyped = other as GetProjectProjectLead;
    return name == otherTyped.name;
    
  }
  @override
  int get hashCode => name.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['name'] = nativeToJson<String>(name);
    return json;
  }

  GetProjectProjectLead({
    required this.name,
  });
}

@immutable
class GetProjectProjectProjectMembersOnProject {
  final String userUid;
  final String roleTag;
  final GetProjectProjectProjectMembersOnProjectUser user;
  GetProjectProjectProjectMembersOnProject.fromJson(dynamic json):
  
  userUid = nativeFromJson<String>(json['userUid']),
  roleTag = nativeFromJson<String>(json['roleTag']),
  user = GetProjectProjectProjectMembersOnProjectUser.fromJson(json['user']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetProjectProjectProjectMembersOnProject otherTyped = other as GetProjectProjectProjectMembersOnProject;
    return userUid == otherTyped.userUid && 
    roleTag == otherTyped.roleTag && 
    user == otherTyped.user;
    
  }
  @override
  int get hashCode => Object.hashAll([userUid.hashCode, roleTag.hashCode, user.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['userUid'] = nativeToJson<String>(userUid);
    json['roleTag'] = nativeToJson<String>(roleTag);
    json['user'] = user.toJson();
    return json;
  }

  GetProjectProjectProjectMembersOnProject({
    required this.userUid,
    required this.roleTag,
    required this.user,
  });
}

@immutable
class GetProjectProjectProjectMembersOnProjectUser {
  final String name;
  final String email;
  GetProjectProjectProjectMembersOnProjectUser.fromJson(dynamic json):
  
  name = nativeFromJson<String>(json['name']),
  email = nativeFromJson<String>(json['email']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetProjectProjectProjectMembersOnProjectUser otherTyped = other as GetProjectProjectProjectMembersOnProjectUser;
    return name == otherTyped.name && 
    email == otherTyped.email;
    
  }
  @override
  int get hashCode => Object.hashAll([name.hashCode, email.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['name'] = nativeToJson<String>(name);
    json['email'] = nativeToJson<String>(email);
    return json;
  }

  GetProjectProjectProjectMembersOnProjectUser({
    required this.name,
    required this.email,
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

