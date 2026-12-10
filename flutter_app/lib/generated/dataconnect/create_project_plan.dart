part of 'default.dart';

class CreateProjectPlanVariablesBuilder {
  String organizationId;
  String projectId;
  int version;
  String title;
  String summary;
  String planJson;
  String sourceMeetingIdsJson;
  String sourceAnalysisIdsJson;
  String instructions;
  String provider;
  String model;
  String generatedBy;
  Optional<String> _parentPlanId = Optional.optional(nativeFromJson, nativeToJson);
  String createdBy;
  String createdByName;

  final FirebaseDataConnect _dataConnect;  CreateProjectPlanVariablesBuilder parentPlanId(String? t) {
   _parentPlanId.value = t;
   return this;
  }

  CreateProjectPlanVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.projectId,required  this.version,required  this.title,required  this.summary,required  this.planJson,required  this.sourceMeetingIdsJson,required  this.sourceAnalysisIdsJson,required  this.instructions,required  this.provider,required  this.model,required  this.generatedBy,required  this.createdBy,required  this.createdByName,});
  Deserializer<CreateProjectPlanData> dataDeserializer = (dynamic json)  => CreateProjectPlanData.fromJson(jsonDecode(json));
  Serializer<CreateProjectPlanVariables> varsSerializer = (CreateProjectPlanVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<CreateProjectPlanData, CreateProjectPlanVariables>> execute() {
    return ref().execute();
  }

  MutationRef<CreateProjectPlanData, CreateProjectPlanVariables> ref() {
    CreateProjectPlanVariables vars= CreateProjectPlanVariables(organizationId: organizationId,projectId: projectId,version: version,title: title,summary: summary,planJson: planJson,sourceMeetingIdsJson: sourceMeetingIdsJson,sourceAnalysisIdsJson: sourceAnalysisIdsJson,instructions: instructions,provider: provider,model: model,generatedBy: generatedBy,parentPlanId: _parentPlanId,createdBy: createdBy,createdByName: createdByName,);
    return _dataConnect.mutation("CreateProjectPlan", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class CreateProjectPlanProjectPlanInsert {
  final String id;
  CreateProjectPlanProjectPlanInsert.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateProjectPlanProjectPlanInsert otherTyped = other as CreateProjectPlanProjectPlanInsert;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  CreateProjectPlanProjectPlanInsert({
    required this.id,
  });
}

@immutable
class CreateProjectPlanData {
  final CreateProjectPlanProjectPlanInsert projectPlan_insert;
  CreateProjectPlanData.fromJson(dynamic json):
  
  projectPlan_insert = CreateProjectPlanProjectPlanInsert.fromJson(json['projectPlan_insert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateProjectPlanData otherTyped = other as CreateProjectPlanData;
    return projectPlan_insert == otherTyped.projectPlan_insert;
    
  }
  @override
  int get hashCode => projectPlan_insert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['projectPlan_insert'] = projectPlan_insert.toJson();
    return json;
  }

  CreateProjectPlanData({
    required this.projectPlan_insert,
  });
}

@immutable
class CreateProjectPlanVariables {
  final String organizationId;
  final String projectId;
  final int version;
  final String title;
  final String summary;
  final String planJson;
  final String sourceMeetingIdsJson;
  final String sourceAnalysisIdsJson;
  final String instructions;
  final String provider;
  final String model;
  final String generatedBy;
  late final Optional<String>parentPlanId;
  final String createdBy;
  final String createdByName;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  CreateProjectPlanVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  projectId = nativeFromJson<String>(json['projectId']),
  version = nativeFromJson<int>(json['version']),
  title = nativeFromJson<String>(json['title']),
  summary = nativeFromJson<String>(json['summary']),
  planJson = nativeFromJson<String>(json['planJson']),
  sourceMeetingIdsJson = nativeFromJson<String>(json['sourceMeetingIdsJson']),
  sourceAnalysisIdsJson = nativeFromJson<String>(json['sourceAnalysisIdsJson']),
  instructions = nativeFromJson<String>(json['instructions']),
  provider = nativeFromJson<String>(json['provider']),
  model = nativeFromJson<String>(json['model']),
  generatedBy = nativeFromJson<String>(json['generatedBy']),
  createdBy = nativeFromJson<String>(json['createdBy']),
  createdByName = nativeFromJson<String>(json['createdByName']) {
  
  
  
  
  
  
  
  
  
  
  
  
  
  
    parentPlanId = Optional.optional(nativeFromJson, nativeToJson);
    parentPlanId.value = json['parentPlanId'] == null ? null : nativeFromJson<String>(json['parentPlanId']);
  
  
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateProjectPlanVariables otherTyped = other as CreateProjectPlanVariables;
    return organizationId == otherTyped.organizationId && 
    projectId == otherTyped.projectId && 
    version == otherTyped.version && 
    title == otherTyped.title && 
    summary == otherTyped.summary && 
    planJson == otherTyped.planJson && 
    sourceMeetingIdsJson == otherTyped.sourceMeetingIdsJson && 
    sourceAnalysisIdsJson == otherTyped.sourceAnalysisIdsJson && 
    instructions == otherTyped.instructions && 
    provider == otherTyped.provider && 
    model == otherTyped.model && 
    generatedBy == otherTyped.generatedBy && 
    parentPlanId == otherTyped.parentPlanId && 
    createdBy == otherTyped.createdBy && 
    createdByName == otherTyped.createdByName;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, projectId.hashCode, version.hashCode, title.hashCode, summary.hashCode, planJson.hashCode, sourceMeetingIdsJson.hashCode, sourceAnalysisIdsJson.hashCode, instructions.hashCode, provider.hashCode, model.hashCode, generatedBy.hashCode, parentPlanId.hashCode, createdBy.hashCode, createdByName.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['projectId'] = nativeToJson<String>(projectId);
    json['version'] = nativeToJson<int>(version);
    json['title'] = nativeToJson<String>(title);
    json['summary'] = nativeToJson<String>(summary);
    json['planJson'] = nativeToJson<String>(planJson);
    json['sourceMeetingIdsJson'] = nativeToJson<String>(sourceMeetingIdsJson);
    json['sourceAnalysisIdsJson'] = nativeToJson<String>(sourceAnalysisIdsJson);
    json['instructions'] = nativeToJson<String>(instructions);
    json['provider'] = nativeToJson<String>(provider);
    json['model'] = nativeToJson<String>(model);
    json['generatedBy'] = nativeToJson<String>(generatedBy);
    if(parentPlanId.state == OptionalState.set) {
      json['parentPlanId'] = parentPlanId.toJson();
    }
    json['createdBy'] = nativeToJson<String>(createdBy);
    json['createdByName'] = nativeToJson<String>(createdByName);
    return json;
  }

  CreateProjectPlanVariables({
    required this.organizationId,
    required this.projectId,
    required this.version,
    required this.title,
    required this.summary,
    required this.planJson,
    required this.sourceMeetingIdsJson,
    required this.sourceAnalysisIdsJson,
    required this.instructions,
    required this.provider,
    required this.model,
    required this.generatedBy,
    required this.parentPlanId,
    required this.createdBy,
    required this.createdByName,
  });
}

