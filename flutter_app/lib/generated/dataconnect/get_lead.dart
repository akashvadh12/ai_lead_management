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
  final GetLeadLeadAssignedTo? assignedTo;
  final String description;
  final List<String> tags;
  final bool archived;
  final Timestamp? lastContactedAt;
  final String? createdByUid;
  final Timestamp createdAt;
  final String? updatedByUid;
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
  assignedTo = json['assignedTo'] == null ? null : GetLeadLeadAssignedTo.fromJson(json['assignedTo']),
  description = nativeFromJson<String>(json['description']),
  tags = (json['tags'] as List<dynamic>)
        .map((e) => nativeFromJson<String>(e))
        .toList(),
  archived = nativeFromJson<bool>(json['archived']),
  lastContactedAt = json['lastContactedAt'] == null ? null : Timestamp.fromJson(json['lastContactedAt']),
  createdByUid = json['createdByUid'] == null ? null : nativeFromJson<String>(json['createdByUid']),
  createdAt = Timestamp.fromJson(json['createdAt']),
  updatedByUid = json['updatedByUid'] == null ? null : nativeFromJson<String>(json['updatedByUid']),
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
    assignedTo == otherTyped.assignedTo && 
    description == otherTyped.description && 
    tags == otherTyped.tags && 
    archived == otherTyped.archived && 
    lastContactedAt == otherTyped.lastContactedAt && 
    createdByUid == otherTyped.createdByUid && 
    createdAt == otherTyped.createdAt && 
    updatedByUid == otherTyped.updatedByUid && 
    updatedAt == otherTyped.updatedAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, organizationId.hashCode, name.hashCode, companyName.hashCode, contactPerson.hashCode, email.hashCode, phone.hashCode, whatsapp.hashCode, source.hashCode, status.hashCode, priority.hashCode, assignedToUid.hashCode, assignedTo.hashCode, description.hashCode, tags.hashCode, archived.hashCode, lastContactedAt.hashCode, createdByUid.hashCode, createdAt.hashCode, updatedByUid.hashCode, updatedAt.hashCode]);
  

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
    if (assignedTo != null) {
      json['assignedTo'] = assignedTo!.toJson();
    }
    json['description'] = nativeToJson<String>(description);
    json['tags'] = tags.map((e) => nativeToJson<String>(e)).toList();
    json['archived'] = nativeToJson<bool>(archived);
    if (lastContactedAt != null) {
      json['lastContactedAt'] = lastContactedAt!.toJson();
    }
    if (createdByUid != null) {
      json['createdByUid'] = nativeToJson<String?>(createdByUid);
    }
    json['createdAt'] = createdAt.toJson();
    if (updatedByUid != null) {
      json['updatedByUid'] = nativeToJson<String?>(updatedByUid);
    }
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
    this.assignedTo,
    required this.description,
    required this.tags,
    required this.archived,
    this.lastContactedAt,
    this.createdByUid,
    required this.createdAt,
    this.updatedByUid,
    required this.updatedAt,
  });
}

@immutable
class GetLeadLeadAssignedTo {
  final String name;
  GetLeadLeadAssignedTo.fromJson(dynamic json):
  
  name = nativeFromJson<String>(json['name']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final GetLeadLeadAssignedTo otherTyped = other as GetLeadLeadAssignedTo;
    return name == otherTyped.name;
    
  }
  @override
  int get hashCode => name.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['name'] = nativeToJson<String>(name);
    return json;
  }

  GetLeadLeadAssignedTo({
    required this.name,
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

