part of 'default.dart';

class UpdateLeadVariablesBuilder {
  String id;
  Optional<String> _name = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _companyName = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _contactPerson = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _email = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _phone = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _whatsapp = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _source = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _status = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _priority = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _assignedToUid = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _assignedToName = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _description = Optional.optional(nativeFromJson, nativeToJson);
  Optional<String> _tagsJson = Optional.optional(nativeFromJson, nativeToJson);
  Optional<bool> _archived = Optional.optional(nativeFromJson, nativeToJson);

  final FirebaseDataConnect _dataConnect;  UpdateLeadVariablesBuilder name(String? t) {
   _name.value = t;
   return this;
  }
  UpdateLeadVariablesBuilder companyName(String? t) {
   _companyName.value = t;
   return this;
  }
  UpdateLeadVariablesBuilder contactPerson(String? t) {
   _contactPerson.value = t;
   return this;
  }
  UpdateLeadVariablesBuilder email(String? t) {
   _email.value = t;
   return this;
  }
  UpdateLeadVariablesBuilder phone(String? t) {
   _phone.value = t;
   return this;
  }
  UpdateLeadVariablesBuilder whatsapp(String? t) {
   _whatsapp.value = t;
   return this;
  }
  UpdateLeadVariablesBuilder source(String? t) {
   _source.value = t;
   return this;
  }
  UpdateLeadVariablesBuilder status(String? t) {
   _status.value = t;
   return this;
  }
  UpdateLeadVariablesBuilder priority(String? t) {
   _priority.value = t;
   return this;
  }
  UpdateLeadVariablesBuilder assignedToUid(String? t) {
   _assignedToUid.value = t;
   return this;
  }
  UpdateLeadVariablesBuilder assignedToName(String? t) {
   _assignedToName.value = t;
   return this;
  }
  UpdateLeadVariablesBuilder description(String? t) {
   _description.value = t;
   return this;
  }
  UpdateLeadVariablesBuilder tagsJson(String? t) {
   _tagsJson.value = t;
   return this;
  }
  UpdateLeadVariablesBuilder archived(bool? t) {
   _archived.value = t;
   return this;
  }

