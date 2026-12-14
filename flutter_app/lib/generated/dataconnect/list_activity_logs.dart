part of 'default.dart';

class ListActivityLogsVariablesBuilder {
  String organizationId;

  final FirebaseDataConnect _dataConnect;
  ListActivityLogsVariablesBuilder(this._dataConnect, {required  this.organizationId,});
  Deserializer<ListActivityLogsData> dataDeserializer = (dynamic json)  => ListActivityLogsData.fromJson(jsonDecode(json));
  Serializer<ListActivityLogsVariables> varsSerializer = (ListActivityLogsVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<ListActivityLogsData, ListActivityLogsVariables>> execute() {
    return ref().execute();
  }

  QueryRef<ListActivityLogsData, ListActivityLogsVariables> ref() {
    ListActivityLogsVariables vars= ListActivityLogsVariables(organizationId: organizationId,);
    return _dataConnect.query("ListActivityLogs", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class ListActivityLogsActivityLogs {
  final String id;
  final String organizationId;
  final String action;
  final String entityType;
  final String? entityId;
  final String? leadId;
  final String? projectId;
  final String? actorUid;
  final ListActivityLogsActivityLogsActor? actor;
  final String summary;
  final Timestamp createdAt;
  ListActivityLogsActivityLogs.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  action = nativeFromJson<String>(json['action']),
  entityType = nativeFromJson<String>(json['entityType']),
  entityId = json['entityId'] == null ? null : nativeFromJson<String>(json['entityId']),
  leadId = json['leadId'] == null ? null : nativeFromJson<String>(json['leadId']),
  projectId = json['projectId'] == null ? null : nativeFromJson<String>(json['projectId']),
  actorUid = json['actorUid'] == null ? null : nativeFromJson<String>(json['actorUid']),
  actor = json['actor'] == null ? null : ListActivityLogsActivityLogsActor.fromJson(json['actor']),
  summary = nativeFromJson<String>(json['summary']),
  createdAt = Timestamp.fromJson(json['createdAt']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListActivityLogsActivityLogs otherTyped = other as ListActivityLogsActivityLogs;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    action == otherTyped.action && 
    entityType == otherTyped.entityType && 
    entityId == otherTyped.entityId && 
    leadId == otherTyped.leadId && 
    projectId == otherTyped.projectId && 
    actorUid == otherTyped.actorUid && 
    actor == otherTyped.actor && 
    summary == otherTyped.summary && 
    createdAt == otherTyped.createdAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, action.hashCode, entityType.hashCode, entityId.hashCode, leadId.hashCode, projectId.hashCode, actorUid.hashCode, actor.hashCode, summary.hashCode, createdAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['action'] = nativeToJson<String>(action);
    json['entityType'] = nativeToJson<String>(entityType);
    if (entityId != null) {
      json['entityId'] = nativeToJson<String?>(entityId);
    }
    if (leadId != null) {
      json['leadId'] = nativeToJson<String?>(leadId);
    }
    if (projectId != null) {
      json['projectId'] = nativeToJson<String?>(projectId);
    }
    if (actorUid != null) {
      json['actorUid'] = nativeToJson<String?>(actorUid);
    }
    if (actor != null) {
      json['actor'] = actor!.toJson();
    }
    json['summary'] = nativeToJson<String>(summary);
    json['createdAt'] = createdAt.toJson();
    return json;
  }

  ListActivityLogsActivityLogs({
    required this.id,
    required this.organizationId,
    required this.action,
    required this.entityType,
    this.entityId,
    this.leadId,
    this.projectId,
    this.actorUid,
    this.actor,
    required this.summary,
    required this.createdAt,
  });
}

@immutable
class ListActivityLogsActivityLogsActor {
  final String name;
  ListActivityLogsActivityLogsActor.fromJson(dynamic json):
  
  name = nativeFromJson<String>(json['name']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListActivityLogsActivityLogsActor otherTyped = other as ListActivityLogsActivityLogsActor;
    return name == otherTyped.name;
    
  }
  @override
  int get hashCode => name.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['name'] = nativeToJson<String>(name);
    return json;
  }

  ListActivityLogsActivityLogsActor({
    required this.name,
  });
}

@immutable
class ListActivityLogsData {
  final List<ListActivityLogsActivityLogs> activityLogs;
  ListActivityLogsData.fromJson(dynamic json):
  
  activityLogs = (json['activityLogs'] as List<dynamic>)
        .map((e) => ListActivityLogsActivityLogs.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListActivityLogsData otherTyped = other as ListActivityLogsData;
    return activityLogs == otherTyped.activityLogs;
    
  }
  @override
  int get hashCode => activityLogs.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['activityLogs'] = activityLogs.map((e) => e.toJson()).toList();
    return json;
  }

  ListActivityLogsData({
    required this.activityLogs,
  });
}

@immutable
class ListActivityLogsVariables {
  final String organizationId;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  ListActivityLogsVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListActivityLogsVariables otherTyped = other as ListActivityLogsVariables;
    return organizationId == otherTyped.organizationId;
    
  }
  @override
  int get hashCode => organizationId.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    return json;
  }

  ListActivityLogsVariables({
    required this.organizationId,
  });
}

