part of 'default.dart';

class CreateProjectVariablesBuilder {
  String organizationId;
  String leadId;
  String leadName;
  String name;
  String description;
  String category;
  String status;
  String objectives;
  String scope;
  String deliverables;
  Optional<double> _budget = Optional.optional(nativeFromJson, nativeToJson);
  String currency;
  String timeline;
  String technologiesJson;

  final FirebaseDataConnect _dataConnect;  CreateProjectVariablesBuilder budget(double? t) {
   _budget.value = t;
   return this;
  }

  CreateProjectVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.leadId,required  this.leadName,required  this.name,required  this.description,required  this.category,required  this.status,required  this.objectives,required  this.scope,required  this.deliverables,required  this.currency,required  this.timeline,required  this.technologiesJson,});
  Deserializer<CreateProjectData> dataDeserializer = (dynamic json)  => CreateProjectData.fromJson(jsonDecode(json));
  Serializer<CreateProjectVariables> varsSerializer = (CreateProjectVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<CreateProjectData, CreateProjectVariables>> execute() {
    return ref().execute();
  }

  MutationRef<CreateProjectData, CreateProjectVariables> ref() {
    CreateProjectVariables vars= CreateProjectVariables(organizationId: organizationId,leadId: leadId,leadName: leadName,name: name,description: description,category: category,status: status,objectives: objectives,scope: scope,deliverables: deliverables,budget: _budget,currency: currency,timeline: timeline,technologiesJson: technologiesJson,);
    return _dataConnect.mutation("CreateProject", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class CreateProjectProjectInsert {
  final String id;
  CreateProjectProjectInsert.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateProjectProjectInsert otherTyped = other as CreateProjectProjectInsert;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  CreateProjectProjectInsert({
    required this.id,
  });
}

@immutable
class CreateProjectData {
  final CreateProjectProjectInsert project_insert;
  CreateProjectData.fromJson(dynamic json):
  
  project_insert = CreateProjectProjectInsert.fromJson(json['project_insert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateProjectData otherTyped = other as CreateProjectData;
    return project_insert == otherTyped.project_insert;
    
  }
  @override
  int get hashCode => project_insert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['project_insert'] = project_insert.toJson();
    return json;
  }

  CreateProjectData({
    required this.project_insert,
  });
}

@immutable
class CreateProjectVariables {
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
  late final Optional<double>budget;
  final String currency;
  final String timeline;
  final String technologiesJson;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  CreateProjectVariables.fromJson(Map<String, dynamic> json):
  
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
  currency = nativeFromJson<String>(json['currency']),
  timeline = nativeFromJson<String>(json['timeline']),
  technologiesJson = nativeFromJson<String>(json['technologiesJson']) {
  
  
  
  
  
  
  
  
  
  
  
  
    budget = Optional.optional(nativeFromJson, nativeToJson);
    budget.value = json['budget'] == null ? null : nativeFromJson<double>(json['budget']);
  
  
  
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateProjectVariables otherTyped = other as CreateProjectVariables;
    return organizationId == otherTyped.organizationId && 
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
    technologiesJson == otherTyped.technologiesJson;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, leadId.hashCode, leadName.hashCode, name.hashCode, description.hashCode, category.hashCode, status.hashCode, objectives.hashCode, scope.hashCode, deliverables.hashCode, budget.hashCode, currency.hashCode, timeline.hashCode, technologiesJson.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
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
    if(budget.state == OptionalState.set) {
      json['budget'] = budget.toJson();
    }
    json['currency'] = nativeToJson<String>(currency);
    json['timeline'] = nativeToJson<String>(timeline);
    json['technologiesJson'] = nativeToJson<String>(technologiesJson);
    return json;
  }

  CreateProjectVariables({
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
    required this.budget,
    required this.currency,
    required this.timeline,
    required this.technologiesJson,
  });
}

