part of 'default.dart';

class CreateLeadVariablesBuilder {
  String organizationId;
  String name;
  String companyName;
  String contactPerson;
  String email;
  String phone;
  String whatsapp;
  String source;
  String status;
  String priority;
  Optional<String> _assignedToUid = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _assignedToName = Optional.optional(nativeFromJson, nativeToJson);
  String description;
  String tagsJson;

  final FirebaseDataConnect _dataConnect;  CreateLeadVariablesBuilder assignedToUid(String? t) {
   _assignedToUid.value = t;
   return this;
  }
  CreateLeadVariablesBuilder assignedToName(String? t) {
   _assignedToName.value = t;
   return this;
  }

  CreateLeadVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.name,required  this.companyName,required  this.contactPerson,required  this.email,required  this.phone,required  this.whatsapp,required  this.source,required  this.status,required  this.priority,required  this.description,required  this.tagsJson,});
  Deserializer<CreateLeadData> dataDeserializer = (dynamic json)  => CreateLeadData.fromJson(jsonDecode(json));
  Serializer<CreateLeadVariables> varsSerializer = (CreateLeadVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<CreateLeadData, CreateLeadVariables>> execute() {
    return ref().execute();
  }

  MutationRef<CreateLeadData, CreateLeadVariables> ref() {
    CreateLeadVariables vars= CreateLeadVariables(organizationId: organizationId,name: name,companyName: companyName,contactPerson: contactPerson,email: email,phone: phone,whatsapp: whatsapp,source: source,status: status,priority: priority,assignedToUid: _assignedToUid,assignedToName: _assignedToName,description: description,tagsJson: tagsJson,);
    return _dataConnect.mutation("CreateLead", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class CreateLeadLeadInsert {
  final String id;
  CreateLeadLeadInsert.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateLeadLeadInsert otherTyped = other as CreateLeadLeadInsert;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  CreateLeadLeadInsert({
    required this.id,
  });
}

@immutable
class CreateLeadData {
  final CreateLeadLeadInsert lead_insert;
  CreateLeadData.fromJson(dynamic json):
  
  lead_insert = CreateLeadLeadInsert.fromJson(json['lead_insert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateLeadData otherTyped = other as CreateLeadData;
    return lead_insert == otherTyped.lead_insert;
    
  }
  @override
  int get hashCode => lead_insert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['lead_insert'] = lead_insert.toJson();
    return json;
  }

  CreateLeadData({
    required this.lead_insert,
  });
}

@immutable
class CreateLeadVariables {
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
  late final Optional<String>assignedToUid;
  late final Optional<String>assignedToName;
  final String description;
  final String tagsJson;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  CreateLeadVariables.fromJson(Map<String, dynamic> json):
  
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
  description = nativeFromJson<String>(json['description']),
  tagsJson = nativeFromJson<String>(json['tagsJson']) {
  
  
  
  
  
  
  
  
  
  
  
  
    assignedToUid = Optional.optional(nativeFromJson, nativeToJson);
    assignedToUid.value = json['assignedToUid'] == null ? null : nativeFromJson<String>(json['assignedToUid']);
  
  
    assignedToName = Optional.optional(nativeFromJson, nativeToJson);
    assignedToName.value = json['assignedToName'] == null ? null : nativeFromJson<String>(json['assignedToName']);
  
  
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateLeadVariables otherTyped = other as CreateLeadVariables;
    return organizationId == otherTyped.organizationId && 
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
    tagsJson == otherTyped.tagsJson;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, name.hashCode, companyName.hashCode, contactPerson.hashCode, email.hashCode, phone.hashCode, whatsapp.hashCode, source.hashCode, status.hashCode, priority.hashCode, assignedToUid.hashCode, assignedToName.hashCode, description.hashCode, tagsJson.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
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
    if(assignedToUid.state == OptionalState.set) {
      json['assignedToUid'] = assignedToUid.toJson();
    }
    if(assignedToName.state == OptionalState.set) {
      json['assignedToName'] = assignedToName.toJson();
    }
    json['description'] = nativeToJson<String>(description);
    json['tagsJson'] = nativeToJson<String>(tagsJson);
    return json;
  }

  CreateLeadVariables({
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
    required this.assignedToUid,
    required this.assignedToName,
    required this.description,
    required this.tagsJson,
  });
}

