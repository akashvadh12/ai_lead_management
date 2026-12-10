part of 'default.dart';

class AdminGetMeetingJobVariablesBuilder {
  String id;

  final FirebaseDataConnect _dataConnect;
  AdminGetMeetingJobVariablesBuilder(this._dataConnect, {required  this.id,});
  Deserializer<AdminGetMeetingJobData> dataDeserializer = (dynamic json)  => AdminGetMeetingJobData.fromJson(jsonDecode(json));
  Serializer<AdminGetMeetingJobVariables> varsSerializer = (AdminGetMeetingJobVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<AdminGetMeetingJobData, AdminGetMeetingJobVariables>> execute() {
    return ref().execute();
  }

  QueryRef<AdminGetMeetingJobData, AdminGetMeetingJobVariables> ref() {
    AdminGetMeetingJobVariables vars= AdminGetMeetingJobVariables(id: id,);
    return _dataConnect.query("AdminGetMeetingJob", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminGetMeetingJobMeetingProcessingJob {
  final String id;
  final String organizationId;
  final String meetingId;
  final String idempotencyKey;
  final String status;
  final int attempts;
  final String errorMessage;
  final String? triggeredByUid;
  final Timestamp? startedAt;
  final Timestamp? completedAt;
  final Timestamp createdAt;
  final Timestamp updatedAt;
  AdminGetMeetingJobMeetingProcessingJob.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  meetingId = nativeFromJson<String>(json['meetingId']),
  idempotencyKey = nativeFromJson<String>(json['idempotencyKey']),
  status = nativeFromJson<String>(json['status']),
  attempts = nativeFromJson<int>(json['attempts']),
  errorMessage = nativeFromJson<String>(json['errorMessage']),
  triggeredByUid = json['triggeredByUid'] == null ? null : nativeFromJson<String>(json['triggeredByUid']),
  startedAt = json['startedAt'] == null ? null : Timestamp.fromJson(json['startedAt']),
  completedAt = json['completedAt'] == null ? null : Timestamp.fromJson(json['completedAt']),
  createdAt = Timestamp.fromJson(json['createdAt']),
  updatedAt = Timestamp.fromJson(json['updatedAt']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminGetMeetingJobMeetingProcessingJob otherTyped = other as AdminGetMeetingJobMeetingProcessingJob;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    meetingId == otherTyped.meetingId && 
    idempotencyKey == otherTyped.idempotencyKey && 
    status == otherTyped.status && 
    attempts == otherTyped.attempts && 
    errorMessage == otherTyped.errorMessage && 
    triggeredByUid == otherTyped.triggeredByUid && 
    startedAt == otherTyped.startedAt && 
    completedAt == otherTyped.completedAt && 
    createdAt == otherTyped.createdAt && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, meetingId.hashCode, idempotencyKey.hashCode, status.hashCode, attempts.hashCode, errorMessage.hashCode, triggeredByUid.hashCode, startedAt.hashCode, completedAt.hashCode, createdAt.hashCode, updatedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['meetingId'] = nativeToJson<String>(meetingId);
    json['idempotencyKey'] = nativeToJson<String>(idempotencyKey);
    json['status'] = nativeToJson<String>(status);
    json['attempts'] = nativeToJson<int>(attempts);
    json['errorMessage'] = nativeToJson<String>(errorMessage);
    if (triggeredByUid != null) {
      json['triggeredByUid'] = nativeToJson<String?>(triggeredByUid);
    }
    if (startedAt != null) {
      json['startedAt'] = startedAt!.toJson();
    }
    if (completedAt != null) {
      json['completedAt'] = completedAt!.toJson();
    }
    json['createdAt'] = createdAt.toJson();
    json['updatedAt'] = updatedAt.toJson();
    return json;
  }

  AdminGetMeetingJobMeetingProcessingJob({
    required this.id,
    required this.organizationId,
    required this.meetingId,
    required this.idempotencyKey,
    required this.status,
    required this.attempts,
    required this.errorMessage,
    this.triggeredByUid,
    this.startedAt,
    this.completedAt,
    required this.createdAt,
    required this.updatedAt,
  });
}

@immutable
class AdminGetMeetingJobData {
  final AdminGetMeetingJobMeetingProcessingJob? meetingProcessingJob;
  AdminGetMeetingJobData.fromJson(dynamic json):
  
  meetingProcessingJob = json['meetingProcessingJob'] == null ? null : AdminGetMeetingJobMeetingProcessingJob.fromJson(json['meetingProcessingJob']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminGetMeetingJobData otherTyped = other as AdminGetMeetingJobData;
    return meetingProcessingJob == otherTyped.meetingProcessingJob;
    
  }
  @override
  int get hashCode => meetingProcessingJob.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (meetingProcessingJob != null) {
      json['meetingProcessingJob'] = meetingProcessingJob!.toJson();
    }
    return json;
  }

  AdminGetMeetingJobData({
    this.meetingProcessingJob,
  });
}

@immutable
class AdminGetMeetingJobVariables {
  final String id;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminGetMeetingJobVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminGetMeetingJobVariables otherTyped = other as AdminGetMeetingJobVariables;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  AdminGetMeetingJobVariables({
    required this.id,
  });
}

