part of 'default.dart';

class DeleteLeadNoteVariablesBuilder {
  String id;

  final FirebaseDataConnect _dataConnect;
  DeleteLeadNoteVariablesBuilder(this._dataConnect, {required  this.id,});
  Deserializer<DeleteLeadNoteData> dataDeserializer = (dynamic json)  => DeleteLeadNoteData.fromJson(jsonDecode(json));
  Serializer<DeleteLeadNoteVariables> varsSerializer = (DeleteLeadNoteVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<DeleteLeadNoteData, DeleteLeadNoteVariables>> execute() {
    return ref().execute();
  }

  MutationRef<DeleteLeadNoteData, DeleteLeadNoteVariables> ref() {
    DeleteLeadNoteVariables vars= DeleteLeadNoteVariables(id: id,);
    return _dataConnect.mutation("DeleteLeadNote", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class DeleteLeadNoteLeadNoteDelete {
  final String id;
  DeleteLeadNoteLeadNoteDelete.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final DeleteLeadNoteLeadNoteDelete otherTyped = other as DeleteLeadNoteLeadNoteDelete;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  DeleteLeadNoteLeadNoteDelete({
    required this.id,
  });
}

@immutable
class DeleteLeadNoteData {
  final DeleteLeadNoteLeadNoteDelete? leadNote_delete;
  DeleteLeadNoteData.fromJson(dynamic json):
  
  leadNote_delete = json['leadNote_delete'] == null ? null : DeleteLeadNoteLeadNoteDelete.fromJson(json['leadNote_delete']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final DeleteLeadNoteData otherTyped = other as DeleteLeadNoteData;
    return leadNote_delete == otherTyped.leadNote_delete;
    
  }
  @override
  int get hashCode => leadNote_delete.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (leadNote_delete != null) {
      json['leadNote_delete'] = leadNote_delete!.toJson();
    }
    return json;
  }

  DeleteLeadNoteData({
    this.leadNote_delete,
  });
}

@immutable
class DeleteLeadNoteVariables {
  final String id;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  DeleteLeadNoteVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final DeleteLeadNoteVariables otherTyped = other as DeleteLeadNoteVariables;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  DeleteLeadNoteVariables({
    required this.id,
  });
}

