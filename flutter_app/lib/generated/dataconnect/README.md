# resiliencesoft_briefly_ai_dataconnect SDK

## Installation
```sh
flutter pub get firebase_data_connect
flutterfire configure
```
For more information, see [Flutter for Firebase installation documentation](https://firebase.google.com/docs/data-connect/flutter-sdk#use-core).

## Data Connect instance
Each connector creates a static class, with an instance of the `DataConnect` class that can be used to connect to your Data Connect backend and call operations.

### Connecting to the emulator

```dart
String host = 'localhost'; // or your host name
int port = 9399; // or your port number
DefaultConnector.instance.dataConnect.useDataConnectEmulator(host, port);
```

You can also call queries and mutations by using the connector class.
## Queries

### GetMyProfile
#### Required Arguments
```dart
// No required arguments
DefaultConnector.instance.getMyProfile().execute();
```



#### Return Type
`execute()` returns a `QueryResult<GetMyProfileData, void>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.getMyProfile();
GetMyProfileData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
final ref = DefaultConnector.instance.getMyProfile().ref();
ref.execute();

ref.subscribe(...);
```


### ListMyMemberships
#### Required Arguments
```dart
// No required arguments
DefaultConnector.instance.listMyMemberships().execute();
```



#### Return Type
`execute()` returns a `QueryResult<ListMyMembershipsData, void>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.listMyMemberships();
ListMyMembershipsData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
final ref = DefaultConnector.instance.listMyMemberships().ref();
ref.execute();

ref.subscribe(...);
```


### ListMyPendingInvitations
#### Required Arguments
```dart
// No required arguments
DefaultConnector.instance.listMyPendingInvitations().execute();
```



#### Return Type
`execute()` returns a `QueryResult<ListMyPendingInvitationsData, void>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.listMyPendingInvitations();
ListMyPendingInvitationsData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
final ref = DefaultConnector.instance.listMyPendingInvitations().ref();
ref.execute();

ref.subscribe(...);
```


### GetOrganization
#### Required Arguments
```dart
String id = ...;
DefaultConnector.instance.getOrganization(
  id: id,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<GetOrganizationData, GetOrganizationVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.getOrganization(
  id: id,
);
GetOrganizationData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;

final ref = DefaultConnector.instance.getOrganization(
  id: id,
).ref();
ref.execute();

ref.subscribe(...);
```


### ListOrgMembers
#### Required Arguments
```dart
String organizationId = ...;
DefaultConnector.instance.listOrgMembers(
  organizationId: organizationId,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<ListOrgMembersData, ListOrgMembersVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.listOrgMembers(
  organizationId: organizationId,
);
ListOrgMembersData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;

final ref = DefaultConnector.instance.listOrgMembers(
  organizationId: organizationId,
).ref();
ref.execute();

ref.subscribe(...);
```


### ListOrgInvitations
#### Required Arguments
```dart
String organizationId = ...;
DefaultConnector.instance.listOrgInvitations(
  organizationId: organizationId,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<ListOrgInvitationsData, ListOrgInvitationsVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.listOrgInvitations(
  organizationId: organizationId,
);
ListOrgInvitationsData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;

final ref = DefaultConnector.instance.listOrgInvitations(
  organizationId: organizationId,
).ref();
ref.execute();

ref.subscribe(...);
```


### ListLeads
#### Required Arguments
```dart
String organizationId = ...;
bool archived = ...;
DefaultConnector.instance.listLeads(
  organizationId: organizationId,
  archived: archived,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<ListLeadsData, ListLeadsVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.listLeads(
  organizationId: organizationId,
  archived: archived,
);
ListLeadsData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;
bool archived = ...;

final ref = DefaultConnector.instance.listLeads(
  organizationId: organizationId,
  archived: archived,
).ref();
ref.execute();

ref.subscribe(...);
```


### GetLead
#### Required Arguments
```dart
String id = ...;
DefaultConnector.instance.getLead(
  id: id,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<GetLeadData, GetLeadVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.getLead(
  id: id,
);
GetLeadData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;

final ref = DefaultConnector.instance.getLead(
  id: id,
).ref();
ref.execute();

ref.subscribe(...);
```


### ListLeadNotes
#### Required Arguments
```dart
String leadId = ...;
DefaultConnector.instance.listLeadNotes(
  leadId: leadId,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<ListLeadNotesData, ListLeadNotesVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.listLeadNotes(
  leadId: leadId,
);
ListLeadNotesData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String leadId = ...;

final ref = DefaultConnector.instance.listLeadNotes(
  leadId: leadId,
).ref();
ref.execute();

ref.subscribe(...);
```


### ListOrgProjects
#### Required Arguments
```dart
String organizationId = ...;
DefaultConnector.instance.listOrgProjects(
  organizationId: organizationId,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<ListOrgProjectsData, ListOrgProjectsVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.listOrgProjects(
  organizationId: organizationId,
);
ListOrgProjectsData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;

final ref = DefaultConnector.instance.listOrgProjects(
  organizationId: organizationId,
).ref();
ref.execute();

ref.subscribe(...);
```


### GetProject
#### Required Arguments
```dart
String id = ...;
DefaultConnector.instance.getProject(
  id: id,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<GetProjectData, GetProjectVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.getProject(
  id: id,
);
GetProjectData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;

final ref = DefaultConnector.instance.getProject(
  id: id,
).ref();
ref.execute();

ref.subscribe(...);
```


### ListProjectAnalyses
#### Required Arguments
```dart
String projectId = ...;
DefaultConnector.instance.listProjectAnalyses(
  projectId: projectId,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<ListProjectAnalysesData, ListProjectAnalysesVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.listProjectAnalyses(
  projectId: projectId,
);
ListProjectAnalysesData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String projectId = ...;

final ref = DefaultConnector.instance.listProjectAnalyses(
  projectId: projectId,
).ref();
ref.execute();

ref.subscribe(...);
```


### ListOrgMeetings
#### Required Arguments
```dart
String organizationId = ...;
DefaultConnector.instance.listOrgMeetings(
  organizationId: organizationId,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<ListOrgMeetingsData, ListOrgMeetingsVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.listOrgMeetings(
  organizationId: organizationId,
);
ListOrgMeetingsData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;

final ref = DefaultConnector.instance.listOrgMeetings(
  organizationId: organizationId,
).ref();
ref.execute();

ref.subscribe(...);
```


### GetMeeting
#### Required Arguments
```dart
String id = ...;
DefaultConnector.instance.getMeeting(
  id: id,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<GetMeetingData, GetMeetingVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.getMeeting(
  id: id,
);
GetMeetingData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;

final ref = DefaultConnector.instance.getMeeting(
  id: id,
).ref();
ref.execute();

ref.subscribe(...);
```


### ListActivityLogs
#### Required Arguments
```dart
String organizationId = ...;
DefaultConnector.instance.listActivityLogs(
  organizationId: organizationId,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<ListActivityLogsData, ListActivityLogsVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.listActivityLogs(
  organizationId: organizationId,
);
ListActivityLogsData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;

final ref = DefaultConnector.instance.listActivityLogs(
  organizationId: organizationId,
).ref();
ref.execute();

ref.subscribe(...);
```


### AdminListUserSecretKeys
#### Required Arguments
```dart
String userUid = ...;
DefaultConnector.instance.adminListUserSecretKeys(
  userUid: userUid,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<AdminListUserSecretKeysData, AdminListUserSecretKeysVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.adminListUserSecretKeys(
  userUid: userUid,
);
AdminListUserSecretKeysData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String userUid = ...;

final ref = DefaultConnector.instance.adminListUserSecretKeys(
  userUid: userUid,
).ref();
ref.execute();

ref.subscribe(...);
```


### AdminPlatformCounts
#### Required Arguments
```dart
// No required arguments
DefaultConnector.instance.adminPlatformCounts().execute();
```



#### Return Type
`execute()` returns a `QueryResult<AdminPlatformCountsData, void>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.adminPlatformCounts();
AdminPlatformCountsData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
final ref = DefaultConnector.instance.adminPlatformCounts().ref();
ref.execute();

ref.subscribe(...);
```


### AdminGetMeetingJob
#### Required Arguments
```dart
String id = ...;
DefaultConnector.instance.adminGetMeetingJob(
  id: id,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<AdminGetMeetingJobData, AdminGetMeetingJobVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.adminGetMeetingJob(
  id: id,
);
AdminGetMeetingJobData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;

final ref = DefaultConnector.instance.adminGetMeetingJob(
  id: id,
).ref();
ref.execute();

ref.subscribe(...);
```


### ListProjectPlans
#### Required Arguments
```dart
String projectId = ...;
DefaultConnector.instance.listProjectPlans(
  projectId: projectId,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<ListProjectPlansData, ListProjectPlansVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.listProjectPlans(
  projectId: projectId,
);
ListProjectPlansData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String projectId = ...;

final ref = DefaultConnector.instance.listProjectPlans(
  projectId: projectId,
).ref();
ref.execute();

ref.subscribe(...);
```


### GetProjectPlan
#### Required Arguments
```dart
String id = ...;
DefaultConnector.instance.getProjectPlan(
  id: id,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<GetProjectPlanData, GetProjectPlanVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.getProjectPlan(
  id: id,
);
GetProjectPlanData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;

final ref = DefaultConnector.instance.getProjectPlan(
  id: id,
).ref();
ref.execute();

ref.subscribe(...);
```


### ListMyNotifications
#### Required Arguments
```dart
String organizationId = ...;
String recipientUid = ...;
DefaultConnector.instance.listMyNotifications(
  organizationId: organizationId,
  recipientUid: recipientUid,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<ListMyNotificationsData, ListMyNotificationsVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

/// Result of a query request. Created to hold extra variables in the future.
class QueryResult<Data, Variables> extends OperationResult<Data, Variables> {
  QueryResult(super.dataConnect, super.data, super.ref);
}

final result = await DefaultConnector.instance.listMyNotifications(
  organizationId: organizationId,
  recipientUid: recipientUid,
);
ListMyNotificationsData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;
String recipientUid = ...;

final ref = DefaultConnector.instance.listMyNotifications(
  organizationId: organizationId,
  recipientUid: recipientUid,
).ref();
ref.execute();

ref.subscribe(...);
```

## Mutations

### AdminUpsertUserProfile
#### Required Arguments
```dart
String uid = ...;
String name = ...;
String email = ...;
String phone = ...;
String status = ...;
DefaultConnector.instance.adminUpsertUserProfile(
  uid: uid,
  name: name,
  email: email,
  phone: phone,
  status: status,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<AdminUpsertUserProfileData, AdminUpsertUserProfileVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminUpsertUserProfile(
  uid: uid,
  name: name,
  email: email,
  phone: phone,
  status: status,
);
AdminUpsertUserProfileData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String uid = ...;
String name = ...;
String email = ...;
String phone = ...;
String status = ...;

final ref = DefaultConnector.instance.adminUpsertUserProfile(
  uid: uid,
  name: name,
  email: email,
  phone: phone,
  status: status,
).ref();
ref.execute();
```


### UpdateMyPreferences
#### Required Arguments
```dart
// No required arguments
DefaultConnector.instance.updateMyPreferences().execute();
```

#### Optional Arguments
We return a builder for each query. For UpdateMyPreferences, we created `UpdateMyPreferencesBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class UpdateMyPreferencesVariablesBuilder {
  ...
 
  UpdateMyPreferencesVariablesBuilder themeMode(String? t) {
   _themeMode.value = t;
   return this;
  }
  UpdateMyPreferencesVariablesBuilder activeOrganizationId(String? t) {
   _activeOrganizationId.value = t;
   return this;
  }
  UpdateMyPreferencesVariablesBuilder aiProvider(String? t) {
   _aiProvider.value = t;
   return this;
  }
  UpdateMyPreferencesVariablesBuilder aiTranscriptionModel(String? t) {
   _aiTranscriptionModel.value = t;
   return this;
  }
  UpdateMyPreferencesVariablesBuilder aiAnalysisModel(String? t) {
   _aiAnalysisModel.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.updateMyPreferences()
.themeMode(themeMode)
.activeOrganizationId(activeOrganizationId)
.aiProvider(aiProvider)
.aiTranscriptionModel(aiTranscriptionModel)
.aiAnalysisModel(aiAnalysisModel)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<UpdateMyPreferencesData, UpdateMyPreferencesVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.updateMyPreferences();
UpdateMyPreferencesData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
final ref = DefaultConnector.instance.updateMyPreferences().ref();
ref.execute();
```


### AdminUpsertUserSecretKey
#### Required Arguments
```dart
String userUid = ...;
String provider = ...;
String encryptedKey = ...;
String iv = ...;
String salt = ...;
String authTag = ...;
int keyVersion = ...;
DefaultConnector.instance.adminUpsertUserSecretKey(
  userUid: userUid,
  provider: provider,
  encryptedKey: encryptedKey,
  iv: iv,
  salt: salt,
  authTag: authTag,
  keyVersion: keyVersion,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<AdminUpsertUserSecretKeyData, AdminUpsertUserSecretKeyVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminUpsertUserSecretKey(
  userUid: userUid,
  provider: provider,
  encryptedKey: encryptedKey,
  iv: iv,
  salt: salt,
  authTag: authTag,
  keyVersion: keyVersion,
);
AdminUpsertUserSecretKeyData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String userUid = ...;
String provider = ...;
String encryptedKey = ...;
String iv = ...;
String salt = ...;
String authTag = ...;
int keyVersion = ...;

final ref = DefaultConnector.instance.adminUpsertUserSecretKey(
  userUid: userUid,
  provider: provider,
  encryptedKey: encryptedKey,
  iv: iv,
  salt: salt,
  authTag: authTag,
  keyVersion: keyVersion,
).ref();
ref.execute();
```


### AdminDeleteUserSecretKey
#### Required Arguments
```dart
String userUid = ...;
String provider = ...;
DefaultConnector.instance.adminDeleteUserSecretKey(
  userUid: userUid,
  provider: provider,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<AdminDeleteUserSecretKeyData, AdminDeleteUserSecretKeyVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminDeleteUserSecretKey(
  userUid: userUid,
  provider: provider,
);
AdminDeleteUserSecretKeyData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String userUid = ...;
String provider = ...;

final ref = DefaultConnector.instance.adminDeleteUserSecretKey(
  userUid: userUid,
  provider: provider,
).ref();
ref.execute();
```


### AdminSetPlatformAdmin
#### Required Arguments
```dart
String uid = ...;
bool isPlatformAdmin = ...;
DefaultConnector.instance.adminSetPlatformAdmin(
  uid: uid,
  isPlatformAdmin: isPlatformAdmin,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<AdminSetPlatformAdminData, AdminSetPlatformAdminVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminSetPlatformAdmin(
  uid: uid,
  isPlatformAdmin: isPlatformAdmin,
);
AdminSetPlatformAdminData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String uid = ...;
bool isPlatformAdmin = ...;

final ref = DefaultConnector.instance.adminSetPlatformAdmin(
  uid: uid,
  isPlatformAdmin: isPlatformAdmin,
).ref();
ref.execute();
```


### AdminCreateOrganization
#### Required Arguments
```dart
String name = ...;
String slug = ...;
String ownerUid = ...;
String plan = ...;
String status = ...;
String industry = ...;
String website = ...;
String phone = ...;
String address = ...;
String description = ...;
int maxMembers = ...;
int maxLeads = ...;
DefaultConnector.instance.adminCreateOrganization(
  name: name,
  slug: slug,
  ownerUid: ownerUid,
  plan: plan,
  status: status,
  industry: industry,
  website: website,
  phone: phone,
  address: address,
  description: description,
  maxMembers: maxMembers,
  maxLeads: maxLeads,
).execute();
```

#### Optional Arguments
We return a builder for each query. For AdminCreateOrganization, we created `AdminCreateOrganizationBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class AdminCreateOrganizationVariablesBuilder {
  ...
   AdminCreateOrganizationVariablesBuilder updatedByUid(String? t) {
   _updatedByUid.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.adminCreateOrganization(
  name: name,
  slug: slug,
  ownerUid: ownerUid,
  plan: plan,
  status: status,
  industry: industry,
  website: website,
  phone: phone,
  address: address,
  description: description,
  maxMembers: maxMembers,
  maxLeads: maxLeads,
)
.updatedByUid(updatedByUid)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<AdminCreateOrganizationData, AdminCreateOrganizationVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminCreateOrganization(
  name: name,
  slug: slug,
  ownerUid: ownerUid,
  plan: plan,
  status: status,
  industry: industry,
  website: website,
  phone: phone,
  address: address,
  description: description,
  maxMembers: maxMembers,
  maxLeads: maxLeads,
);
AdminCreateOrganizationData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String name = ...;
String slug = ...;
String ownerUid = ...;
String plan = ...;
String status = ...;
String industry = ...;
String website = ...;
String phone = ...;
String address = ...;
String description = ...;
int maxMembers = ...;
int maxLeads = ...;

final ref = DefaultConnector.instance.adminCreateOrganization(
  name: name,
  slug: slug,
  ownerUid: ownerUid,
  plan: plan,
  status: status,
  industry: industry,
  website: website,
  phone: phone,
  address: address,
  description: description,
  maxMembers: maxMembers,
  maxLeads: maxLeads,
).ref();
ref.execute();
```


### AdminUpsertMember
#### Required Arguments
```dart
String organizationId = ...;
String userUid = ...;
String role = ...;
String status = ...;
DefaultConnector.instance.adminUpsertMember(
  organizationId: organizationId,
  userUid: userUid,
  role: role,
  status: status,
).execute();
```

#### Optional Arguments
We return a builder for each query. For AdminUpsertMember, we created `AdminUpsertMemberBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class AdminUpsertMemberVariablesBuilder {
  ...
   AdminUpsertMemberVariablesBuilder invitedByUid(String? t) {
   _invitedByUid.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.adminUpsertMember(
  organizationId: organizationId,
  userUid: userUid,
  role: role,
  status: status,
)
.invitedByUid(invitedByUid)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<AdminUpsertMemberData, AdminUpsertMemberVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminUpsertMember(
  organizationId: organizationId,
  userUid: userUid,
  role: role,
  status: status,
);
AdminUpsertMemberData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;
String userUid = ...;
String role = ...;
String status = ...;

final ref = DefaultConnector.instance.adminUpsertMember(
  organizationId: organizationId,
  userUid: userUid,
  role: role,
  status: status,
).ref();
ref.execute();
```


### AdminDeleteMember
#### Required Arguments
```dart
String organizationId = ...;
String userUid = ...;
DefaultConnector.instance.adminDeleteMember(
  organizationId: organizationId,
  userUid: userUid,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<AdminDeleteMemberData, AdminDeleteMemberVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminDeleteMember(
  organizationId: organizationId,
  userUid: userUid,
);
AdminDeleteMemberData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;
String userUid = ...;

final ref = DefaultConnector.instance.adminDeleteMember(
  organizationId: organizationId,
  userUid: userUid,
).ref();
ref.execute();
```


### AdminUpsertRolePermission
#### Required Arguments
```dart
String organizationId = ...;
String role = ...;
String permission = ...;
bool allowed = ...;
DefaultConnector.instance.adminUpsertRolePermission(
  organizationId: organizationId,
  role: role,
  permission: permission,
  allowed: allowed,
).execute();
```

#### Optional Arguments
We return a builder for each query. For AdminUpsertRolePermission, we created `AdminUpsertRolePermissionBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class AdminUpsertRolePermissionVariablesBuilder {
  ...
   AdminUpsertRolePermissionVariablesBuilder updatedByUid(String? t) {
   _updatedByUid.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.adminUpsertRolePermission(
  organizationId: organizationId,
  role: role,
  permission: permission,
  allowed: allowed,
)
.updatedByUid(updatedByUid)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<AdminUpsertRolePermissionData, AdminUpsertRolePermissionVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminUpsertRolePermission(
  organizationId: organizationId,
  role: role,
  permission: permission,
  allowed: allowed,
);
AdminUpsertRolePermissionData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;
String role = ...;
String permission = ...;
bool allowed = ...;

final ref = DefaultConnector.instance.adminUpsertRolePermission(
  organizationId: organizationId,
  role: role,
  permission: permission,
  allowed: allowed,
).ref();
ref.execute();
```


### AdminUpsertMemberPermission
#### Required Arguments
```dart
String organizationId = ...;
String userUid = ...;
String permission = ...;
bool allowed = ...;
DefaultConnector.instance.adminUpsertMemberPermission(
  organizationId: organizationId,
  userUid: userUid,
  permission: permission,
  allowed: allowed,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<AdminUpsertMemberPermissionData, AdminUpsertMemberPermissionVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminUpsertMemberPermission(
  organizationId: organizationId,
  userUid: userUid,
  permission: permission,
  allowed: allowed,
);
AdminUpsertMemberPermissionData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;
String userUid = ...;
String permission = ...;
bool allowed = ...;

final ref = DefaultConnector.instance.adminUpsertMemberPermission(
  organizationId: organizationId,
  userUid: userUid,
  permission: permission,
  allowed: allowed,
).ref();
ref.execute();
```


### AdminUpsertProjectMember
#### Required Arguments
```dart
String projectId = ...;
String organizationId = ...;
String userUid = ...;
String roleTag = ...;
DefaultConnector.instance.adminUpsertProjectMember(
  projectId: projectId,
  organizationId: organizationId,
  userUid: userUid,
  roleTag: roleTag,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<AdminUpsertProjectMemberData, AdminUpsertProjectMemberVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminUpsertProjectMember(
  projectId: projectId,
  organizationId: organizationId,
  userUid: userUid,
  roleTag: roleTag,
);
AdminUpsertProjectMemberData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String projectId = ...;
String organizationId = ...;
String userUid = ...;
String roleTag = ...;

final ref = DefaultConnector.instance.adminUpsertProjectMember(
  projectId: projectId,
  organizationId: organizationId,
  userUid: userUid,
  roleTag: roleTag,
).ref();
ref.execute();
```


### AdminInsertActivityLog
#### Required Arguments
```dart
String organizationId = ...;
String action = ...;
String entityType = ...;
String summary = ...;
DefaultConnector.instance.adminInsertActivityLog(
  organizationId: organizationId,
  action: action,
  entityType: entityType,
  summary: summary,
).execute();
```

#### Optional Arguments
We return a builder for each query. For AdminInsertActivityLog, we created `AdminInsertActivityLogBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class AdminInsertActivityLogVariablesBuilder {
  ...
   AdminInsertActivityLogVariablesBuilder entityId(String? t) {
   _entityId.value = t;
   return this;
  }
  AdminInsertActivityLogVariablesBuilder leadId(String? t) {
   _leadId.value = t;
   return this;
  }
  AdminInsertActivityLogVariablesBuilder projectId(String? t) {
   _projectId.value = t;
   return this;
  }
  AdminInsertActivityLogVariablesBuilder actorUid(String? t) {
   _actorUid.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.adminInsertActivityLog(
  organizationId: organizationId,
  action: action,
  entityType: entityType,
  summary: summary,
)
.entityId(entityId)
.leadId(leadId)
.projectId(projectId)
.actorUid(actorUid)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<AdminInsertActivityLogData, AdminInsertActivityLogVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminInsertActivityLog(
  organizationId: organizationId,
  action: action,
  entityType: entityType,
  summary: summary,
);
AdminInsertActivityLogData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;
String action = ...;
String entityType = ...;
String summary = ...;

final ref = DefaultConnector.instance.adminInsertActivityLog(
  organizationId: organizationId,
  action: action,
  entityType: entityType,
  summary: summary,
).ref();
ref.execute();
```

