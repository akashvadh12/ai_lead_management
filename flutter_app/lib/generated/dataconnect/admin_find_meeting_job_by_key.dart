part of 'default.dart';

class AdminFindMeetingJobByKeyVariablesBuilder {
  String meetingId;
  String idempotencyKey;

  final FirebaseDataConnect _dataConnect;
  AdminFindMeetingJobByKeyVariablesBuilder(this._dataConnect, {required  this.meetingId,required  this.idempotencyKey,});
  Deserializer<AdminFindMeetingJobByKeyData> dataDeserializer = (dynamic json)  => AdminFindMeetingJobByKeyData.fromJson(jsonDecode(json));
  Serializer<AdminFindMeetingJobByKeyVariables> varsSerializer = (AdminFindMeetingJobByKeyVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<AdminFindMeetingJobByKeyData, AdminFindMeetingJobByKeyVariables>> execute() {
    return ref().execute();
  }

  QueryRef<AdminFindMeetingJobByKeyData, AdminFindMeetingJobByKeyVariables> ref() {
    AdminFindMeetingJobByKeyVariables vars= AdminFindMeetingJobByKeyVariables(meetingId: meetingId,idempotencyKey: idempotencyKey,);
    return _dataConnect.query("AdminFindMeetingJobByKey", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminFindMeetingJobByKeyMeetingProcessingJobs {
  final String id;
  final String organizationId;
  final String meetingId;
  final String idempotencyKey;
  final String status;
  final int attempts;
  final String errorMessage;
  final String triggeredBy;
  final Timestamp? startedAt;
  final Timestamp? completedAt;
  final Timestamp createdAt;
  final Timestamp updatedAt;
  AdminFindMeetingJobByKeyMeetingProcessingJobs.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  meetingId = nativeFromJson<String>(json['meetingId']),
  idempotencyKey = nativeFromJson<String>(json['idempotencyKey']),
  status = nativeFromJson<String>(json['status']),
  attempts = nativeFromJson<int>(json['attempts']),
  errorMessage = nativeFromJson<String>(json['errorMessage']),
  triggeredBy = nativeFromJson<String>(json['triggeredBy']),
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

    final AdminFindMeetingJobByKeyMeetingProcessingJobs otherTyped = other as AdminFindMeetingJobByKeyMeetingProcessingJobs;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    meetingId == otherTyped.meetingId && 
    idempotencyKey == otherTyped.idempotencyKey && 
    status == otherTyped.status && 
    attempts == otherTyped.attempts && 
    errorMessage == otherTyped.errorMessage && 
    triggeredBy == otherTyped.triggeredBy && 
    startedAt == otherTyped.startedAt && 
    completedAt == otherTyped.completedAt && 
    createdAt == otherTyped.createdAt && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, meetingId.hashCode, idempotencyKey.hashCode, status.hashCode, attempts.hashCode, errorMessage.hashCode, triggeredBy.hashCode, startedAt.hashCode, completedAt.hashCode, createdAt.hashCode, updatedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['meetingId'] = nativeToJson<String>(meetingId);
    json['idempotencyKey'] = nativeToJson<String>(idempotencyKey);
    json['status'] = nativeToJson<String>(status);
    json['attempts'] = nativeToJson<int>(attempts);
    json['errorMessage'] = nativeToJson<String>(errorMessage);
    json['triggeredBy'] = nativeToJson<String>(triggeredBy);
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

  AdminFindMeetingJobByKeyMeetingProcessingJobs({
    required this.id,
    required this.organizationId,
    required this.meetingId,
    required this.idempotencyKey,
    required this.status,
    required this.attempts,
    required this.errorMessage,
    required this.triggeredBy,
    this.startedAt,
    this.completedAt,
    required this.createdAt,
    required this.updatedAt,
  });
}

@immutable
class AdminFindMeetingJobByKeyData {
  final List<AdminFindMeetingJobByKeyMeetingProcessingJobs> meetingProcessingJobs;
  AdminFindMeetingJobByKeyData.fromJson(dynamic json):
  
  meetingProcessingJobs = (json['meetingProcessingJobs'] as List<dynamic>)
        .map((e) => AdminFindMeetingJobByKeyMeetingProcessingJobs.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminFindMeetingJobByKeyData otherTyped = other as AdminFindMeetingJobByKeyData;
    return meetingProcessingJobs == otherTyped.meetingProcessingJobs;
    
  }
  @override
  int get hashCode => meetingProcessingJobs.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['meetingProcessingJobs'] = meetingProcessingJobs.map((e) => e.toJson()).toList();
    return json;
  }

  AdminFindMeetingJobByKeyData({
    required this.meetingProcessingJobs,
  });
}

@immutable
class AdminFindMeetingJobByKeyVariables {
  final String meetingId;
  final String idempotencyKey;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminFindMeetingJobByKeyVariables.fromJson(Map<String, dynamic> json):
  
  meetingId = nativeFromJson<String>(json['meetingId']),
  idempotencyKey = nativeFromJson<String>(json['idempotencyKey']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminFindMeetingJobByKeyVariables otherTyped = other as AdminFindMeetingJobByKeyVariables;
    return meetingId == otherTyped.meetingId && 
    idempotencyKey == otherTyped.idempotencyKey;
    
  }
  @override
  int get hashCode => Object.hashAll([meetingId.hashCode, idempotencyKey.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['meetingId'] = nativeToJson<String>(meetingId);
    json['idempotencyKey'] = nativeToJson<String>(idempotencyKey);
    return json;
  }

  AdminFindMeetingJobByKeyVariables({
    required this.meetingId,
    required this.idempotencyKey,
  });
}

