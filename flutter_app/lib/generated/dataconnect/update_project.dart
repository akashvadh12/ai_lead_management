part of 'default.dart';

class UpdateProjectVariablesBuilder {
  String id;
  Optional<String> _name = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _description = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _category = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _status = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _objectives = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _scope = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _deliverables = Optional.optional(nativeFromJson, nativeToJson);
  Optional<double> _budget = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _currency = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _timeline = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _technologiesJson = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _assignedTeamJson = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _overview = Optional.optional(nativeFromJson, nativeToJson);
  Optional<int> _overviewVersion = Optional.optional(nativeFromJson, nativeToJson);

  final FirebaseDataConnect _dataConnect;  UpdateProjectVariablesBuilder name(String? t) {
   _name.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder description(String? t) {
   _description.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder category(String? t) {
   _category.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder status(String? t) {
   _status.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder objectives(String? t) {
   _objectives.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder scope(String? t) {
   _scope.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder deliverables(String? t) {
   _deliverables.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder budget(double? t) {
   _budget.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder currency(String? t) {
   _currency.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder timeline(String? t) {
   _timeline.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder technologiesJson(String? t) {
   _technologiesJson.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder assignedTeamJson(String? t) {
   _assignedTeamJson.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder overview(String? t) {
   _overview.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder overviewVersion(int? t) {
   _overviewVersion.value = t;
   return this;
  }

  UpdateProjectVariablesBuilder(this._dataConnect, {required  this.id,});
  Deserializer<UpdateProjectData> dataDeserializer = (dynamic json)  => UpdateProjectData.fromJson(jsonDecode(json));
  Serializer<UpdateProjectVariables> varsSerializer = (UpdateProjectVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<UpdateProjectData, UpdateProjectVariables>> execute() {
    return ref().execute();
  }

  MutationRef<UpdateProjectData, UpdateProjectVariables> ref() {
    UpdateProjectVariables vars= UpdateProjectVariables(id: id,name: _name,description: _description,category: _category,status: _status,objectives: _objectives,scope: _scope,deliverables: _deliverables,budget: _budget,currency: _currency,timeline: _timeline,technologiesJson: _technologiesJson,assignedTeamJson: _assignedTeamJson,overview: _overview,overviewVersion: _overviewVersion,);
    return _dataConnect.mutation("UpdateProject", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class UpdateProjectProjectUpdate {
  final String id;
  UpdateProjectProjectUpdate.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateProjectProjectUpdate otherTyped = other as UpdateProjectProjectUpdate;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  UpdateProjectProjectUpdate({
    required this.id,
  });
}

@immutable
class UpdateProjectData {
  final UpdateProjectProjectUpdate? project_update;
  UpdateProjectData.fromJson(dynamic json):
  
  project_update = json['project_update'] == null ? null : UpdateProjectProjectUpdate.fromJson(json['project_update']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateProjectData otherTyped = other as UpdateProjectData;
    return project_update == otherTyped.project_update;
    
  }
  @override
  int get hashCode => project_update.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (project_update != null) {
      json['project_update'] = project_update!.toJson();
    }
    return json;
  }

  UpdateProjectData({
    this.project_update,
  });
}

@immutable
class UpdateProjectVariables {
  final String id;
  late final Optional<String>name;
  late final Optional<String>description;
  late final Optional<String>category;
  late final Optional<String>status;
  late final Optional<String>objectives;
  late final Optional<String>scope;
  late final Optional<String>deliverables;
  late final Optional<double>budget;
  late final Optional<String>currency;
  late final Optional<String>timeline;
  late final Optional<String>technologiesJson;
  late final Optional<String>assignedTeamJson;
  late final Optional<String>overview;
  late final Optional<int>overviewVersion;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  UpdateProjectVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']) {
  
  
  
    name = Optional.optional(nativeFromJson, nativeToJson);
    name.value = json['name'] == null ? null : nativeFromJson<String>(json['name']);
  
  
    description = Optional.optional(nativeFromJson, nativeToJson);
    description.value = json['description'] == null ? null : nativeFromJson<String>(json['description']);
  
  
    category = Optional.optional(nativeFromJson, nativeToJson);
    category.value = json['category'] == null ? null : nativeFromJson<String>(json['category']);
  
  
    status = Optional.optional(nativeFromJson, nativeToJson);
    status.value = json['status'] == null ? null : nativeFromJson<String>(json['status']);
  
  
    objectives = Optional.optional(nativeFromJson, nativeToJson);
    objectives.value = json['objectives'] == null ? null : nativeFromJson<String>(json['objectives']);
  
  
    scope = Optional.optional(nativeFromJson, nativeToJson);
    scope.value = json['scope'] == null ? null : nativeFromJson<String>(json['scope']);
  
  
    deliverables = Optional.optional(nativeFromJson, nativeToJson);
    deliverables.value = json['deliverables'] == null ? null : nativeFromJson<String>(json['deliverables']);
  
  
    budget = Optional.optional(nativeFromJson, nativeToJson);
    budget.value = json['budget'] == null ? null : nativeFromJson<double>(json['budget']);
  
  
    currency = Optional.optional(nativeFromJson, nativeToJson);
    currency.value = json['currency'] == null ? null : nativeFromJson<String>(json['currency']);
  
  
    timeline = Optional.optional(nativeFromJson, nativeToJson);
    timeline.value = json['timeline'] == null ? null : nativeFromJson<String>(json['timeline']);
  
  
    technologiesJson = Optional.optional(nativeFromJson, nativeToJson);
    technologiesJson.value = json['technologiesJson'] == null ? null : nativeFromJson<String>(json['technologiesJson']);
  
  
    assignedTeamJson = Optional.optional(nativeFromJson, nativeToJson);
    assignedTeamJson.value = json['assignedTeamJson'] == null ? null : nativeFromJson<String>(json['assignedTeamJson']);
  
  
    overview = Optional.optional(nativeFromJson, nativeToJson);
    overview.value = json['overview'] == null ? null : nativeFromJson<String>(json['overview']);
  
  
    overviewVersion = Optional.optional(nativeFromJson, nativeToJson);
    overviewVersion.value = json['overviewVersion'] == null ? null : nativeFromJson<int>(json['overviewVersion']);
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateProjectVariables otherTyped = other as UpdateProjectVariables;
    return id == otherTyped.id && 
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
    overviewVersion == otherTyped.overviewVersion;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, name.hashCode, description.hashCode, category.hashCode, status.hashCode, objectives.hashCode, scope.hashCode, deliverables.hashCode, budget.hashCode, currency.hashCode, timeline.hashCode, technologiesJson.hashCode, assignedTeamJson.hashCode, overview.hashCode, overviewVersion.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    if(name.state == OptionalState.set) {
      json['name'] = name.toJson();
    }
    if(description.state == OptionalState.set) {
      json['description'] = description.toJson();
    }
    if(category.state == OptionalState.set) {
      json['category'] = category.toJson();
    }
    if(status.state == OptionalState.set) {
      json['status'] = status.toJson();
    }
    if(objectives.state == OptionalState.set) {
      json['objectives'] = objectives.toJson();
    }
    if(scope.state == OptionalState.set) {
      json['scope'] = scope.toJson();
    }
    if(deliverables.state == OptionalState.set) {
      json['deliverables'] = deliverables.toJson();
    }
    if(budget.state == OptionalState.set) {
      json['budget'] = budget.toJson();
    }
    if(currency.state == OptionalState.set) {
      json['currency'] = currency.toJson();
    }
    if(timeline.state == OptionalState.set) {
      json['timeline'] = timeline.toJson();
    }
    if(technologiesJson.state == OptionalState.set) {
      json['technologiesJson'] = technologiesJson.toJson();
    }
    if(assignedTeamJson.state == OptionalState.set) {
      json['assignedTeamJson'] = assignedTeamJson.toJson();
    }
    if(overview.state == OptionalState.set) {
      json['overview'] = overview.toJson();
    }
    if(overviewVersion.state == OptionalState.set) {
      json['overviewVersion'] = overviewVersion.toJson();
    }
    return json;
  }

  UpdateProjectVariables({
    required this.id,
    required this.name,
    required this.description,
    required this.category,
    required this.status,
    required this.objectives,
    required this.scope,
    required this.deliverables,
    required this.budget,
    required this.currency,
    required this.timeline,
    required this.technologiesJson,
    required this.assignedTeamJson,
    required this.overview,
    required this.overviewVersion,
  });
}

