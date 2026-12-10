part of 'default.dart';

class GetProjectPlanVariablesBuilder {
  String id;

  final FirebaseDataConnect _dataConnect;
  GetProjectPlanVariablesBuilder(this._dataConnect, {required  this.id,});
  Deserializer<GetProjectPlanData> dataDeserializer = (dynamic json)  => GetProjectPlanData.fromJson(jsonDecode(json));
  Serializer<GetProjectPlanVariables> varsSerializer = (GetProjectPlanVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<GetProjectPlanData, GetProjectPlanVariables>> execute() {
    return ref().execute();
  }

  QueryRef<GetProjectPlanData, GetProjectPlanVariables> ref() {
    GetProjectPlanVariables vars= GetProjectPlanVariables(id: id,);
    return _dataConnect.query("GetProjectPlan", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class GetProjectPlanProjectPlan {
  final String id;
  final String organizationId;
  final String projectId;
  final int version;
  final String title;
  final String summary;
  final String status;
  final AnyValue plan;
  final String instructions;
  final String provider;
  final String model;
  final String generatedBy;
  final String? parentPlanId;
  final Timestamp? lastSentAt;
  final String? createdByUid;
  final GetProjectPlanProjectPlanCreatedBy? createdBy;
  final Timestamp createdAt;
  final String? updatedByUid;
  final Timestamp updatedAt;
  final List<GetProjectPlanProjectPlanProjectPlanMeetingsOnPlan> projectPlanMeetings_on_plan;
  final List<GetProjectPlanProjectPlanProjectPlanAnalysesOnPlan> projectPlanAnalyses_on_plan;
  GetProjectPlanProjectPlan.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  projectId = nativeFromJson<String>(json['projectId']),
  version = nativeFromJson<int>(json['version']),
  title = nativeFromJson<String>(json['title']),
  summary = nativeFromJson<String>(json['summary']),
  status = nativeFromJson<String>(json['status']),
  plan = AnyValue.fromJson(json['plan']),
  instructions = nativeFromJson<String>(json['instructions']),
  provider = nativeFromJson<String>(json['provider']),
  model = nativeFromJson<String>(json['model']),
  generatedBy = nativeFromJson<String>(json['generatedBy']),
  parentPlanId = json['parentPlanId'] == null ? null : nativeFromJson<String>(json['parentPlanId']),
  lastSentAt = json['lastSentAt'] == null ? null : Timestamp.fromJson(json['lastSentAt']),
  createdByUid = json['createdByUid'] == null ? null : nativeFromJson<String>(json['createdByUid']),
  createdBy = json['createdBy'] == null ? null : GetProjectPlanProjectPlanCreatedBy.fromJson(json['createdBy']),
  createdAt = Timestamp.fromJson(json['createdAt']),
  updatedByUid = json['updatedByUid'] == null ? null : nativeFromJson<String>(json['updatedByUid']),
  updatedAt = Timestamp.fromJson(json['updatedAt']),
  projectPlanMeetings_on_plan = (json['projectPlanMeetings_on_plan'] as List<dynamic>)
        .map((e) => GetProjectPlanProjectPlanProjectPlanMeetingsOnPlan.fromJson(e))
        .toList(),
  projectPlanAnalyses_on_plan = (json['projectPlanAnalyses_on_plan'] as List<dynamic>)
        .map((e) => GetProjectPlanProjectPlanProjectPlanAnalysesOnPlan.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetProjectPlanProjectPlan otherTyped = other as GetProjectPlanProjectPlan;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    projectId == otherTyped.projectId && 
    version == otherTyped.version && 
    title == otherTyped.title && 
    summary == otherTyped.summary && 
    status == otherTyped.status && 
    plan == otherTyped.plan && 
    instructions == otherTyped.instructions && 
    provider == otherTyped.provider && 
    model == otherTyped.model && 
    generatedBy == otherTyped.generatedBy && 
    parentPlanId == otherTyped.parentPlanId && 
    lastSentAt == otherTyped.lastSentAt && 
    createdByUid == otherTyped.createdByUid && 
    createdBy == otherTyped.createdBy && 
    createdAt == otherTyped.createdAt && 
    updatedByUid == otherTyped.updatedByUid && 
    updatedAt == otherTyped.updatedAt && 
    projectPlanMeetings_on_plan == otherTyped.projectPlanMeetings_on_plan && 
    projectPlanAnalyses_on_plan == otherTyped.projectPlanAnalyses_on_plan;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, projectId.hashCode, version.hashCode, title.hashCode, summary.hashCode, status.hashCode, plan.hashCode, instructions.hashCode, provider.hashCode, model.hashCode, generatedBy.hashCode, parentPlanId.hashCode, lastSentAt.hashCode, createdByUid.hashCode, createdBy.hashCode, createdAt.hashCode, updatedByUid.hashCode, updatedAt.hashCode, projectPlanMeetings_on_plan.hashCode, projectPlanAnalyses_on_plan.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['projectId'] = nativeToJson<String>(projectId);
    json['version'] = nativeToJson<int>(version);
    json['title'] = nativeToJson<String>(title);
    json['summary'] = nativeToJson<String>(summary);
    json['status'] = nativeToJson<String>(status);
    json['plan'] = plan.toJson();
    json['instructions'] = nativeToJson<String>(instructions);
    json['provider'] = nativeToJson<String>(provider);
    json['model'] = nativeToJson<String>(model);
    json['generatedBy'] = nativeToJson<String>(generatedBy);
    if (parentPlanId != null) {
      json['parentPlanId'] = nativeToJson<String?>(parentPlanId);
    }
    if (lastSentAt != null) {
      json['lastSentAt'] = lastSentAt!.toJson();
    }
    if (createdByUid != null) {
      json['createdByUid'] = nativeToJson<String?>(createdByUid);
    }
    if (createdBy != null) {
      json['createdBy'] = createdBy!.toJson();
    }
    json['createdAt'] = createdAt.toJson();
    if (updatedByUid != null) {
      json['updatedByUid'] = nativeToJson<String?>(updatedByUid);
    }
    json['updatedAt'] = updatedAt.toJson();
    json['projectPlanMeetings_on_plan'] = projectPlanMeetings_on_plan.map((e) => e.toJson()).toList();
    json['projectPlanAnalyses_on_plan'] = projectPlanAnalyses_on_plan.map((e) => e.toJson()).toList();
    return json;
  }

  GetProjectPlanProjectPlan({
    required this.id,
    required this.organizationId,
    required this.projectId,
    required this.version,
    required this.title,
    required this.summary,
    required this.status,
    required this.plan,
    required this.instructions,
    required this.provider,
    required this.model,
    required this.generatedBy,
    this.parentPlanId,
    this.lastSentAt,
    this.createdByUid,
    this.createdBy,
    required this.createdAt,
    this.updatedByUid,
    required this.updatedAt,
    required this.projectPlanMeetings_on_plan,
    required this.projectPlanAnalyses_on_plan,
  });
}

@immutable
class GetProjectPlanProjectPlanCreatedBy {
  final String name;
  GetProjectPlanProjectPlanCreatedBy.fromJson(dynamic json):
  
  name = nativeFromJson<String>(json['name']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetProjectPlanProjectPlanCreatedBy otherTyped = other as GetProjectPlanProjectPlanCreatedBy;
    return name == otherTyped.name;
    
  }
  @override
  int get hashCode => name.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['name'] = nativeToJson<String>(name);
    return json;
  }

  GetProjectPlanProjectPlanCreatedBy({
    required this.name,
  });
}

@immutable
class GetProjectPlanProjectPlanProjectPlanMeetingsOnPlan {
  final String meetingId;
  GetProjectPlanProjectPlanProjectPlanMeetingsOnPlan.fromJson(dynamic json):
  
  meetingId = nativeFromJson<String>(json['meetingId']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetProjectPlanProjectPlanProjectPlanMeetingsOnPlan otherTyped = other as GetProjectPlanProjectPlanProjectPlanMeetingsOnPlan;
    return meetingId == otherTyped.meetingId;
    
  }
  @override
  int get hashCode => meetingId.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['meetingId'] = nativeToJson<String>(meetingId);
    return json;
  }

  GetProjectPlanProjectPlanProjectPlanMeetingsOnPlan({
    required this.meetingId,
  });
}

@immutable
class GetProjectPlanProjectPlanProjectPlanAnalysesOnPlan {
  final String analysisId;
  GetProjectPlanProjectPlanProjectPlanAnalysesOnPlan.fromJson(dynamic json):
  
  analysisId = nativeFromJson<String>(json['analysisId']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetProjectPlanProjectPlanProjectPlanAnalysesOnPlan otherTyped = other as GetProjectPlanProjectPlanProjectPlanAnalysesOnPlan;
    return analysisId == otherTyped.analysisId;
    
  }
  @override
  int get hashCode => analysisId.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['analysisId'] = nativeToJson<String>(analysisId);
    return json;
  }

  GetProjectPlanProjectPlanProjectPlanAnalysesOnPlan({
    required this.analysisId,
  });
}

@immutable
class GetProjectPlanData {
  final GetProjectPlanProjectPlan? projectPlan;
  GetProjectPlanData.fromJson(dynamic json):
  
  projectPlan = json['projectPlan'] == null ? null : GetProjectPlanProjectPlan.fromJson(json['projectPlan']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetProjectPlanData otherTyped = other as GetProjectPlanData;
    return projectPlan == otherTyped.projectPlan;
    
  }
  @override
  int get hashCode => projectPlan.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (projectPlan != null) {
      json['projectPlan'] = projectPlan!.toJson();
    }
    return json;
  }

  GetProjectPlanData({
    this.projectPlan,
  });
}

@immutable
class GetProjectPlanVariables {
  final String id;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  GetProjectPlanVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetProjectPlanVariables otherTyped = other as GetProjectPlanVariables;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  GetProjectPlanVariables({
    required this.id,
  });
}

