part of 'default.dart';

class AdminInsertMeetingJobVariablesBuilder {
  String organizationId;
  String meetingId;
  String idempotencyKey;
  String triggeredBy;

  final FirebaseDataConnect _dataConnect;
  AdminInsertMeetingJobVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.meetingId,required  this.idempotencyKey,required  this.triggeredBy,});
  Deserializer<AdminInsertMeetingJobData> dataDeserializer = (dynamic json)  => AdminInsertMeetingJobData.fromJson(jsonDecode(json));
  Serializer<AdminInsertMeetingJobVariables> varsSerializer = (AdminInsertMeetingJobVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminInsertMeetingJobData, AdminInsertMeetingJobVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminInsertMeetingJobData, AdminInsertMeetingJobVariables> ref() {
    AdminInsertMeetingJobVariables vars= AdminInsertMeetingJobVariables(organizationId: organizationId,meetingId: meetingId,idempotencyKey: idempotencyKey,triggeredBy: triggeredBy,);
    return _dataConnect.mutation("AdminInsertMeetingJob", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminInsertMeetingJobMeetingProcessingJobInsert {
  final String id;
  AdminInsertMeetingJobMeetingProcessingJobInsert.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminInsertMeetingJobMeetingProcessingJobInsert otherTyped = other as AdminInsertMeetingJobMeetingProcessingJobInsert;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  AdminInsertMeetingJobMeetingProcessingJobInsert({
    required this.id,
  });
}

@immutable
class AdminInsertMeetingJobData {
  final AdminInsertMeetingJobMeetingProcessingJobInsert meetingProcessingJob_insert;
  AdminInsertMeetingJobData.fromJson(dynamic json):
  
  meetingProcessingJob_insert = AdminInsertMeetingJobMeetingProcessingJobInsert.fromJson(json['meetingProcessingJob_insert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminInsertMeetingJobData otherTyped = other as AdminInsertMeetingJobData;
    return meetingProcessingJob_insert == otherTyped.meetingProcessingJob_insert;
    
  }
  @override
  int get hashCode => meetingProcessingJob_insert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['meetingProcessingJob_insert'] = meetingProcessingJob_insert.toJson();
    return json;
  }

  AdminInsertMeetingJobData({
    required this.meetingProcessingJob_insert,
  });
}

@immutable
class AdminInsertMeetingJobVariables {
  final String organizationId;
  final String meetingId;
  final String idempotencyKey;
  final String triggeredBy;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminInsertMeetingJobVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  meetingId = nativeFromJson<String>(json['meetingId']),
  idempotencyKey = nativeFromJson<String>(json['idempotencyKey']),
  triggeredBy = nativeFromJson<String>(json['triggeredBy']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminInsertMeetingJobVariables otherTyped = other as AdminInsertMeetingJobVariables;
    return organizationId == otherTyped.organizationId && 
    meetingId == otherTyped.meetingId && 
    idempotencyKey == otherTyped.idempotencyKey && 
    triggeredBy == otherTyped.triggeredBy;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, meetingId.hashCode, idempotencyKey.hashCode, triggeredBy.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['meetingId'] = nativeToJson<String>(meetingId);
    json['idempotencyKey'] = nativeToJson<String>(idempotencyKey);
    json['triggeredBy'] = nativeToJson<String>(triggeredBy);
    return json;
  }

  AdminInsertMeetingJobVariables({
    required this.organizationId,
    required this.meetingId,
    required this.idempotencyKey,
    required this.triggeredBy,
  });
}

