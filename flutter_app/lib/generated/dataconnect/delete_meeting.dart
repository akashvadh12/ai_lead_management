part of 'default.dart';

class DeleteMeetingVariablesBuilder {
  String id;

  final FirebaseDataConnect _dataConnect;
  DeleteMeetingVariablesBuilder(this._dataConnect, {required  this.id,});
  Deserializer<DeleteMeetingData> dataDeserializer = (dynamic json)  => DeleteMeetingData.fromJson(jsonDecode(json));
  Serializer<DeleteMeetingVariables> varsSerializer = (DeleteMeetingVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<DeleteMeetingData, DeleteMeetingVariables>> execute() {
    return ref().execute();
  }

  MutationRef<DeleteMeetingData, DeleteMeetingVariables> ref() {
    DeleteMeetingVariables vars= DeleteMeetingVariables(id: id,);
    return _dataConnect.mutation("DeleteMeeting", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class DeleteMeetingMeetingDelete {
  final String id;
  DeleteMeetingMeetingDelete.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final DeleteMeetingMeetingDelete otherTyped = other as DeleteMeetingMeetingDelete;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  DeleteMeetingMeetingDelete({
    required this.id,
  });
}

@immutable
class DeleteMeetingData {
  final DeleteMeetingMeetingDelete? meeting_delete;
  DeleteMeetingData.fromJson(dynamic json):
  
  meeting_delete = json['meeting_delete'] == null ? null : DeleteMeetingMeetingDelete.fromJson(json['meeting_delete']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final DeleteMeetingData otherTyped = other as DeleteMeetingData;
    return meeting_delete == otherTyped.meeting_delete;
    
  }
  @override
  int get hashCode => meeting_delete.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (meeting_delete != null) {
      json['meeting_delete'] = meeting_delete!.toJson();
    }
    return json;
  }

  DeleteMeetingData({
    this.meeting_delete,
  });
}

@immutable
class DeleteMeetingVariables {
  final String id;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  DeleteMeetingVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final DeleteMeetingVariables otherTyped = other as DeleteMeetingVariables;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  DeleteMeetingVariables({
    required this.id,
  });
}

