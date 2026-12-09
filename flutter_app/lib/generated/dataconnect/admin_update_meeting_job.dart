part of 'default.dart';

class AdminUpdateMeetingJobVariablesBuilder {
  String id;
  Optional<String> _status = Optional.optional(nativeFromJson, nativeToJson);
  Optional<int> _attempts = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _errorMessage = Optional.optional(nativeFromJson, nativeToJson);
  Optional<Timestamp> _startedAt = Optional.optional((json) => json['startedAt'] = Timestamp.fromJson(json['startedAt']), defaultSerializer);
  Optional<Timestamp> _completedAt = Optional.optional((json) => json['completedAt'] = Timestamp.fromJson(json['completedAt']), defaultSerializer);

  final FirebaseDataConnect _dataConnect;  AdminUpdateMeetingJobVariablesBuilder status(String? t) {
   _status.value = t;
   return this;
  }
  AdminUpdateMeetingJobVariablesBuilder attempts(int? t) {
   _attempts.value = t;
   return this;
  }
  AdminUpdateMeetingJobVariablesBuilder errorMessage(String? t) {
   _errorMessage.value = t;
   return this;
  }
  AdminUpdateMeetingJobVariablesBuilder startedAt(Timestamp? t) {
   _startedAt.value = t;
   return this;
  }
  AdminUpdateMeetingJobVariablesBuilder completedAt(Timestamp? t) {
   _completedAt.value = t;
   return this;
  }

  AdminUpdateMeetingJobVariablesBuilder(this._dataConnect, {required  this.id,});
  Deserializer<AdminUpdateMeetingJobData> dataDeserializer = (dynamic json)  => AdminUpdateMeetingJobData.fromJson(jsonDecode(json));
  Serializer<AdminUpdateMeetingJobVariables> varsSerializer = (AdminUpdateMeetingJobVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AdminUpdateMeetingJobData, AdminUpdateMeetingJobVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AdminUpdateMeetingJobData, AdminUpdateMeetingJobVariables> ref() {
    AdminUpdateMeetingJobVariables vars= AdminUpdateMeetingJobVariables(id: id,status: _status,attempts: _attempts,errorMessage: _errorMessage,startedAt: _startedAt,completedAt: _completedAt,);
    return _dataConnect.mutation("AdminUpdateMeetingJob", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AdminUpdateMeetingJobMeetingProcessingJobUpdate {
  final String id;
  AdminUpdateMeetingJobMeetingProcessingJobUpdate.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpdateMeetingJobMeetingProcessingJobUpdate otherTyped = other as AdminUpdateMeetingJobMeetingProcessingJobUpdate;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  AdminUpdateMeetingJobMeetingProcessingJobUpdate({
    required this.id,
  });
}

@immutable
class AdminUpdateMeetingJobData {
  final AdminUpdateMeetingJobMeetingProcessingJobUpdate? meetingProcessingJob_update;
  AdminUpdateMeetingJobData.fromJson(dynamic json):
  
  meetingProcessingJob_update = json['meetingProcessingJob_update'] == null ? null : AdminUpdateMeetingJobMeetingProcessingJobUpdate.fromJson(json['meetingProcessingJob_update']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpdateMeetingJobData otherTyped = other as AdminUpdateMeetingJobData;
    return meetingProcessingJob_update == otherTyped.meetingProcessingJob_update;
    
  }
  @override
  int get hashCode => meetingProcessingJob_update.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (meetingProcessingJob_update != null) {
      json['meetingProcessingJob_update'] = meetingProcessingJob_update!.toJson();
    }
    return json;
  }

  AdminUpdateMeetingJobData({
    this.meetingProcessingJob_update,
  });
}

@immutable
class AdminUpdateMeetingJobVariables {
  final String id;
  late final Optional<String>status;
  late final Optional<int>attempts;
  late final Optional<String>errorMessage;
  late final Optional<Timestamp>startedAt;
  late final Optional<Timestamp>completedAt;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AdminUpdateMeetingJobVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']) {
  
  
  
    status = Optional.optional(nativeFromJson, nativeToJson);
    status.value = json['status'] == null ? null : nativeFromJson<String>(json['status']);
  
  
    attempts = Optional.optional(nativeFromJson, nativeToJson);
    attempts.value = json['attempts'] == null ? null : nativeFromJson<int>(json['attempts']);
  
  
    errorMessage = Optional.optional(nativeFromJson, nativeToJson);
    errorMessage.value = json['errorMessage'] == null ? null : nativeFromJson<String>(json['errorMessage']);
  
  
    startedAt = Optional.optional((json) => json['startedAt'] = Timestamp.fromJson(json['startedAt']), defaultSerializer);
    startedAt.value = json['startedAt'] == null ? null : Timestamp.fromJson(json['startedAt']);
  
  
    completedAt = Optional.optional((json) => json['completedAt'] = Timestamp.fromJson(json['completedAt']), defaultSerializer);
    completedAt.value = json['completedAt'] == null ? null : Timestamp.fromJson(json['completedAt']);
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AdminUpdateMeetingJobVariables otherTyped = other as AdminUpdateMeetingJobVariables;
    return id == otherTyped.id && 
    status == otherTyped.status && 
    attempts == otherTyped.attempts && 
    errorMessage == otherTyped.errorMessage && 
    startedAt == otherTyped.startedAt && 
    completedAt == otherTyped.completedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, status.hashCode, attempts.hashCode, errorMessage.hashCode, startedAt.hashCode, completedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    if(status.state == OptionalState.set) {
      json['status'] = status.toJson();
    }
    if(attempts.state == OptionalState.set) {
      json['attempts'] = attempts.toJson();
    }
    if(errorMessage.state == OptionalState.set) {
      json['errorMessage'] = errorMessage.toJson();
    }
    if(startedAt.state == OptionalState.set) {
      json['startedAt'] = startedAt.toJson();
    }
    if(completedAt.state == OptionalState.set) {
      json['completedAt'] = completedAt.toJson();
    }
    return json;
  }

  AdminUpdateMeetingJobVariables({
    required this.id,
    required this.status,
    required this.attempts,
    required this.errorMessage,
    required this.startedAt,
    required this.completedAt,
  });
}

