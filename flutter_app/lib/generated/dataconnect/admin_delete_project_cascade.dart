part of 'default.dart';

class AdminDeleteProjectCascadeVariablesBuilder {
  String projectId;

  final FirebaseDataConnect _dataConnect;
  AdminDeleteProjectCascadeVariablesBuilder(this._dataConnect, {required  this.projectId,});
  Deserializer<AdminDeleteProjectCascadeData> dataDeserializer = (dynamic json)  => AdminDeleteProjectCascadeData.fromJson(jsonDecode(json));
  Serializer<AdminDeleteProjectCascadeVariables> varsSerializer = (AdminDeleteProjectCascadeVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminDeleteProjectCascadeData, AdminDeleteProjectCascadeVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminDeleteProjectCascadeData, AdminDeleteProjectCascadeVariables> ref() {
    AdminDeleteProjectCascadeVariables vars= AdminDeleteProjectCascadeVariables(projectId: projectId,);
    return _dataConnect.mutation("AdminDeleteProjectCascade", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminDeleteProjectCascadeProjectDelete {
  final String id;
  AdminDeleteProjectCascadeProjectDelete.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminDeleteProjectCascadeProjectDelete otherTyped = other as AdminDeleteProjectCascadeProjectDelete;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  AdminDeleteProjectCascadeProjectDelete({
    required this.id,
  });
}

@immutable
class AdminDeleteProjectCascadeData {
  final int aiAnalysis_deleteMany;
  final AdminDeleteProjectCascadeProjectDelete? project_delete;
  AdminDeleteProjectCascadeData.fromJson(dynamic json):
  
  aiAnalysis_deleteMany = nativeFromJson<int>(json['aiAnalysis_deleteMany']),
  project_delete = json['project_delete'] == null ? null : AdminDeleteProjectCascadeProjectDelete.fromJson(json['project_delete']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminDeleteProjectCascadeData otherTyped = other as AdminDeleteProjectCascadeData;
    return aiAnalysis_deleteMany == otherTyped.aiAnalysis_deleteMany && 
    project_delete == otherTyped.project_delete;
    
  }
  @override
  int get hashCode => Object.hashAll([aiAnalysis_deleteMany.hashCode, project_delete.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['aiAnalysis_deleteMany'] = nativeToJson<int>(aiAnalysis_deleteMany);
    if (project_delete != null) {
      json['project_delete'] = project_delete!.toJson();
    }
    return json;
  }

  AdminDeleteProjectCascadeData({
    required this.aiAnalysis_deleteMany,
    this.project_delete,
  });
}

@immutable
class AdminDeleteProjectCascadeVariables {
  final String projectId;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminDeleteProjectCascadeVariables.fromJson(Map<String, dynamic> json):
  
  projectId = nativeFromJson<String>(json['projectId']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminDeleteProjectCascadeVariables otherTyped = other as AdminDeleteProjectCascadeVariables;
    return projectId == otherTyped.projectId;
    
  }
  @override
  int get hashCode => projectId.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['projectId'] = nativeToJson<String>(projectId);
    return json;
  }

  AdminDeleteProjectCascadeVariables({
    required this.projectId,
  });
}

