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


### GetMyOrgMember
#### Required Arguments
```dart
String organizationId = ...;
DefaultConnector.instance.getMyOrgMember(
  organizationId: organizationId,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<GetMyOrgMemberData, GetMyOrgMemberVariables>`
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

final result = await DefaultConnector.instance.getMyOrgMember(
  organizationId: organizationId,
);
GetMyOrgMemberData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;

final ref = DefaultConnector.instance.getMyOrgMember(
  organizationId: organizationId,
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


### ListLeadProjects
#### Required Arguments
```dart
String leadId = ...;
DefaultConnector.instance.listLeadProjects(
  leadId: leadId,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<ListLeadProjectsData, ListLeadProjectsVariables>`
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

final result = await DefaultConnector.instance.listLeadProjects(
  leadId: leadId,
);
ListLeadProjectsData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String leadId = ...;

final ref = DefaultConnector.instance.listLeadProjects(
  leadId: leadId,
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


### AdminPlatformSnapshot
#### Required Arguments
```dart
// No required arguments
DefaultConnector.instance.adminPlatformSnapshot().execute();
```



#### Return Type
`execute()` returns a `QueryResult<AdminPlatformSnapshotData, void>`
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

final result = await DefaultConnector.instance.adminPlatformSnapshot();
AdminPlatformSnapshotData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
final ref = DefaultConnector.instance.adminPlatformSnapshot().ref();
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


### AdminListOrganizationsPage
#### Required Arguments
```dart
int limit = ...;
int offset = ...;
DefaultConnector.instance.adminListOrganizationsPage(
  limit: limit,
  offset: offset,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<AdminListOrganizationsPageData, AdminListOrganizationsPageVariables>`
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

final result = await DefaultConnector.instance.adminListOrganizationsPage(
  limit: limit,
  offset: offset,
);
AdminListOrganizationsPageData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
int limit = ...;
int offset = ...;

final ref = DefaultConnector.instance.adminListOrganizationsPage(
  limit: limit,
  offset: offset,
).ref();
ref.execute();

ref.subscribe(...);
```


### AdminListMeetingsPage
#### Required Arguments
```dart
int limit = ...;
int offset = ...;
DefaultConnector.instance.adminListMeetingsPage(
  limit: limit,
  offset: offset,
).execute();
```

#### Optional Arguments
We return a builder for each query. For AdminListMeetingsPage, we created `AdminListMeetingsPageBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class AdminListMeetingsPageVariablesBuilder {
  ...
 
  AdminListMeetingsPageVariablesBuilder organizationId(String? t) {
   _organizationId.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.adminListMeetingsPage(
  limit: limit,
  offset: offset,
)
.organizationId(organizationId)
.execute();
```

#### Return Type
`execute()` returns a `QueryResult<AdminListMeetingsPageData, AdminListMeetingsPageVariables>`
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

final result = await DefaultConnector.instance.adminListMeetingsPage(
  limit: limit,
  offset: offset,
);
AdminListMeetingsPageData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
int limit = ...;
int offset = ...;

final ref = DefaultConnector.instance.adminListMeetingsPage(
  limit: limit,
  offset: offset,
).ref();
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


### AdminFindMeetingJobByKey
#### Required Arguments
```dart
String meetingId = ...;
String idempotencyKey = ...;
DefaultConnector.instance.adminFindMeetingJobByKey(
  meetingId: meetingId,
  idempotencyKey: idempotencyKey,
).execute();
```



#### Return Type
`execute()` returns a `QueryResult<AdminFindMeetingJobByKeyData, AdminFindMeetingJobByKeyVariables>`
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

final result = await DefaultConnector.instance.adminFindMeetingJobByKey(
  meetingId: meetingId,
  idempotencyKey: idempotencyKey,
);
AdminFindMeetingJobByKeyData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String meetingId = ...;
String idempotencyKey = ...;

final ref = DefaultConnector.instance.adminFindMeetingJobByKey(
  meetingId: meetingId,
  idempotencyKey: idempotencyKey,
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

### UpsertMyProfile
#### Required Arguments
```dart
String name = ...;
String email = ...;
String phone = ...;
DefaultConnector.instance.upsertMyProfile(
  name: name,
  email: email,
  phone: phone,
).execute();
```

#### Optional Arguments
We return a builder for each query. For UpsertMyProfile, we created `UpsertMyProfileBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class UpsertMyProfileVariablesBuilder {
  ...
   UpsertMyProfileVariablesBuilder photoUrl(String? t) {
   _photoUrl.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.upsertMyProfile(
  name: name,
  email: email,
  phone: phone,
)
.photoUrl(photoUrl)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<UpsertMyProfileData, UpsertMyProfileVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.upsertMyProfile(
  name: name,
  email: email,
  phone: phone,
);
UpsertMyProfileData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String name = ...;
String email = ...;
String phone = ...;

final ref = DefaultConnector.instance.upsertMyProfile(
  name: name,
  email: email,
  phone: phone,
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
  UpdateMyPreferencesVariablesBuilder aiBaseUrl(String? t) {
   _aiBaseUrl.value = t;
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
  UpdateMyPreferencesVariablesBuilder aiSpeechModel(String? t) {
   _aiSpeechModel.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.updateMyPreferences()
.themeMode(themeMode)
.activeOrganizationId(activeOrganizationId)
.aiProvider(aiProvider)
.aiBaseUrl(aiBaseUrl)
.aiTranscriptionModel(aiTranscriptionModel)
.aiAnalysisModel(aiAnalysisModel)
.aiSpeechModel(aiSpeechModel)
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


### UpdateOrganizationProfile
#### Required Arguments
```dart
String id = ...;
String name = ...;
String industry = ...;
String website = ...;
String phone = ...;
String address = ...;
String description = ...;
DefaultConnector.instance.updateOrganizationProfile(
  id: id,
  name: name,
  industry: industry,
  website: website,
  phone: phone,
  address: address,
  description: description,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<UpdateOrganizationProfileData, UpdateOrganizationProfileVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.updateOrganizationProfile(
  id: id,
  name: name,
  industry: industry,
  website: website,
  phone: phone,
  address: address,
  description: description,
);
UpdateOrganizationProfileData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;
String name = ...;
String industry = ...;
String website = ...;
String phone = ...;
String address = ...;
String description = ...;

final ref = DefaultConnector.instance.updateOrganizationProfile(
  id: id,
  name: name,
  industry: industry,
  website: website,
  phone: phone,
  address: address,
  description: description,
).ref();
ref.execute();
```


### CreateLead
#### Required Arguments
```dart
String organizationId = ...;
String name = ...;
String companyName = ...;
String contactPerson = ...;
String email = ...;
String phone = ...;
String whatsapp = ...;
String source = ...;
String status = ...;
String priority = ...;
String description = ...;
String tagsJson = ...;
DefaultConnector.instance.createLead(
  organizationId: organizationId,
  name: name,
  companyName: companyName,
  contactPerson: contactPerson,
  email: email,
  phone: phone,
  whatsapp: whatsapp,
  source: source,
  status: status,
  priority: priority,
  description: description,
  tagsJson: tagsJson,
).execute();
```

#### Optional Arguments
We return a builder for each query. For CreateLead, we created `CreateLeadBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class CreateLeadVariablesBuilder {
  ...
   CreateLeadVariablesBuilder assignedToUid(String? t) {
   _assignedToUid.value = t;
   return this;
  }
  CreateLeadVariablesBuilder assignedToName(String? t) {
   _assignedToName.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.createLead(
  organizationId: organizationId,
  name: name,
  companyName: companyName,
  contactPerson: contactPerson,
  email: email,
  phone: phone,
  whatsapp: whatsapp,
  source: source,
  status: status,
  priority: priority,
  description: description,
  tagsJson: tagsJson,
)
.assignedToUid(assignedToUid)
.assignedToName(assignedToName)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<CreateLeadData, CreateLeadVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.createLead(
  organizationId: organizationId,
  name: name,
  companyName: companyName,
  contactPerson: contactPerson,
  email: email,
  phone: phone,
  whatsapp: whatsapp,
  source: source,
  status: status,
  priority: priority,
  description: description,
  tagsJson: tagsJson,
);
CreateLeadData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;
String name = ...;
String companyName = ...;
String contactPerson = ...;
String email = ...;
String phone = ...;
String whatsapp = ...;
String source = ...;
String status = ...;
String priority = ...;
String description = ...;
String tagsJson = ...;

final ref = DefaultConnector.instance.createLead(
  organizationId: organizationId,
  name: name,
  companyName: companyName,
  contactPerson: contactPerson,
  email: email,
  phone: phone,
  whatsapp: whatsapp,
  source: source,
  status: status,
  priority: priority,
  description: description,
  tagsJson: tagsJson,
).ref();
ref.execute();
```


### UpdateLead
#### Required Arguments
```dart
String id = ...;
DefaultConnector.instance.updateLead(
  id: id,
).execute();
```

#### Optional Arguments
We return a builder for each query. For UpdateLead, we created `UpdateLeadBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class UpdateLeadVariablesBuilder {
  ...
   UpdateLeadVariablesBuilder name(String? t) {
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

  ...
}
DefaultConnector.instance.updateLead(
  id: id,
)
.name(name)
.companyName(companyName)
.contactPerson(contactPerson)
.email(email)
.phone(phone)
.whatsapp(whatsapp)
.source(source)
.status(status)
.priority(priority)
.assignedToUid(assignedToUid)
.assignedToName(assignedToName)
.description(description)
.tagsJson(tagsJson)
.archived(archived)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<UpdateLeadData, UpdateLeadVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.updateLead(
  id: id,
);
UpdateLeadData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;

final ref = DefaultConnector.instance.updateLead(
  id: id,
).ref();
ref.execute();
```


### AddLeadNote
#### Required Arguments
```dart
String organizationId = ...;
String leadId = ...;
String content = ...;
String authorName = ...;
DefaultConnector.instance.addLeadNote(
  organizationId: organizationId,
  leadId: leadId,
  content: content,
  authorName: authorName,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<AddLeadNoteData, AddLeadNoteVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.addLeadNote(
  organizationId: organizationId,
  leadId: leadId,
  content: content,
  authorName: authorName,
);
AddLeadNoteData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;
String leadId = ...;
String content = ...;
String authorName = ...;

final ref = DefaultConnector.instance.addLeadNote(
  organizationId: organizationId,
  leadId: leadId,
  content: content,
  authorName: authorName,
).ref();
ref.execute();
```


### DeleteLeadNote
#### Required Arguments
```dart
String id = ...;
DefaultConnector.instance.deleteLeadNote(
  id: id,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<DeleteLeadNoteData, DeleteLeadNoteVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.deleteLeadNote(
  id: id,
);
DeleteLeadNoteData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;

final ref = DefaultConnector.instance.deleteLeadNote(
  id: id,
).ref();
ref.execute();
```


### CreateProject
#### Required Arguments
```dart
String organizationId = ...;
String leadId = ...;
String leadName = ...;
String name = ...;
String description = ...;
String category = ...;
String status = ...;
String objectives = ...;
String scope = ...;
String deliverables = ...;
String currency = ...;
String timeline = ...;
String technologiesJson = ...;
DefaultConnector.instance.createProject(
  organizationId: organizationId,
  leadId: leadId,
  leadName: leadName,
  name: name,
  description: description,
  category: category,
  status: status,
  objectives: objectives,
  scope: scope,
  deliverables: deliverables,
  currency: currency,
  timeline: timeline,
  technologiesJson: technologiesJson,
).execute();
```

#### Optional Arguments
We return a builder for each query. For CreateProject, we created `CreateProjectBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class CreateProjectVariablesBuilder {
  ...
   CreateProjectVariablesBuilder budget(double? t) {
   _budget.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.createProject(
  organizationId: organizationId,
  leadId: leadId,
  leadName: leadName,
  name: name,
  description: description,
  category: category,
  status: status,
  objectives: objectives,
  scope: scope,
  deliverables: deliverables,
  currency: currency,
  timeline: timeline,
  technologiesJson: technologiesJson,
)
.budget(budget)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<CreateProjectData, CreateProjectVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.createProject(
  organizationId: organizationId,
  leadId: leadId,
  leadName: leadName,
  name: name,
  description: description,
  category: category,
  status: status,
  objectives: objectives,
  scope: scope,
  deliverables: deliverables,
  currency: currency,
  timeline: timeline,
  technologiesJson: technologiesJson,
);
CreateProjectData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;
String leadId = ...;
String leadName = ...;
String name = ...;
String description = ...;
String category = ...;
String status = ...;
String objectives = ...;
String scope = ...;
String deliverables = ...;
String currency = ...;
String timeline = ...;
String technologiesJson = ...;

final ref = DefaultConnector.instance.createProject(
  organizationId: organizationId,
  leadId: leadId,
  leadName: leadName,
  name: name,
  description: description,
  category: category,
  status: status,
  objectives: objectives,
  scope: scope,
  deliverables: deliverables,
  currency: currency,
  timeline: timeline,
  technologiesJson: technologiesJson,
).ref();
ref.execute();
```


### UpdateProject
#### Required Arguments
```dart
String id = ...;
DefaultConnector.instance.updateProject(
  id: id,
).execute();
```

#### Optional Arguments
We return a builder for each query. For UpdateProject, we created `UpdateProjectBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class UpdateProjectVariablesBuilder {
  ...
   UpdateProjectVariablesBuilder name(String? t) {
   _name.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder description(String? t) {
   _description.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder category(String? t) {
   _category.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder status(String? t) {
   _status.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder objectives(String? t) {
   _objectives.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder scope(String? t) {
   _scope.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder deliverables(String? t) {
   _deliverables.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder budget(double? t) {
   _budget.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder currency(String? t) {
   _currency.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder timeline(String? t) {
   _timeline.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder technologiesJson(String? t) {
   _technologiesJson.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder assignedTeamJson(String? t) {
   _assignedTeamJson.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder overview(String? t) {
   _overview.value = t;
   return this;
  }
  UpdateProjectVariablesBuilder overviewVersion(int? t) {
   _overviewVersion.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.updateProject(
  id: id,
)
.name(name)
.description(description)
.category(category)
.status(status)
.objectives(objectives)
.scope(scope)
.deliverables(deliverables)
.budget(budget)
.currency(currency)
.timeline(timeline)
.technologiesJson(technologiesJson)
.assignedTeamJson(assignedTeamJson)
.overview(overview)
.overviewVersion(overviewVersion)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<UpdateProjectData, UpdateProjectVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.updateProject(
  id: id,
);
UpdateProjectData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;

final ref = DefaultConnector.instance.updateProject(
  id: id,
).ref();
ref.execute();
```


### CreateAiAnalysis
#### Required Arguments
```dart
String organizationId = ...;
String leadId = ...;
String projectId = ...;
String title = ...;
String sourceType = ...;
String sourceFileName = ...;
String language = ...;
String provider = ...;
String analysisModel = ...;
String transcriptJson = ...;
String analysisJson = ...;
String createdByName = ...;
DefaultConnector.instance.createAiAnalysis(
  organizationId: organizationId,
  leadId: leadId,
  projectId: projectId,
  title: title,
  sourceType: sourceType,
  sourceFileName: sourceFileName,
  language: language,
  provider: provider,
  analysisModel: analysisModel,
  transcriptJson: transcriptJson,
  analysisJson: analysisJson,
  createdByName: createdByName,
).execute();
```

#### Optional Arguments
We return a builder for each query. For CreateAiAnalysis, we created `CreateAiAnalysisBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class CreateAiAnalysisVariablesBuilder {
  ...
   CreateAiAnalysisVariablesBuilder transcriptionModel(String? t) {
   _transcriptionModel.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.createAiAnalysis(
  organizationId: organizationId,
  leadId: leadId,
  projectId: projectId,
  title: title,
  sourceType: sourceType,
  sourceFileName: sourceFileName,
  language: language,
  provider: provider,
  analysisModel: analysisModel,
  transcriptJson: transcriptJson,
  analysisJson: analysisJson,
  createdByName: createdByName,
)
.transcriptionModel(transcriptionModel)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<CreateAiAnalysisData, CreateAiAnalysisVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.createAiAnalysis(
  organizationId: organizationId,
  leadId: leadId,
  projectId: projectId,
  title: title,
  sourceType: sourceType,
  sourceFileName: sourceFileName,
  language: language,
  provider: provider,
  analysisModel: analysisModel,
  transcriptJson: transcriptJson,
  analysisJson: analysisJson,
  createdByName: createdByName,
);
CreateAiAnalysisData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;
String leadId = ...;
String projectId = ...;
String title = ...;
String sourceType = ...;
String sourceFileName = ...;
String language = ...;
String provider = ...;
String analysisModel = ...;
String transcriptJson = ...;
String analysisJson = ...;
String createdByName = ...;

final ref = DefaultConnector.instance.createAiAnalysis(
  organizationId: organizationId,
  leadId: leadId,
  projectId: projectId,
  title: title,
  sourceType: sourceType,
  sourceFileName: sourceFileName,
  language: language,
  provider: provider,
  analysisModel: analysisModel,
  transcriptJson: transcriptJson,
  analysisJson: analysisJson,
  createdByName: createdByName,
).ref();
ref.execute();
```


### DeleteAiAnalysis
#### Required Arguments
```dart
String id = ...;
DefaultConnector.instance.deleteAiAnalysis(
  id: id,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<DeleteAiAnalysisData, DeleteAiAnalysisVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.deleteAiAnalysis(
  id: id,
);
DeleteAiAnalysisData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;

final ref = DefaultConnector.instance.deleteAiAnalysis(
  id: id,
).ref();
ref.execute();
```


### CreateMeeting
#### Required Arguments
```dart
String organizationId = ...;
String leadName = ...;
String projectName = ...;
String title = ...;
String status = ...;
String source = ...;
String language = ...;
int durationSeconds = ...;
String provider = ...;
String createdByName = ...;
DefaultConnector.instance.createMeeting(
  organizationId: organizationId,
  leadName: leadName,
  projectName: projectName,
  title: title,
  status: status,
  source: source,
  language: language,
  durationSeconds: durationSeconds,
  provider: provider,
  createdByName: createdByName,
).execute();
```

#### Optional Arguments
We return a builder for each query. For CreateMeeting, we created `CreateMeetingBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class CreateMeetingVariablesBuilder {
  ...
   CreateMeetingVariablesBuilder leadId(String? t) {
   _leadId.value = t;
   return this;
  }
  CreateMeetingVariablesBuilder projectId(String? t) {
   _projectId.value = t;
   return this;
  }
  CreateMeetingVariablesBuilder transcriptionModel(String? t) {
   _transcriptionModel.value = t;
   return this;
  }
  CreateMeetingVariablesBuilder analysisModel(String? t) {
   _analysisModel.value = t;
   return this;
  }
  CreateMeetingVariablesBuilder transcriptJson(String? t) {
   _transcriptJson.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.createMeeting(
  organizationId: organizationId,
  leadName: leadName,
  projectName: projectName,
  title: title,
  status: status,
  source: source,
  language: language,
  durationSeconds: durationSeconds,
  provider: provider,
  createdByName: createdByName,
)
.leadId(leadId)
.projectId(projectId)
.transcriptionModel(transcriptionModel)
.analysisModel(analysisModel)
.transcriptJson(transcriptJson)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<CreateMeetingData, CreateMeetingVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.createMeeting(
  organizationId: organizationId,
  leadName: leadName,
  projectName: projectName,
  title: title,
  status: status,
  source: source,
  language: language,
  durationSeconds: durationSeconds,
  provider: provider,
  createdByName: createdByName,
);
CreateMeetingData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;
String leadName = ...;
String projectName = ...;
String title = ...;
String status = ...;
String source = ...;
String language = ...;
int durationSeconds = ...;
String provider = ...;
String createdByName = ...;

final ref = DefaultConnector.instance.createMeeting(
  organizationId: organizationId,
  leadName: leadName,
  projectName: projectName,
  title: title,
  status: status,
  source: source,
  language: language,
  durationSeconds: durationSeconds,
  provider: provider,
  createdByName: createdByName,
).ref();
ref.execute();
```


### UpdateMeeting
#### Required Arguments
```dart
String id = ...;
DefaultConnector.instance.updateMeeting(
  id: id,
).execute();
```

#### Optional Arguments
We return a builder for each query. For UpdateMeeting, we created `UpdateMeetingBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class UpdateMeetingVariablesBuilder {
  ...
   UpdateMeetingVariablesBuilder title(String? t) {
   _title.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder status(String? t) {
   _status.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder leadId(String? t) {
   _leadId.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder leadName(String? t) {
   _leadName.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder projectId(String? t) {
   _projectId.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder projectName(String? t) {
   _projectName.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder analysisId(String? t) {
   _analysisId.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder summary(String? t) {
   _summary.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder errorMessage(String? t) {
   _errorMessage.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder provider(String? t) {
   _provider.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder transcriptionModel(String? t) {
   _transcriptionModel.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder analysisModel(String? t) {
   _analysisModel.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder audioStoragePath(String? t) {
   _audioStoragePath.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder audioFileName(String? t) {
   _audioFileName.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder audioMimeType(String? t) {
   _audioMimeType.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder audioBytes(int? t) {
   _audioBytes.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder transcriptJson(String? t) {
   _transcriptJson.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder transcriptsJson(String? t) {
   _transcriptsJson.value = t;
   return this;
  }
  UpdateMeetingVariablesBuilder analysisJson(String? t) {
   _analysisJson.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.updateMeeting(
  id: id,
)
.title(title)
.status(status)
.leadId(leadId)
.leadName(leadName)
.projectId(projectId)
.projectName(projectName)
.analysisId(analysisId)
.summary(summary)
.errorMessage(errorMessage)
.provider(provider)
.transcriptionModel(transcriptionModel)
.analysisModel(analysisModel)
.audioStoragePath(audioStoragePath)
.audioFileName(audioFileName)
.audioMimeType(audioMimeType)
.audioBytes(audioBytes)
.transcriptJson(transcriptJson)
.transcriptsJson(transcriptsJson)
.analysisJson(analysisJson)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<UpdateMeetingData, UpdateMeetingVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.updateMeeting(
  id: id,
);
UpdateMeetingData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;

final ref = DefaultConnector.instance.updateMeeting(
  id: id,
).ref();
ref.execute();
```


### DeleteMeeting
#### Required Arguments
```dart
String id = ...;
DefaultConnector.instance.deleteMeeting(
  id: id,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<DeleteMeetingData, DeleteMeetingVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.deleteMeeting(
  id: id,
);
DeleteMeetingData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;

final ref = DefaultConnector.instance.deleteMeeting(
  id: id,
).ref();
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


### AdminUpsertPlatformAdmin
#### Required Arguments
```dart
String uid = ...;
String email = ...;
String name = ...;
bool active = ...;
String updatedBy = ...;
DefaultConnector.instance.adminUpsertPlatformAdmin(
  uid: uid,
  email: email,
  name: name,
  active: active,
  updatedBy: updatedBy,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<AdminUpsertPlatformAdminData, AdminUpsertPlatformAdminVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminUpsertPlatformAdmin(
  uid: uid,
  email: email,
  name: name,
  active: active,
  updatedBy: updatedBy,
);
AdminUpsertPlatformAdminData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String uid = ...;
String email = ...;
String name = ...;
bool active = ...;
String updatedBy = ...;

final ref = DefaultConnector.instance.adminUpsertPlatformAdmin(
  uid: uid,
  email: email,
  name: name,
  active: active,
  updatedBy: updatedBy,
).ref();
ref.execute();
```


### AdminCreateOrganization
#### Required Arguments
```dart
String name = ...;
String slug = ...;
String ownerId = ...;
String plan = ...;
String status = ...;
String industry = ...;
String website = ...;
String phone = ...;
String address = ...;
String description = ...;
int maxMembers = ...;
int maxLeads = ...;
String rolePermissionsJson = ...;
String updatedBy = ...;
DefaultConnector.instance.adminCreateOrganization(
  name: name,
  slug: slug,
  ownerId: ownerId,
  plan: plan,
  status: status,
  industry: industry,
  website: website,
  phone: phone,
  address: address,
  description: description,
  maxMembers: maxMembers,
  maxLeads: maxLeads,
  rolePermissionsJson: rolePermissionsJson,
  updatedBy: updatedBy,
).execute();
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
  ownerId: ownerId,
  plan: plan,
  status: status,
  industry: industry,
  website: website,
  phone: phone,
  address: address,
  description: description,
  maxMembers: maxMembers,
  maxLeads: maxLeads,
  rolePermissionsJson: rolePermissionsJson,
  updatedBy: updatedBy,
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
String ownerId = ...;
String plan = ...;
String status = ...;
String industry = ...;
String website = ...;
String phone = ...;
String address = ...;
String description = ...;
int maxMembers = ...;
int maxLeads = ...;
String rolePermissionsJson = ...;
String updatedBy = ...;

final ref = DefaultConnector.instance.adminCreateOrganization(
  name: name,
  slug: slug,
  ownerId: ownerId,
  plan: plan,
  status: status,
  industry: industry,
  website: website,
  phone: phone,
  address: address,
  description: description,
  maxMembers: maxMembers,
  maxLeads: maxLeads,
  rolePermissionsJson: rolePermissionsJson,
  updatedBy: updatedBy,
).ref();
ref.execute();
```


### AdminUpdateOrganization
#### Required Arguments
```dart
String id = ...;
String updatedBy = ...;
DefaultConnector.instance.adminUpdateOrganization(
  id: id,
  updatedBy: updatedBy,
).execute();
```

#### Optional Arguments
We return a builder for each query. For AdminUpdateOrganization, we created `AdminUpdateOrganizationBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class AdminUpdateOrganizationVariablesBuilder {
  ...
   AdminUpdateOrganizationVariablesBuilder name(String? t) {
   _name.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder plan(String? t) {
   _plan.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder status(String? t) {
   _status.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder industry(String? t) {
   _industry.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder website(String? t) {
   _website.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder phone(String? t) {
   _phone.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder address(String? t) {
   _address.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder description(String? t) {
   _description.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder maxMembers(int? t) {
   _maxMembers.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder maxLeads(int? t) {
   _maxLeads.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder memberCount(int? t) {
   _memberCount.value = t;
   return this;
  }
  AdminUpdateOrganizationVariablesBuilder rolePermissionsJson(String? t) {
   _rolePermissionsJson.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.adminUpdateOrganization(
  id: id,
  updatedBy: updatedBy,
)
.name(name)
.plan(plan)
.status(status)
.industry(industry)
.website(website)
.phone(phone)
.address(address)
.description(description)
.maxMembers(maxMembers)
.maxLeads(maxLeads)
.memberCount(memberCount)
.rolePermissionsJson(rolePermissionsJson)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<AdminUpdateOrganizationData, AdminUpdateOrganizationVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminUpdateOrganization(
  id: id,
  updatedBy: updatedBy,
);
AdminUpdateOrganizationData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;
String updatedBy = ...;

final ref = DefaultConnector.instance.adminUpdateOrganization(
  id: id,
  updatedBy: updatedBy,
).ref();
ref.execute();
```


### AdminUpsertMember
#### Required Arguments
```dart
String organizationId = ...;
String userUid = ...;
String name = ...;
String email = ...;
String role = ...;
String permissionsJson = ...;
String status = ...;
DefaultConnector.instance.adminUpsertMember(
  organizationId: organizationId,
  userUid: userUid,
  name: name,
  email: email,
  role: role,
  permissionsJson: permissionsJson,
  status: status,
).execute();
```

#### Optional Arguments
We return a builder for each query. For AdminUpsertMember, we created `AdminUpsertMemberBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class AdminUpsertMemberVariablesBuilder {
  ...
   AdminUpsertMemberVariablesBuilder invitedBy(String? t) {
   _invitedBy.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.adminUpsertMember(
  organizationId: organizationId,
  userUid: userUid,
  name: name,
  email: email,
  role: role,
  permissionsJson: permissionsJson,
  status: status,
)
.invitedBy(invitedBy)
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
  name: name,
  email: email,
  role: role,
  permissionsJson: permissionsJson,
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
String name = ...;
String email = ...;
String role = ...;
String permissionsJson = ...;
String status = ...;

final ref = DefaultConnector.instance.adminUpsertMember(
  organizationId: organizationId,
  userUid: userUid,
  name: name,
  email: email,
  role: role,
  permissionsJson: permissionsJson,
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


### AdminUpsertInvitation
#### Required Arguments
```dart
String id = ...;
String organizationId = ...;
String organizationName = ...;
String email = ...;
String role = ...;
String status = ...;
String invitedBy = ...;
String invitedByName = ...;
Timestamp expiresAt = ...;
DefaultConnector.instance.adminUpsertInvitation(
  id: id,
  organizationId: organizationId,
  organizationName: organizationName,
  email: email,
  role: role,
  status: status,
  invitedBy: invitedBy,
  invitedByName: invitedByName,
  expiresAt: expiresAt,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<AdminUpsertInvitationData, AdminUpsertInvitationVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminUpsertInvitation(
  id: id,
  organizationId: organizationId,
  organizationName: organizationName,
  email: email,
  role: role,
  status: status,
  invitedBy: invitedBy,
  invitedByName: invitedByName,
  expiresAt: expiresAt,
);
AdminUpsertInvitationData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;
String organizationId = ...;
String organizationName = ...;
String email = ...;
String role = ...;
String status = ...;
String invitedBy = ...;
String invitedByName = ...;
Timestamp expiresAt = ...;

final ref = DefaultConnector.instance.adminUpsertInvitation(
  id: id,
  organizationId: organizationId,
  organizationName: organizationName,
  email: email,
  role: role,
  status: status,
  invitedBy: invitedBy,
  invitedByName: invitedByName,
  expiresAt: expiresAt,
).ref();
ref.execute();
```


### AdminUpdateInvitationStatus
#### Required Arguments
```dart
String id = ...;
String status = ...;
DefaultConnector.instance.adminUpdateInvitationStatus(
  id: id,
  status: status,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<AdminUpdateInvitationStatusData, AdminUpdateInvitationStatusVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminUpdateInvitationStatus(
  id: id,
  status: status,
);
AdminUpdateInvitationStatusData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;
String status = ...;

final ref = DefaultConnector.instance.adminUpdateInvitationStatus(
  id: id,
  status: status,
).ref();
ref.execute();
```


### AdminInsertActivityLog
#### Required Arguments
```dart
String organizationId = ...;
String action = ...;
String entityType = ...;
String actorName = ...;
String summary = ...;
DefaultConnector.instance.adminInsertActivityLog(
  organizationId: organizationId,
  action: action,
  entityType: entityType,
  actorName: actorName,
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
  AdminInsertActivityLogVariablesBuilder actorId(String? t) {
   _actorId.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.adminInsertActivityLog(
  organizationId: organizationId,
  action: action,
  entityType: entityType,
  actorName: actorName,
  summary: summary,
)
.entityId(entityId)
.leadId(leadId)
.projectId(projectId)
.actorId(actorId)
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
  actorName: actorName,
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
String actorName = ...;
String summary = ...;

final ref = DefaultConnector.instance.adminInsertActivityLog(
  organizationId: organizationId,
  action: action,
  entityType: entityType,
  actorName: actorName,
  summary: summary,
).ref();
ref.execute();
```


### AdminDeleteLeadCascade
#### Required Arguments
```dart
String leadId = ...;
DefaultConnector.instance.adminDeleteLeadCascade(
  leadId: leadId,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<AdminDeleteLeadCascadeData, AdminDeleteLeadCascadeVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminDeleteLeadCascade(
  leadId: leadId,
);
AdminDeleteLeadCascadeData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String leadId = ...;

final ref = DefaultConnector.instance.adminDeleteLeadCascade(
  leadId: leadId,
).ref();
ref.execute();
```


### AdminDeleteProjectCascade
#### Required Arguments
```dart
String projectId = ...;
DefaultConnector.instance.adminDeleteProjectCascade(
  projectId: projectId,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<AdminDeleteProjectCascadeData, AdminDeleteProjectCascadeVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminDeleteProjectCascade(
  projectId: projectId,
);
AdminDeleteProjectCascadeData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String projectId = ...;

final ref = DefaultConnector.instance.adminDeleteProjectCascade(
  projectId: projectId,
).ref();
ref.execute();
```


### AdminInsertMeetingJob
#### Required Arguments
```dart
String organizationId = ...;
String meetingId = ...;
String idempotencyKey = ...;
String triggeredBy = ...;
DefaultConnector.instance.adminInsertMeetingJob(
  organizationId: organizationId,
  meetingId: meetingId,
  idempotencyKey: idempotencyKey,
  triggeredBy: triggeredBy,
).execute();
```



#### Return Type
`execute()` returns a `OperationResult<AdminInsertMeetingJobData, AdminInsertMeetingJobVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminInsertMeetingJob(
  organizationId: organizationId,
  meetingId: meetingId,
  idempotencyKey: idempotencyKey,
  triggeredBy: triggeredBy,
);
AdminInsertMeetingJobData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;
String meetingId = ...;
String idempotencyKey = ...;
String triggeredBy = ...;

final ref = DefaultConnector.instance.adminInsertMeetingJob(
  organizationId: organizationId,
  meetingId: meetingId,
  idempotencyKey: idempotencyKey,
  triggeredBy: triggeredBy,
).ref();
ref.execute();
```


### AdminUpdateMeetingJob
#### Required Arguments
```dart
String id = ...;
DefaultConnector.instance.adminUpdateMeetingJob(
  id: id,
).execute();
```

#### Optional Arguments
We return a builder for each query. For AdminUpdateMeetingJob, we created `AdminUpdateMeetingJobBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class AdminUpdateMeetingJobVariablesBuilder {
  ...
   AdminUpdateMeetingJobVariablesBuilder status(String? t) {
   _status.value = t;
   return this;
  }
  AdminUpdateMeetingJobVariablesBuilder attempts(int? t) {
   _attempts.value = t;
   return this;
  }
  AdminUpdateMeetingJobVariablesBuilder errorMessage(String? t) {
   _errorMessage.value = t;
   return this;
  }
  AdminUpdateMeetingJobVariablesBuilder startedAt(Timestamp? t) {
   _startedAt.value = t;
   return this;
  }
  AdminUpdateMeetingJobVariablesBuilder completedAt(Timestamp? t) {
   _completedAt.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.adminUpdateMeetingJob(
  id: id,
)
.status(status)
.attempts(attempts)
.errorMessage(errorMessage)
.startedAt(startedAt)
.completedAt(completedAt)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<AdminUpdateMeetingJobData, AdminUpdateMeetingJobVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.adminUpdateMeetingJob(
  id: id,
);
AdminUpdateMeetingJobData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;

final ref = DefaultConnector.instance.adminUpdateMeetingJob(
  id: id,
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
String updatedBy = ...;
DefaultConnector.instance.adminUpsertRolePermission(
  organizationId: organizationId,
  role: role,
  permission: permission,
  allowed: allowed,
  updatedBy: updatedBy,
).execute();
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
  updatedBy: updatedBy,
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
String updatedBy = ...;

final ref = DefaultConnector.instance.adminUpsertRolePermission(
  organizationId: organizationId,
  role: role,
  permission: permission,
  allowed: allowed,
  updatedBy: updatedBy,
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


### CreateProjectPlan
#### Required Arguments
```dart
String organizationId = ...;
String projectId = ...;
int version = ...;
String title = ...;
String summary = ...;
String planJson = ...;
String sourceMeetingIdsJson = ...;
String sourceAnalysisIdsJson = ...;
String instructions = ...;
String provider = ...;
String model = ...;
String generatedBy = ...;
String createdBy = ...;
String createdByName = ...;
DefaultConnector.instance.createProjectPlan(
  organizationId: organizationId,
  projectId: projectId,
  version: version,
  title: title,
  summary: summary,
  planJson: planJson,
  sourceMeetingIdsJson: sourceMeetingIdsJson,
  sourceAnalysisIdsJson: sourceAnalysisIdsJson,
  instructions: instructions,
  provider: provider,
  model: model,
  generatedBy: generatedBy,
  createdBy: createdBy,
  createdByName: createdByName,
).execute();
```

#### Optional Arguments
We return a builder for each query. For CreateProjectPlan, we created `CreateProjectPlanBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class CreateProjectPlanVariablesBuilder {
  ...
   CreateProjectPlanVariablesBuilder parentPlanId(String? t) {
   _parentPlanId.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.createProjectPlan(
  organizationId: organizationId,
  projectId: projectId,
  version: version,
  title: title,
  summary: summary,
  planJson: planJson,
  sourceMeetingIdsJson: sourceMeetingIdsJson,
  sourceAnalysisIdsJson: sourceAnalysisIdsJson,
  instructions: instructions,
  provider: provider,
  model: model,
  generatedBy: generatedBy,
  createdBy: createdBy,
  createdByName: createdByName,
)
.parentPlanId(parentPlanId)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<CreateProjectPlanData, CreateProjectPlanVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.createProjectPlan(
  organizationId: organizationId,
  projectId: projectId,
  version: version,
  title: title,
  summary: summary,
  planJson: planJson,
  sourceMeetingIdsJson: sourceMeetingIdsJson,
  sourceAnalysisIdsJson: sourceAnalysisIdsJson,
  instructions: instructions,
  provider: provider,
  model: model,
  generatedBy: generatedBy,
  createdBy: createdBy,
  createdByName: createdByName,
);
CreateProjectPlanData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;
String projectId = ...;
int version = ...;
String title = ...;
String summary = ...;
String planJson = ...;
String sourceMeetingIdsJson = ...;
String sourceAnalysisIdsJson = ...;
String instructions = ...;
String provider = ...;
String model = ...;
String generatedBy = ...;
String createdBy = ...;
String createdByName = ...;

final ref = DefaultConnector.instance.createProjectPlan(
  organizationId: organizationId,
  projectId: projectId,
  version: version,
  title: title,
  summary: summary,
  planJson: planJson,
  sourceMeetingIdsJson: sourceMeetingIdsJson,
  sourceAnalysisIdsJson: sourceAnalysisIdsJson,
  instructions: instructions,
  provider: provider,
  model: model,
  generatedBy: generatedBy,
  createdBy: createdBy,
  createdByName: createdByName,
).ref();
ref.execute();
```


### UpdateProjectPlanStatus
#### Required Arguments
```dart
String id = ...;
String status = ...;
String updatedBy = ...;
DefaultConnector.instance.updateProjectPlanStatus(
  id: id,
  status: status,
  updatedBy: updatedBy,
).execute();
```

#### Optional Arguments
We return a builder for each query. For UpdateProjectPlanStatus, we created `UpdateProjectPlanStatusBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class UpdateProjectPlanStatusVariablesBuilder {
  ...
   UpdateProjectPlanStatusVariablesBuilder title(String? t) {
   _title.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.updateProjectPlanStatus(
  id: id,
  status: status,
  updatedBy: updatedBy,
)
.title(title)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<UpdateProjectPlanStatusData, UpdateProjectPlanStatusVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.updateProjectPlanStatus(
  id: id,
  status: status,
  updatedBy: updatedBy,
);
UpdateProjectPlanStatusData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String id = ...;
String status = ...;
String updatedBy = ...;

final ref = DefaultConnector.instance.updateProjectPlanStatus(
  id: id,
  status: status,
  updatedBy: updatedBy,
).ref();
ref.execute();
```


### CreateNotificationMessage
#### Required Arguments
```dart
String organizationId = ...;
String recipientUid = ...;
String recipientEmail = ...;
String entityType = ...;
String entityId = ...;
String subject = ...;
String body = ...;
String channel = ...;
String deliveryStatus = ...;
String errorMessage = ...;
String senderUid = ...;
String senderName = ...;
DefaultConnector.instance.createNotificationMessage(
  organizationId: organizationId,
  recipientUid: recipientUid,
  recipientEmail: recipientEmail,
  entityType: entityType,
  entityId: entityId,
  subject: subject,
  body: body,
  channel: channel,
  deliveryStatus: deliveryStatus,
  errorMessage: errorMessage,
  senderUid: senderUid,
  senderName: senderName,
).execute();
```

#### Optional Arguments
We return a builder for each query. For CreateNotificationMessage, we created `CreateNotificationMessageBuilder`. For queries and mutations with optional parameters, we return a builder class.
The builder pattern allows Data Connect to distinguish between fields that haven't been set and fields that have been set to null. A field can be set by calling its respective setter method like below:
```dart
class CreateNotificationMessageVariablesBuilder {
  ...
   CreateNotificationMessageVariablesBuilder projectId(String? t) {
   _projectId.value = t;
   return this;
  }

  ...
}
DefaultConnector.instance.createNotificationMessage(
  organizationId: organizationId,
  recipientUid: recipientUid,
  recipientEmail: recipientEmail,
  entityType: entityType,
  entityId: entityId,
  subject: subject,
  body: body,
  channel: channel,
  deliveryStatus: deliveryStatus,
  errorMessage: errorMessage,
  senderUid: senderUid,
  senderName: senderName,
)
.projectId(projectId)
.execute();
```

#### Return Type
`execute()` returns a `OperationResult<CreateNotificationMessageData, CreateNotificationMessageVariables>`
```dart
/// Result of an Operation Request (query/mutation).
class OperationResult<Data, Variables> {
  OperationResult(this.dataConnect, this.data, this.ref);
  Data data;
  OperationRef<Data, Variables> ref;
  FirebaseDataConnect dataConnect;
}

final result = await DefaultConnector.instance.createNotificationMessage(
  organizationId: organizationId,
  recipientUid: recipientUid,
  recipientEmail: recipientEmail,
  entityType: entityType,
  entityId: entityId,
  subject: subject,
  body: body,
  channel: channel,
  deliveryStatus: deliveryStatus,
  errorMessage: errorMessage,
  senderUid: senderUid,
  senderName: senderName,
);
CreateNotificationMessageData data = result.data;
final ref = result.ref;
```

#### Getting the Ref
Each builder returns an `execute` function, which is a helper function that creates a `Ref` object, and executes the underlying operation.
An example of how to use the `Ref` object is shown below:
```dart
String organizationId = ...;
String recipientUid = ...;
String recipientEmail = ...;
String entityType = ...;
String entityId = ...;
String subject = ...;
String body = ...;
String channel = ...;
String deliveryStatus = ...;
String errorMessage = ...;
String senderUid = ...;
String senderName = ...;

final ref = DefaultConnector.instance.createNotificationMessage(
  organizationId: organizationId,
  recipientUid: recipientUid,
  recipientEmail: recipientEmail,
  entityType: entityType,
  entityId: entityId,
  subject: subject,
  body: body,
  channel: channel,
  deliveryStatus: deliveryStatus,
  errorMessage: errorMessage,
  senderUid: senderUid,
  senderName: senderName,
).ref();
ref.execute();
```

