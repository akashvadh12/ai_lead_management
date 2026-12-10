part of 'default.dart';

class AdminDeleteLeadCascadeVariablesBuilder {
  String leadId;

  final FirebaseDataConnect _dataConnect;
  AdminDeleteLeadCascadeVariablesBuilder(this._dataConnect, {required  this.leadId,});
  Deserializer<AdminDeleteLeadCascadeData> dataDeserializer = (dynamic json)  => AdminDeleteLeadCascadeData.fromJson(jsonDecode(json));
  Serializer<AdminDeleteLeadCascadeVariables> varsSerializer = (AdminDeleteLeadCascadeVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminDeleteLeadCascadeData, AdminDeleteLeadCascadeVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminDeleteLeadCascadeData, AdminDeleteLeadCascadeVariables> ref() {
    AdminDeleteLeadCascadeVariables vars= AdminDeleteLeadCascadeVariables(leadId: leadId,);
    return _dataConnect.mutation("AdminDeleteLeadCascade", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminDeleteLeadCascadeLeadDelete {
  final String id;
  AdminDeleteLeadCascadeLeadDelete.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminDeleteLeadCascadeLeadDelete otherTyped = other as AdminDeleteLeadCascadeLeadDelete;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  AdminDeleteLeadCascadeLeadDelete({
    required this.id,
  });
}

@immutable
class AdminDeleteLeadCascadeData {
  final int aiAnalysis_deleteMany;
  final int project_deleteMany;
  final int leadNote_deleteMany;
  final AdminDeleteLeadCascadeLeadDelete? lead_delete;
  AdminDeleteLeadCascadeData.fromJson(dynamic json):
  
  aiAnalysis_deleteMany = nativeFromJson<int>(json['aiAnalysis_deleteMany']),
  project_deleteMany = nativeFromJson<int>(json['project_deleteMany']),
  leadNote_deleteMany = nativeFromJson<int>(json['leadNote_deleteMany']),
  lead_delete = json['lead_delete'] == null ? null : AdminDeleteLeadCascadeLeadDelete.fromJson(json['lead_delete']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminDeleteLeadCascadeData otherTyped = other as AdminDeleteLeadCascadeData;
    return aiAnalysis_deleteMany == otherTyped.aiAnalysis_deleteMany && 
    project_deleteMany == otherTyped.project_deleteMany && 
    leadNote_deleteMany == otherTyped.leadNote_deleteMany && 
    lead_delete == otherTyped.lead_delete;
    
  }
  @override
  int get hashCode => Object.hashAll([aiAnalysis_deleteMany.hashCode, project_deleteMany.hashCode, leadNote_deleteMany.hashCode, lead_delete.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['aiAnalysis_deleteMany'] = nativeToJson<int>(aiAnalysis_deleteMany);
    json['project_deleteMany'] = nativeToJson<int>(project_deleteMany);
    json['leadNote_deleteMany'] = nativeToJson<int>(leadNote_deleteMany);
    if (lead_delete != null) {
      json['lead_delete'] = lead_delete!.toJson();
    }
    return json;
  }

  AdminDeleteLeadCascadeData({
    required this.aiAnalysis_deleteMany,
    required this.project_deleteMany,
    required this.leadNote_deleteMany,
    this.lead_delete,
  });
}

@immutable
class AdminDeleteLeadCascadeVariables {
  final String leadId;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminDeleteLeadCascadeVariables.fromJson(Map<String, dynamic> json):
  
  leadId = nativeFromJson<String>(json['leadId']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminDeleteLeadCascadeVariables otherTyped = other as AdminDeleteLeadCascadeVariables;
    return leadId == otherTyped.leadId;
    
  }
  @override
  int get hashCode => leadId.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['leadId'] = nativeToJson<String>(leadId);
    return json;
  }

  AdminDeleteLeadCascadeVariables({
    required this.leadId,
  });
}

