part of 'default.dart';

class ListMyNotificationsVariablesBuilder {
  String organizationId;
  String recipientUid;

  final FirebaseDataConnect _dataConnect;
  ListMyNotificationsVariablesBuilder(this._dataConnect, {required  this.organizationId,required  this.recipientUid,});
  Deserializer<ListMyNotificationsData> dataDeserializer = (dynamic json)  => ListMyNotificationsData.fromJson(jsonDecode(json));
  Serializer<ListMyNotificationsVariables> varsSerializer = (ListMyNotificationsVariables vars) => jsonEncode(vars.toJson());
  Future<QueryResult<ListMyNotificationsData, ListMyNotificationsVariables>> execute() {
    return ref().execute();
  }

  QueryRef<ListMyNotificationsData, ListMyNotificationsVariables> ref() {
    ListMyNotificationsVariables vars= ListMyNotificationsVariables(organizationId: organizationId,recipientUid: recipientUid,);
    return _dataConnect.query("ListMyNotifications", dataDeserializer, varsSerializer, vars);
  }
}

@immutable
class ListMyNotificationsNotificationMessages {
  final String id;
  final String? projectId;
  final String entityType;
  final String entityId;
  final String subject;
  final String body;
  final String channel;
  final String deliveryStatus;
  final String senderName;
  final Timestamp? readAt;
  final Timestamp createdAt;
  ListMyNotificationsNotificationMessages.fromJson(dynamic json):
  
  id = nativeFromJson<String>(json['id']),
  projectId = json['projectId'] == null ? null : nativeFromJson<String>(json['projectId']),
  entityType = nativeFromJson<String>(json['entityType']),
  entityId = nativeFromJson<String>(json['entityId']),
  subject = nativeFromJson<String>(json['subject']),
  body = nativeFromJson<String>(json['body']),
  channel = nativeFromJson<String>(json['channel']),
  deliveryStatus = nativeFromJson<String>(json['deliveryStatus']),
  senderName = nativeFromJson<String>(json['senderName']),
  readAt = json['readAt'] == null ? null : Timestamp.fromJson(json['readAt']),
  createdAt = Timestamp.fromJson(json['createdAt']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListMyNotificationsNotificationMessages otherTyped = other as ListMyNotificationsNotificationMessages;
    return id == otherTyped.id && 
    projectId == otherTyped.projectId && 
    entityType == otherTyped.entityType && 
    entityId == otherTyped.entityId && 
    subject == otherTyped.subject && 
    body == otherTyped.body && 
    channel == otherTyped.channel && 
    deliveryStatus == otherTyped.deliveryStatus && 
    senderName == otherTyped.senderName && 
    readAt == otherTyped.readAt && 
    createdAt == otherTyped.createdAt;
    
  }
  @override
  int get hashCode => Object.hashAll([id.hashCode, projectId.hashCode, entityType.hashCode, entityId.hashCode, subject.hashCode, body.hashCode, channel.hashCode, deliveryStatus.hashCode, senderName.hashCode, readAt.hashCode, createdAt.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['id'] = nativeToJson<String>(id);
    if (projectId != null) {
      json['projectId'] = nativeToJson<String?>(projectId);
    }
    json['entityType'] = nativeToJson<String>(entityType);
    json['entityId'] = nativeToJson<String>(entityId);
    json['subject'] = nativeToJson<String>(subject);
    json['body'] = nativeToJson<String>(body);
    json['channel'] = nativeToJson<String>(channel);
    json['deliveryStatus'] = nativeToJson<String>(deliveryStatus);
    json['senderName'] = nativeToJson<String>(senderName);
    if (readAt != null) {
      json['readAt'] = readAt!.toJson();
    }
    json['createdAt'] = createdAt.toJson();
    return json;
  }

  ListMyNotificationsNotificationMessages({
    required this.id,
    this.projectId,
    required this.entityType,
    required this.entityId,
    required this.subject,
    required this.body,
    required this.channel,
    required this.deliveryStatus,
    required this.senderName,
    this.readAt,
    required this.createdAt,
  });
}

@immutable
class ListMyNotificationsData {
  final List<ListMyNotificationsNotificationMessages> notificationMessages;
  ListMyNotificationsData.fromJson(dynamic json):
  
  notificationMessages = (json['notificationMessages'] as List<dynamic>)
        .map((e) => ListMyNotificationsNotificationMessages.fromJson(e))
        .toList();
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListMyNotificationsData otherTyped = other as ListMyNotificationsData;
    return notificationMessages == otherTyped.notificationMessages;
    
  }
  @override
  int get hashCode => notificationMessages.hashCode;
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['notificationMessages'] = notificationMessages.map((e) => e.toJson()).toList();
    return json;
  }

  ListMyNotificationsData({
    required this.notificationMessages,
  });
}

@immutable
class ListMyNotificationsVariables {
  final String organizationId;
  final String recipientUid;
  @Deprecated('fromJson is deprecated for Variable classes as they are no longer required for deserialization.')
  ListMyNotificationsVariables.fromJson(Map<String, dynamic> json):
  
  organizationId = nativeFromJson<String>(json['organizationId']),
  recipientUid = nativeFromJson<String>(json['recipientUid']);
  @override
  bool operator ==(Object other) {
    if(identical(this, other)) {
      return true;
    }
    if(other.runtimeType != runtimeType) {
      return false;
    }

    final ListMyNotificationsVariables otherTyped = other as ListMyNotificationsVariables;
    return organizationId == otherTyped.organizationId && 
    recipientUid == otherTyped.recipientUid;
    
  }
  @override
  int get hashCode => Object.hashAll([organizationId.hashCode, recipientUid.hashCode]);
  

  Map<String, dynamic> toJson() {
    Map<String, dynamic> json = {};
    json['organizationId'] = nativeToJson<String>(organizationId);
    json['recipientUid'] = nativeToJson<String>(recipientUid);
    return json;
  }

  ListMyNotificationsVariables({
    required this.organizationId,
    required this.recipientUid,
  });
}

