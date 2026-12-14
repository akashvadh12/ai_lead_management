part of 'default.dart';

class ListLeadNotesVariablesBuilder {
  String leadId;

  final FirebaseDataConnect _dataConnect;
  ListLeadNotesVariablesBuilder(this._dataConnect, {required  this.leadId,});
  Deserializer<ListLeadNotesData> dataDeserializer = (dynamic json)  => ListLeadNotesData.fromJson(jsonDecode(json));
  Serializer<ListLeadNotesVariables> varsSerializer = (ListLeadNotesVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<ListLeadNotesData, ListLeadNotesVariables>> execute() {
    return ref().execute();
  }

  QueryRef<ListLeadNotesData, ListLeadNotesVariables> ref() {
    ListLeadNotesVariables vars= ListLeadNotesVariables(leadId: leadId,);
    return _dataConnect.query("ListLeadNotes", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class ListLeadNotesLeadNotes {
  final String id;
  final String organizationId;
  final String leadId;
  final String content;
  final String? authorUid;
  final ListLeadNotesLeadNotesAuthor? author;
  final Timestamp createdAt;
  ListLeadNotesLeadNotes.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  leadId = nativeFromJson<String>(json['leadId']),
  content = nativeFromJson<String>(json['content']),
  authorUid = json['authorUid'] == null ? null : nativeFromJson<String>(json['authorUid']),
  author = json['author'] == null ? null : ListLeadNotesLeadNotesAuthor.fromJson(json['author']),
  createdAt = Timestamp.fromJson(json['createdAt']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListLeadNotesLeadNotes otherTyped = other as ListLeadNotesLeadNotes;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    leadId == otherTyped.leadId && 
    content == otherTyped.content && 
    authorUid == otherTyped.authorUid && 
    author == otherTyped.author && 
    createdAt == otherTyped.createdAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, leadId.hashCode, content.hashCode, authorUid.hashCode, author.hashCode, createdAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['leadId'] = nativeToJson<String>(leadId);
    json['content'] = nativeToJson<String>(content);
    if (authorUid != null) {
      json['authorUid'] = nativeToJson<String?>(authorUid);
    }
    if (author != null) {
      json['author'] = author!.toJson();
    }
    json['createdAt'] = createdAt.toJson();
    return json;
  }

  ListLeadNotesLeadNotes({
    required this.id,
    required this.organizationId,
    required this.leadId,
    required this.content,
    this.authorUid,
    this.author,
    required this.createdAt,
  });
}

@immutable
class ListLeadNotesLeadNotesAuthor {
  final String name;
  ListLeadNotesLeadNotesAuthor.fromJson(dynamic json):
  
  name = nativeFromJson<String>(json['name']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListLeadNotesLeadNotesAuthor otherTyped = other as ListLeadNotesLeadNotesAuthor;
    return name == otherTyped.name;
    
  }
  @override
  int get hashCode => name.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['name'] = nativeToJson<String>(name);
    return json;
  }

  ListLeadNotesLeadNotesAuthor({
    required this.name,
  });
}

@immutable
class ListLeadNotesData {
  final List<ListLeadNotesLeadNotes> leadNotes;
  ListLeadNotesData.fromJson(dynamic json):
  
  leadNotes = (json['leadNotes'] as List<dynamic>)
        .map((e) => ListLeadNotesLeadNotes.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListLeadNotesData otherTyped = other as ListLeadNotesData;
    return leadNotes == otherTyped.leadNotes;
    
  }
  @override
  int get hashCode => leadNotes.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['leadNotes'] = leadNotes.map((e) => e.toJson()).toList();
    return json;
  }

  ListLeadNotesData({
    required this.leadNotes,
  });
}

@immutable
class ListLeadNotesVariables {
  final String leadId;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  ListLeadNotesVariables.fromJson(Map<String, dynamic> json):
  
  leadId = nativeFromJson<String>(json['leadId']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListLeadNotesVariables otherTyped = other as ListLeadNotesVariables;
    return leadId == otherTyped.leadId;
    
  }
  @override
  int get hashCode => leadId.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['leadId'] = nativeToJson<String>(leadId);
    return json;
  }

  ListLeadNotesVariables({
    required this.leadId,
  });
}