  UpdateLeadVariablesBuilder(this._dataConnect, {required  this.id,});
  Deserializer<UpdateLeadData> dataDeserializer = (dynamic json)  => UpdateLeadData.fromJson(jsonDecode(json));
  Serializer<UpdateLeadVariables> varsSerializer = (UpdateLeadVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<UpdateLeadData, UpdateLeadVariables>> execute() {
    return ref().execute();
  }

  MutationRef<UpdateLeadData, UpdateLeadVariables> ref() {
    UpdateLeadVariables vars= UpdateLeadVariables(id: id,name: _name,companyName: _companyName,contactPerson: _contactPerson,email: _email,phone: _phone,whatsapp: _whatsapp,source: _source,status: _status,priority: _priority,assignedToUid: _assignedToUid,assignedToName: _assignedToName,description: _description,tagsJson: _tagsJson,archived: _archived,);
    return _dataConnect.mutation("UpdateLead", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class UpdateLeadLeadUpdate {
  final String id;
  UpdateLeadLeadUpdate.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateLeadLeadUpdate otherTyped = other as UpdateLeadLeadUpdate;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  UpdateLeadLeadUpdate({
    required this.id,
  });
}

@immutable
class UpdateLeadData {
  final UpdateLeadLeadUpdate? lead_update;
  UpdateLeadData.fromJson(dynamic json):
  
  lead_update = json['lead_update'] == null ? null : UpdateLeadLeadUpdate.fromJson(json['lead_update']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateLeadData otherTyped = other as UpdateLeadData;
    return lead_update == otherTyped.lead_update;
    
  }
  @override
  int get hashCode => lead_update.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    if (lead_update != null) {
      json['lead_update'] = lead_update!.toJson();
    }
    return json;
  }

  UpdateLeadData({
    this.lead_update,
  });
}

@immutable
class UpdateLeadVariables {
  final String id;
  late final Optional<String>name;
  late final Optional<String>companyName;
  late final Optional<String>contactPerson;
  late final Optional<String>email;
  late final Optional<String>phone;
  late final Optional<String>whatsapp;
  late final Optional<String>source;
  late final Optional<String>status;
  late final Optional<String>priority;
  late final Optional<String>assignedToUid;
  late final Optional<String>assignedToName;
  late final Optional<String>description;
  late final Optional<String>tagsJson;
  late final Optional<bool>archived;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  UpdateLeadVariables.fromJson(Map<String, dynamic> json):
  
  id = nativeFromJson<String>(json['id']) {
  
  
  
    name = Optional.optional(nativeFromJson, nativeToJson);
    name.value = json['name'] == null ? null : nativeFromJson<String>(json['name']);
  
  
    companyName = Optional.optional(nativeFromJson, nativeToJson);
    companyName.value = json['companyName'] == null ? null : nativeFromJson<String>(json['companyName']);
  
  
    contactPerson = Optional.optional(nativeFromJson, nativeToJson);
    contactPerson.value = json['contactPerson'] == null ? null : nativeFromJson<String>(json['contactPerson']);
  
  
    email = Optional.optional(nativeFromJson, nativeToJson);
    email.value = json['email'] == null ? null : nativeFromJson<String>(json['email']);
  
  
    phone = Optional.optional(nativeFromJson, nativeToJson);
    phone.value = json['phone'] == null ? null : nativeFromJson<String>(json['phone']);
  
  
    whatsapp = Optional.optional(nativeFromJson, nativeToJson);
    whatsapp.value = json['whatsapp'] == null ? null : nativeFromJson<String>(json['whatsapp']);
  
  
    source = Optional.optional(nativeFromJson, nativeToJson);
    source.value = json['source'] == null ? null : nativeFromJson<String>(json['source']);
  
  
    status = Optional.optional(nativeFromJson, nativeToJson);
    status.value = json['status'] == null ? null : nativeFromJson<String>(json['status']);
  
  
    priority = Optional.optional(nativeFromJson, nativeToJson);
    priority.value = json['priority'] == null ? null : nativeFromJson<String>(json['priority']);
  
  
    assignedToUid = Optional.optional(nativeFromJson, nativeToJson);
    assignedToUid.value = json['assignedToUid'] == null ? null : nativeFromJson<String>(json['assignedToUid']);
  
  
    assignedToName = Optional.optional(nativeFromJson, nativeToJson);
    assignedToName.value = json['assignedToName'] == null ? null : nativeFromJson<String>(json['assignedToName']);
  
  
    description = Optional.optional(nativeFromJson, nativeToJson);
    description.value = json['description'] == null ? null : nativeFromJson<String>(json['description']);
  
  
    tagsJson = Optional.optional(nativeFromJson, nativeToJson);
    tagsJson.value = json['tagsJson'] == null ? null : nativeFromJson<String>(json['tagsJson']);
  
  
    archived = Optional.optional(nativeFromJson, nativeToJson);
    archived.value = json['archived'] == null ? null : nativeFromJson<bool>(json['archived']);
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final UpdateLeadVariables otherTyped = other as UpdateLeadVariables;
    return id == otherTyped.id && 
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
    archived == otherTyped.archived;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, name.hashCode, companyName.hashCode, contactPerson.hashCode, email.hashCode, phone.hashCode, whatsapp.hashCode, source.hashCode, status.hashCode, priority.hashCode, assignedToUid.hashCode, assignedToName.hashCode, description.hashCode, tagsJson.hashCode, archived.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    if(name.state == OptionalState.set) {
      json['name'] = name.toJson();
    }
    if(companyName.state == OptionalState.set) {
      json['companyName'] = companyName.toJson();
    }
    if(contactPerson.state == OptionalState.set) {
      json['contactPerson'] = contactPerson.toJson();
    }
    if(email.state == OptionalState.set) {
      json['email'] = email.toJson();
    }
    if(phone.state == OptionalState.set) {
      json['phone'] = phone.toJson();
    }
    if(whatsapp.state == OptionalState.set) {
      json['whatsapp'] = whatsapp.toJson();
    }
    if(source.state == OptionalState.set) {
      json['source'] = source.toJson();
    }
    if(status.state == OptionalState.set) {
      json['status'] = status.toJson();
    }
    if(priority.state == OptionalState.set) {
      json['priority'] = priority.toJson();
    }
    if(assignedToUid.state == OptionalState.set) {
      json['assignedToUid'] = assignedToUid.toJson();
    }
    if(assignedToName.state == OptionalState.set) {
      json['assignedToName'] = assignedToName.toJson();
    }
    if(description.state == OptionalState.set) {
      json['description'] = description.toJson();
    }
    if(tagsJson.state == OptionalState.set) {
      json['tagsJson'] = tagsJson.toJson();
    }
    if(archived.state == OptionalState.set) {
      json['archived'] = archived.toJson();
    }
    return json;
  }

  UpdateLeadVariables({
    required this.id,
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
    required this.archived,
  });
}

