part of 'default.dart';

class CreateNotificationMessageVariablesBuilder {
  String organizationId;
  String recipientUid;
  String recipientEmail;
  Optional<String> _projectId = Optional.optional(nativeFromJson, nativeToJson);
  String entityType;
  String entityId;
  String subject;
  String body;
  String channel;
  String deliveryStatus;
  String errorMessage;
  String senderUid;
  String senderName;

  final FirebaseDataConnect _dataConnect;  CreateNotificationMessageVariablesBuilder projectId(String? t) {
   _projectId.value = t;
   return this;
  }

  CreateNotificationMessageVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.recipientUid,required  this.recipientEmail,required  this.entityType,required  this.entityId,required  this.subject,required  this.body,required  this.channel,required  this.deliveryStatus,required  this.errorMessage,required  this.senderUid,required  this.senderName,});
  Deserializer<CreateNotificationMessageData> dataDeserializer = (dynamic json)  => CreateNotificationMessageData.fromJson(jsonDecode(json));
  Serializer<CreateNotificationMessageVariables> varsSerializer = (CreateNotificationMessageVariables vars) => jsonEncode(vars.toJson());
  Future<OperationResult<CreateNotificationMessageData, CreateNotificationMessageVariables>> execute() {
    return ref().execute();
  }

  MutationRef<CreateNotificationMessageData, CreateNotificationMessageVariables> ref() {
    CreateNotificationMessageVariables vars= CreateNotificationMessageVariables(organizationId: organizationId,recipientUid: recipientUid,recipientEmail: recipientEmail,projectId: _projectId,entityType: entityType,entityId: entityId,subject: subject,body: body,channel: channel,deliveryStatus: deliveryStatus,errorMessage: errorMessage,senderUid: senderUid,senderName: senderName,);
    return _dataConnect.mutation("CreateNotificationMessage", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class CreateNotificationMessageNotificationMessageInsert {
  final String id;
  CreateNotificationMessageNotificationMessageInsert.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateNotificationMessageNotificationMessageInsert otherTyped = other as CreateNotificationMessageNotificationMessageInsert;
    return id == otherTyped.id;
    
  }
  @override
  int get hashCode => id.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    return json;
  }

  CreateNotificationMessageNotificationMessageInsert({
    required this.id,
  });
}

@immutable
class CreateNotificationMessageData {
  final CreateNotificationMessageNotificationMessageInsert notificationMessage_insert;
  CreateNotificationMessageData.fromJson(dynamic json):
  
  notificationMessage_insert = CreateNotificationMessageNotificationMessageInsert.fromJson(json['notificationMessage_insert']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateNotificationMessageData otherTyped = other as CreateNotificationMessageData;
    return notificationMessage_insert == otherTyped.notificationMessage_insert;
    
  }
  @override
  int get hashCode => notificationMessage_insert.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['notificationMessage_insert'] = notificationMessage_insert.toJson();
    return json;
  }

  CreateNotificationMessageData({
    required this.notificationMessage_insert,
  });
}

@immutable
class CreateNotificationMessageVariables {
  final String organizationId;
  final String recipientUid;
  final String recipientEmail;
  late final Optional<String>projectId;
  final String entityType;
  final String entityId;
  final String subject;
  final String body;
  final String channel;
  final String deliveryStatus;
  final String errorMessage;
  final String senderUid;
  final String senderName;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  CreateNotificationMessageVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  recipientUid = nativeFromJson<String>(json['recipientUid']),
  recipientEmail = nativeFromJson<String>(json['recipientEmail']),
  entityType = nativeFromJson<String>(json['entityType']),
  entityId = nativeFromJson<String>(json['entityId']),
  subject = nativeFromJson<String>(json['subject']),
  body = nativeFromJson<String>(json['body']),
  channel = nativeFromJson<String>(json['channel']),
  deliveryStatus = nativeFromJson<String>(json['deliveryStatus']),
  errorMessage = nativeFromJson<String>(json['errorMessage']),
  senderUid = nativeFromJson<String>(json['senderUid']),
  senderName = nativeFromJson<String>(json['senderName']) {
  
  
  
  
  
    projectId = Optional.optional(nativeFromJson, nativeToJson);
    projectId.value = json['projectId'] == null ? null : nativeFromJson<String>(json['projectId']);
  
  
  
  
  
  
  
  
  
  
  }
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final CreateNotificationMessageVariables otherTyped = other as CreateNotificationMessageVariables;
    return organizationId == otherTyped.organizationId && 
    recipientUid == otherTyped.recipientUid && 
    recipientEmail == otherTyped.recipientEmail && 
    projectId == otherTyped.projectId && 
    entityType == otherTyped.entityType && 
    entityId == otherTyped.entityId && 
    subject == otherTyped.subject && 
    body == otherTyped.body && 
    channel == otherTyped.channel && 
    deliveryStatus == otherTyped.deliveryStatus && 
    errorMessage == otherTyped.errorMessage && 
    senderUid == otherTyped.senderUid && 
    senderName == otherTyped.senderName;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, recipientUid.hashCode, recipientEmail.hashCode, projectId.hashCode, entityType.hashCode, entityId.hashCode, subject.hashCode, body.hashCode, channel.hashCode, deliveryStatus.hashCode, errorMessage.hashCode, senderUid.hashCode, senderName.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['recipientUid'] = nativeToJson<String>(recipientUid);
    json['recipientEmail'] = nativeToJson<String>(recipientEmail);
    if(projectId.state == OptionalState.set) {
      json['projectId'] = projectId.toJson();
    }
    json['entityType'] = nativeToJson<String>(entityType);
    json['entityId'] = nativeToJson<String>(entityId);
    json['subject'] = nativeToJson<String>(subject);
    json['body'] = nativeToJson<String>(body);
    json['channel'] = nativeToJson<String>(channel);
    json['deliveryStatus'] = nativeToJson<String>(deliveryStatus);
    json['errorMessage'] = nativeToJson<String>(errorMessage);
    json['senderUid'] = nativeToJson<String>(senderUid);
    json['senderName'] = nativeToJson<String>(senderName);
    return json;
  }

  CreateNotificationMessageVariables({
    required this.organizationId,
    required this.recipientUid,
    required this.recipientEmail,
    required this.projectId,
    required this.entityType,
    required this.entityId,
    required this.subject,
    required this.body,
    required this.channel,
    required this.deliveryStatus,
    required this.errorMessage,
    required this.senderUid,
    required this.senderName,
  });
}

