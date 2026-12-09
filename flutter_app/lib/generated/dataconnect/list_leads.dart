part of 'default.dart';

class ListLeadsVariablesBuilder {
  String organizationId;
  bool archived;

  final FirebaseDataConnect _dataConnect;
  ListLeadsVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.archived,});
  Deserializer<ListLeadsData> dataDeserializer = (dynamic json)  => ListLeadsData.fromJson(jsonDecode(json));
  Serializer<ListLeadsVariables> varsSerializer = (ListLeadsVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<ListLeadsData, ListLeadsVariables>> execute() {
    return ref().execute();
  }

  QueryRef<ListLeadsData, ListLeadsVariables> ref() {
    ListLeadsVariables vars= ListLeadsVariables(organizationId: organizationId,archived: archived,);
    return _dataConnect.query("ListLeads", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class ListLeadsLeads {
  final String id;
  final String organizationId;
  final String name;
  final String companyName;
  final String contactPerson;
  final String email;
  final String phone;
  final String whatsapp;
  final String source;
  final String status;
  final String priority;
  final String? assignedToUid;
  final String? assignedToName;
  final String description;
  final String tagsJson;
  final bool archived;
  final Timestamp? lastContactedAt;
  final String createdBy;
  final Timestamp createdAt;
  final String updatedBy;
  final Timestamp updatedAt;
  ListLeadsLeads.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  organizationId = nativeFromJson<String>(json['organizationId']),
  name = nativeFromJson<String>(json['name']),
  companyName = nativeFromJson<String>(json['companyName']),
  contactPerson = nativeFromJson<String>(json['contactPerson']),
  email = nativeFromJson<String>(json['email']),
  phone = nativeFromJson<String>(json['phone']),
  whatsapp = nativeFromJson<String>(json['whatsapp']),
  source = nativeFromJson<String>(json['source']),
  status = nativeFromJson<String>(json['status']),
  priority = nativeFromJson<String>(json['priority']),
  assignedToUid = json['assignedToUid'] == null ? null : nativeFromJson<String>(json['assignedToUid']),
  assignedToName = json['assignedToName'] == null ? null : nativeFromJson<String>(json['assignedToName']),
  description = nativeFromJson<String>(json['description']),
  tagsJson = nativeFromJson<String>(json['tagsJson']),
  archived = nativeFromJson<bool>(json['archived']),
  lastContactedAt = json['lastContactedAt'] == null ? null : Timestamp.fromJson(json['lastContactedAt']),
  createdBy = nativeFromJson<String>(json['createdBy']),
  createdAt = Timestamp.fromJson(json['createdAt']),
  updatedBy = nativeFromJson<String>(json['updatedBy']),
  updatedAt = Timestamp.fromJson(json['updatedAt']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListLeadsLeads otherTyped = other as ListLeadsLeads;
    return id == otherTyped.id && 
    organizationId == otherTyped.organizationId && 
    name == otherTyped.name && 
    companyName == otherTyped.companyName && 
    contactPerson == otherTyped.contactPerson && 
    email == otherTyped.email && 
    phone == otherTyped.phone && 
    whatsapp == otherTyped.whatsapp && 
    source == otherTyped.source && 
    status == otherTyped.status && 
    priority == otherTyped.priority && 
    assignedToUid == otherTyped.assignedToUid && 
    assignedToName == otherTyped.assignedToName && 
    description == otherTyped.description && 
    tagsJson == otherTyped.tagsJson && 
    archived == otherTyped.archived && 
    lastContactedAt == otherTyped.lastContactedAt && 
    createdBy == otherTyped.createdBy && 
    createdAt == otherTyped.createdAt && 
    updatedBy == otherTyped.updatedBy && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, name.hashCode, companyName.hashCode, contactPerson.hashCode, email.hashCode, phone.hashCode, whatsapp.hashCode, source.hashCode, status.hashCode, priority.hashCode, assignedToUid.hashCode, assignedToName.hashCode, description.hashCode, tagsJson.hashCode, archived.hashCode, lastContactedAt.hashCode, createdBy.hashCode, createdAt.hashCode, updatedBy.hashCode, updatedAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['name'] = nativeToJson<String>(name);
    json['companyName'] = nativeToJson<String>(companyName);
    json['contactPerson'] = nativeToJson<String>(contactPerson);
    json['email'] = nativeToJson<String>(email);
    json['phone'] = nativeToJson<String>(phone);
    json['whatsapp'] = nativeToJson<String>(whatsapp);
    json['source'] = nativeToJson<String>(source);
    json['status'] = nativeToJson<String>(status);
    json['priority'] = nativeToJson<String>(priority);
    if (assignedToUid != null) {
      json['assignedToUid'] = nativeToJson<String?>(assignedToUid);
    }
    if (assignedToName != null) {
      json['assignedToName'] = nativeToJson<String?>(assignedToName);
    }
    json['description'] = nativeToJson<String>(description);
    json['tagsJson'] = nativeToJson<String>(tagsJson);
    json['archived'] = nativeToJson<bool>(archived);
    if (lastContactedAt != null) {
      json['lastContactedAt'] = lastContactedAt!.toJson();
    }
    json['createdBy'] = nativeToJson<String>(createdBy);
    json['createdAt'] = createdAt.toJson();
    json['updatedBy'] = nativeToJson<String>(updatedBy);
    json['updatedAt'] = updatedAt.toJson();
    return json;
  }

  ListLeadsLeads({
    required this.id,
    required this.organizationId,
    required this.name,
    required this.companyName,
    required this.contactPerson,
    required this.email,
    required this.phone,
    required this.whatsapp,
    required this.source,
    required this.status,
    required this.priority,
    this.assignedToUid,
    this.assignedToName,
    required this.description,
    required this.tagsJson,
    required this.archived,
    this.lastContactedAt,
    required this.createdBy,
    required this.createdAt,
    required this.updatedBy,
    required this.updatedAt,
  });
}

@immutable
class ListLeadsData {
  final List<ListLeadsLeads> leads;
  ListLeadsData.fromJson(dynamic json):
  
  leads = (json['leads'] as List<dynamic>)
        .map((e) => ListLeadsLeads.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListLeadsData otherTyped = other as ListLeadsData;
    return leads == otherTyped.leads;
    
  }
  @override
  int get hashCode => leads.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['leads'] = leads.map((e) => e.toJson()).toList();
    return json;
  }

  ListLeadsData({
    required this.leads,
  });
}

@immutable
class ListLeadsVariables {
  final String organizationId;
  final bool archived;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  ListLeadsVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  archived = nativeFromJson<bool>(json['archived']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListLeadsVariables otherTyped = other as ListLeadsVariables;
    return organizationId == otherTyped.organizationId && 
    archived == otherTyped.archived;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, archived.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['archived'] = nativeToJson<bool>(archived);
    return json;
  }

  ListLeadsVariables({
    required this.organizationId,
    required this.archived,
  });
}

