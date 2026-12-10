part of 'default.dart';

class AdminInsertActivityLogVariablesBuilder {
  String organizationId;
  String action;
  String entityType;
  Optional<String> _entityId = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _leadId = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _projectId = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _actorUid = Optional.optional(nativeFromJson, nativeToJson);
  String summary;

  final FirebaseDataConnect _dataConnect;  AdminInsertActivityLogVariablesBuilder entityId(String? t) {
   _entityId.value = t;
   return this;
  }
  AdminInsertActivityLogVariablesBuilder leadId(String? t) {
   _leadId.value = t;
   return this;
  }
  AdminInsertActivityLogVariablesBuilder projectId(String? t) {
   _projectId.value = t;
   return this;
  }
  AdminInsertActivityLogVariablesBuilder actorUid(String? t) {
   _actorUid.value = t;
   return this;
  }

  AdminInsertActivityLogVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.action,required  this.entityType,required  this.summary,});
  Deserializer<AdminInsertActivityLogData> dataDeserializer = (dynamic json)  => AdminInsertActivityLogData.fromJson(jsonDecode(json));
  Serializer<AdminInsertActivityLogVariables> varsSerializer = (AdminInsertActivityLogVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminInsertActivityLogData, AdminInsertActivityLogVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminInsertActivityLogData, AdminInsertActivityLogVariables> ref() {
    AdminInsertActivityLogVariables vars= AdminInsertActivityLogVariables(organizationId: organizationId,action: action,entityType: entityType,entityId: _entityId,leadId: _leadId,projectId: _projectId,actorUid: _actorUid,summary: summary,);
    return _dataConnect.mutation("AdminInsertActivityLog", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminInsertActivityLogActivityLogInsert {
  final String id;
  AdminInsertActivityLogActivityLogInsert.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminInsertActivityLogActivityLogInsert otherTyped = other as AdminInsertActivityLogActivityLogInsert;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  AdminInsertActivityLogActivityLogInsert({
    required this.id,
  });
}

@immutable
class AdminInsertActivityLogData {
  final AdminInsertActivityLogActivityLogInsert activityLog_insert;
  AdminInsertActivityLogData.fromJson(dynamic json):
  
  activityLog_insert = AdminInsertActivityLogActivityLogInsert.fromJson(json['activityLog_insert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminInsertActivityLogData otherTyped = other as AdminInsertActivityLogData;
    return activityLog_insert == otherTyped.activityLog_insert;
    
  }
  @override
  int get hashCode => activityLog_insert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['activityLog_insert'] = activityLog_insert.toJson();
    return json;
  }

  AdminInsertActivityLogData({
    required this.activityLog_insert,
  });
}

@immutable
class AdminInsertActivityLogVariables {
  final String organizationId;
  final String action;
  final String entityType;
  late final Optional<String>entityId;
  late final Optional<String>leadId;
  late final Optional<String>projectId;
  late final Optional<String>actorUid;
  final String summary;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminInsertActivityLogVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  action = nativeFromJson<String>(json['action']),
  entityType = nativeFromJson<String>(json['entityType']),
  summary = nativeFromJson<String>(json['summary']) {
  
  
  
  
  
    entityId = Optional.optional(nativeFromJson, nativeToJson);
    entityId.value = json['entityId'] == null ? null : nativeFromJson<String>(json['entityId']);
  
  
    leadId = Optional.optional(nativeFromJson, nativeToJson);
    leadId.value = json['leadId'] == null ? null : nativeFromJson<String>(json['leadId']);
  
  
    projectId = Optional.optional(nativeFromJson, nativeToJson);
    projectId.value = json['projectId'] == null ? null : nativeFromJson<String>(json['projectId']);
  
  
    actorUid = Optional.optional(nativeFromJson, nativeToJson);
    actorUid.value = json['actorUid'] == null ? null : nativeFromJson<String>(json['actorUid']);
  
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminInsertActivityLogVariables otherTyped = other as AdminInsertActivityLogVariables;
    return organizationId == otherTyped.organizationId && 
    action == otherTyped.action && 
    entityType == otherTyped.entityType && 
    entityId == otherTyped.entityId && 
    leadId == otherTyped.leadId && 
    projectId == otherTyped.projectId && 
    actorUid == otherTyped.actorUid && 
    summary == otherTyped.summary;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, action.hashCode, entityType.hashCode, entityId.hashCode, leadId.hashCode, projectId.hashCode, actorUid.hashCode, summary.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['action'] = nativeToJson<String>(action);
    json['entityType'] = nativeToJson<String>(entityType);
    if(entityId.state == OptionalState.set) {
      json['entityId'] = entityId.toJson();
    }
    if(leadId.state == OptionalState.set) {
      json['leadId'] = leadId.toJson();
    }
    if(projectId.state == OptionalState.set) {
      json['projectId'] = projectId.toJson();
    }
    if(actorUid.state == OptionalState.set) {
      json['actorUid'] = actorUid.toJson();
    }
    json['summary'] = nativeToJson<String>(summary);
    return json;
  }

  AdminInsertActivityLogVariables({
    required this.organizationId,
    required this.action,
    required this.entityType,
    required this.entityId,
    required this.leadId,
    required this.projectId,
    required this.actorUid,
    required this.summary,
  });
}

