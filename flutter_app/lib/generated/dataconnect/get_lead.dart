part of 'default.dart';

class GetLeadVariablesBuilder {
  String id;

  final FirebaseDataConnect _dataConnect;
  GetLeadVariablesBuilder(this._dataConnect, {required  this.id,});
  Deserializer<GetLeadData> dataDeserializer = (dynamic json)  => GetLeadData.fromJson(jsonDecode(json));
  Serializer<GetLeadVariables> varsSerializer = (GetLeadVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<GetLeadData, GetLeadVariables>> execute() {
    return ref().execute();
  }

  QueryRef<GetLeadData, GetLeadVariables> ref() {
    GetLeadVariables vars= GetLeadVariables(id: id,);
    return _dataConnect.query("GetLead", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class GetLeadLead {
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
  GetLeadLead.fromJson(dynamic json):
  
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

    final GetLeadLead otherTyped = other as GetLeadLead;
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

  GetLeadLead({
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
class GetLeadData {
  final GetLeadLead? lead;
  GetLeadData.fromJson(dynamic json):
  
  lead = json['lead'] == null ? null : GetLeadLead.fromJson(json['lead']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetLeadData otherTyped = other as GetLeadData;
    return lead == otherTyped.lead;
    
  }
  @override
  int get hashCode => lead.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (lead != null) {
      json['lead'] = lead!.toJson();
    }
    return json;
  }

  GetLeadData({
    this.lead,
  });
}

@immutable
class GetLeadVariables {
  final String id;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  GetLeadVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetLeadVariables otherTyped = other as GetLeadVariables;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  GetLeadVariables({
    required this.id,
  });
}

