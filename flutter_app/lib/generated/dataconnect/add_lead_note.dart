part of 'default.dart';

class AddLeadNoteVariablesBuilder {
  String organizationId;
  String leadId;
  String content;
  String authorName;

  final FirebaseDataConnect _dataConnect;
  AddLeadNoteVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.leadId,required  this.content,required  this.authorName,});
  Deserializer<AddLeadNoteData> dataDeserializer = (dynamic json)  => AddLeadNoteData.fromJson(jsonDecode(json));
  Serializer<AddLeadNoteVariables> varsSerializer = (AddLeadNoteVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<AddLeadNoteData, AddLeadNoteVariables>> execute() {
    return ref().execute();
  }

  MutationRef<AddLeadNoteData, AddLeadNoteVariables> ref() {
    AddLeadNoteVariables vars= AddLeadNoteVariables(organizationId: organizationId,leadId: leadId,content: content,authorName: authorName,);
    return _dataConnect.mutation("AddLeadNote", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class AddLeadNoteLeadNoteInsert {
  final String id;
  AddLeadNoteLeadNoteInsert.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AddLeadNoteLeadNoteInsert otherTyped = other as AddLeadNoteLeadNoteInsert;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  AddLeadNoteLeadNoteInsert({
    required this.id,
  });
}

@immutable
class AddLeadNoteData {
  final AddLeadNoteLeadNoteInsert leadNote_insert;
  AddLeadNoteData.fromJson(dynamic json):
  
  leadNote_insert = AddLeadNoteLeadNoteInsert.fromJson(json['leadNote_insert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AddLeadNoteData otherTyped = other as AddLeadNoteData;
    return leadNote_insert == otherTyped.leadNote_insert;
    
  }
  @override
  int get hashCode => leadNote_insert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['leadNote_insert'] = leadNote_insert.toJson();
    return json;
  }

  AddLeadNoteData({
    required this.leadNote_insert,
  });
}

@immutable
class AddLeadNoteVariables {
  final String organizationId;
  final String leadId;
  final String content;
  final String authorName;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  AddLeadNoteVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  leadId = nativeFromJson<String>(json['leadId']),
  content = nativeFromJson<String>(json['content']),
  authorName = nativeFromJson<String>(json['authorName']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final AddLeadNoteVariables otherTyped = other as AddLeadNoteVariables;
    return organizationId == otherTyped.organizationId && 
    leadId == otherTyped.leadId && 
    content == otherTyped.content && 
    authorName == otherTyped.authorName;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, leadId.hashCode, content.hashCode, authorName.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['leadId'] = nativeToJson<String>(leadId);
    json['content'] = nativeToJson<String>(content);
    json['authorName'] = nativeToJson<String>(authorName);
    return json;
  }

  AddLeadNoteVariables({
    required this.organizationId,
    required this.leadId,
    required this.content,
    required this.authorName,
  });
}

