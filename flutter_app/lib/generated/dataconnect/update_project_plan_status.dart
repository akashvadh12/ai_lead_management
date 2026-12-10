part of 'default.dart';

class UpdateProjectPlanStatusVariablesBuilder {
  String id;
  String status;
  Optional<String> _title = Optional.optional(nativeFromJson, nativeToJson);
  String updatedBy;

  final FirebaseDataConnect _dataConnect;  UpdateProjectPlanStatusVariablesBuilder title(String? t) {
   _title.value = t;
   return this;
  }

  UpdateProjectPlanStatusVariablesBuilder(this._dataConnect, {required  this.id,required  this.status,required  this.updatedBy,});
  Deserializer<UpdateProjectPlanStatusData> dataDeserializer = (dynamic json)  => UpdateProjectPlanStatusData.fromJson(jsonDecode(json));
  Serializer<UpdateProjectPlanStatusVariables> varsSerializer = (UpdateProjectPlanStatusVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<UpdateProjectPlanStatusData, UpdateProjectPlanStatusVariables>> execute() {
    return ref().execute();
  }

  MutationRef<UpdateProjectPlanStatusData, UpdateProjectPlanStatusVariables> ref() {
    UpdateProjectPlanStatusVariables vars= UpdateProjectPlanStatusVariables(id: id,status: status,title: _title,updatedBy: updatedBy,);
    return _dataConnect.mutation("UpdateProjectPlanStatus", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class UpdateProjectPlanStatusProjectPlanUpdate {
  final String id;
  UpdateProjectPlanStatusProjectPlanUpdate.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateProjectPlanStatusProjectPlanUpdate otherTyped = other as UpdateProjectPlanStatusProjectPlanUpdate;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  UpdateProjectPlanStatusProjectPlanUpdate({
    required this.id,
  });
}

@immutable
class UpdateProjectPlanStatusData {
  final UpdateProjectPlanStatusProjectPlanUpdate? projectPlan_update;
  UpdateProjectPlanStatusData.fromJson(dynamic json):
  
  projectPlan_update = json['projectPlan_update'] == null ? null : UpdateProjectPlanStatusProjectPlanUpdate.fromJson(json['projectPlan_update']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateProjectPlanStatusData otherTyped = other as UpdateProjectPlanStatusData;
    return projectPlan_update == otherTyped.projectPlan_update;
    
  }
  @override
  int get hashCode => projectPlan_update.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (projectPlan_update != null) {
      json['projectPlan_update'] = projectPlan_update!.toJson();
    }
    return json;
  }

  UpdateProjectPlanStatusData({
    this.projectPlan_update,
  });
}

@immutable
class UpdateProjectPlanStatusVariables {
  final String id;
  final String status;
  late final Optional<String>title;
  final String updatedBy;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  UpdateProjectPlanStatusVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']),
  status = nativeFromJson<String>(json['status']),
  updatedBy = nativeFromJson<String>(json['updatedBy']) {
  
  
  
  
    title = Optional.optional(nativeFromJson, nativeToJson);
    title.value = json['title'] == null ? null : nativeFromJson<String>(json['title']);
  
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateProjectPlanStatusVariables otherTyped = other as UpdateProjectPlanStatusVariables;
    return id == otherTyped.id && 
    status == otherTyped.status && 
    title == otherTyped.title && 
    updatedBy == otherTyped.updatedBy;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, status.hashCode, title.hashCode, updatedBy.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['status'] = nativeToJson<String>(status);
    if(title.state == OptionalState.set) {
      json['title'] = title.toJson();
    }
    json['updatedBy'] = nativeToJson<String>(updatedBy);
    return json;
  }

  UpdateProjectPlanStatusVariables({
    required this.id,
    required this.status,
    required this.title,
    required this.updatedBy,
  });
}

