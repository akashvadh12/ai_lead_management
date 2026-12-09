part of 'default.dart';

class DeleteAiAnalysisVariablesBuilder {
  String id;

  final FirebaseDataConnect _dataConnect;
  DeleteAiAnalysisVariablesBuilder(this._dataConnect, {required  this.id,});
  Deserializer<DeleteAiAnalysisData> dataDeserializer = (dynamic json)  => DeleteAiAnalysisData.fromJson(jsonDecode(json));
  Serializer<DeleteAiAnalysisVariables> varsSerializer = (DeleteAiAnalysisVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<DeleteAiAnalysisData, DeleteAiAnalysisVariables>> execute() {
    return ref().execute();
  }

  MutationRef<DeleteAiAnalysisData, DeleteAiAnalysisVariables> ref() {
    DeleteAiAnalysisVariables vars= DeleteAiAnalysisVariables(id: id,);
    return _dataConnect.mutation("DeleteAiAnalysis", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class DeleteAiAnalysisAiAnalysisDelete {
  final String id;
  DeleteAiAnalysisAiAnalysisDelete.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final DeleteAiAnalysisAiAnalysisDelete otherTyped = other as DeleteAiAnalysisAiAnalysisDelete;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  DeleteAiAnalysisAiAnalysisDelete({
    required this.id,
  });
}

@immutable
class DeleteAiAnalysisData {
  final DeleteAiAnalysisAiAnalysisDelete? aiAnalysis_delete;
  DeleteAiAnalysisData.fromJson(dynamic json):
  
  aiAnalysis_delete = json['aiAnalysis_delete'] == null ? null : DeleteAiAnalysisAiAnalysisDelete.fromJson(json['aiAnalysis_delete']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final DeleteAiAnalysisData otherTyped = other as DeleteAiAnalysisData;
    return aiAnalysis_delete == otherTyped.aiAnalysis_delete;
    
  }
  @override
  int get hashCode => aiAnalysis_delete.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (aiAnalysis_delete != null) {
      json['aiAnalysis_delete'] = aiAnalysis_delete!.toJson();
    }
    return json;
  }

  DeleteAiAnalysisData({
    this.aiAnalysis_delete,
  });
}

@immutable
class DeleteAiAnalysisVariables {
  final String id;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  DeleteAiAnalysisVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final DeleteAiAnalysisVariables otherTyped = other as DeleteAiAnalysisVariables;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  DeleteAiAnalysisVariables({
    required this.id,
  });
}

