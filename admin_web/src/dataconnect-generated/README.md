# Generated TypeScript README
This README will guide you through the process of using the generated JavaScript SDK package for the connector `default`. It will also provide examples on how to use your generated SDK to call your Data Connect queries and mutations.

***NOTE:** This README is generated alongside the generated SDK. If you make changes to this file, they will be overwritten when the SDK is regenerated.*

# Table of Contents
- [**Overview**](#generated-javascript-readme)
- [**Accessing the connector**](#accessing-the-connector)
  - [*Connecting to the local Emulator*](#connecting-to-the-local-emulator)
- [**Queries**](#queries)
  - [*GetMyProfile*](#getmyprofile)
  - [*ListMyMemberships*](#listmymemberships)
  - [*ListMyPendingInvitations*](#listmypendinginvitations)
  - [*GetOrganization*](#getorganization)
  - [*ListOrgMembers*](#listorgmembers)
  - [*ListOrgInvitations*](#listorginvitations)
  - [*ListLeads*](#listleads)
  - [*GetLead*](#getlead)
  - [*ListLeadNotes*](#listleadnotes)
  - [*ListOrgProjects*](#listorgprojects)
  - [*GetProject*](#getproject)
  - [*ListProjectAnalyses*](#listprojectanalyses)
  - [*ListOrgMeetings*](#listorgmeetings)
  - [*GetMeeting*](#getmeeting)
  - [*ListActivityLogs*](#listactivitylogs)
  - [*AdminListUserSecretKeys*](#adminlistusersecretkeys)
  - [*AdminPlatformCounts*](#adminplatformcounts)
  - [*AdminGetMeetingJob*](#admingetmeetingjob)
  - [*ListProjectPlans*](#listprojectplans)
  - [*GetProjectPlan*](#getprojectplan)
  - [*ListMyNotifications*](#listmynotifications)
- [**Mutations**](#mutations)
  - [*AdminUpsertUserProfile*](#adminupsertuserprofile)
  - [*UpdateMyPreferences*](#updatemypreferences)
  - [*AdminUpsertUserSecretKey*](#adminupsertusersecretkey)
  - [*AdminDeleteUserSecretKey*](#admindeleteusersecretkey)
  - [*AdminSetPlatformAdmin*](#adminsetplatformadmin)
  - [*AdminCreateOrganization*](#admincreateorganization)
  - [*AdminUpsertMember*](#adminupsertmember)
  - [*AdminDeleteMember*](#admindeletemember)
  - [*AdminUpsertRolePermission*](#adminupsertrolepermission)
  - [*AdminUpsertMemberPermission*](#adminupsertmemberpermission)
  - [*AdminUpsertProjectMember*](#adminupsertprojectmember)
  - [*AdminInsertActivityLog*](#admininsertactivitylog)

# Accessing the connector
A connector is a collection of Queries and Mutations. One SDK is generated for each connector - this SDK is generated for the connector `default`. You can find more information about connectors in the [Data Connect documentation](https://firebase.google.com/docs/data-connect#how-does).

You can use this generated SDK by importing from the package `@resiliencesoft/dataconnect` as shown below. Both CommonJS and ESM imports are supported.

You can also follow the instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#set-client).

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@resiliencesoft/dataconnect';

const dataConnect = getDataConnect(connectorConfig);
```

## Connecting to the local Emulator
By default, the connector will connect to the production service.

To connect to the emulator, you can use the following code.
You can also follow the emulator instructions from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#instrument-clients).

```typescript
import { connectDataConnectEmulator, getDataConnect } from 'firebase/data-connect';
import { connectorConfig } from '@resiliencesoft/dataconnect';

const dataConnect = getDataConnect(connectorConfig);
connectDataConnectEmulator(dataConnect, 'localhost', 9399);
```

After it's initialized, you can call your Data Connect [queries](#queries) and [mutations](#mutations) from your generated SDK.

# Queries

There are two ways to execute a Data Connect Query using the generated Web SDK:
- Using a Query Reference function, which returns a `QueryRef`
  - The `QueryRef` can be used as an argument to `executeQuery()`, which will execute the Query and return a `QueryPromise`
- Using an action shortcut function, which returns a `QueryPromise`
  - Calling the action shortcut function will execute the Query and return a `QueryPromise`

The following is true for both the action shortcut function and the `QueryRef` function:
- The `QueryPromise` returned will resolve to the result of the Query once it has finished executing
- If the Query accepts arguments, both the action shortcut function and the `QueryRef` function accept a single argument: an object that contains all the required variables (and the optional variables) for the Query
- Both functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.

Below are examples of how to use the `default` connector's generated functions to execute each query. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#using-queries).

## GetMyProfile
You can execute the `GetMyProfile` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getMyProfile(options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, undefined>;

interface GetMyProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<GetMyProfileData, undefined>;
}
export const getMyProfileRef: GetMyProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyProfile(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<GetMyProfileData, undefined>;

interface GetMyProfileRef {
  ...
  (dc: DataConnect): QueryRef<GetMyProfileData, undefined>;
}
export const getMyProfileRef: GetMyProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyProfileRef:
```typescript
const name = getMyProfileRef.operationName;
console.log(name);
```

### Variables
The `GetMyProfile` query has no variables.
### Return Type
Recall that executing the `GetMyProfile` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyProfileData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyProfileData {
  userProfile?: {
    uid: string;
    name: string;
    email: string;
    phone: string;
    photoUrl?: string | null;
    status: string;
    isPlatformAdmin: boolean;
    themeMode: string;
    activeOrganizationId?: UUIDString | null;
    aiProvider: string;
    aiTranscriptionModel: string;
    aiAnalysisModel: string;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & UserProfile_Key;
}
```
### Using `GetMyProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyProfile } from '@resiliencesoft/dataconnect';


// Call the `getMyProfile()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyProfile();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyProfile(dataConnect);

console.log(data.userProfile);

// Or, you can use the `Promise` API.
getMyProfile().then((response) => {
  const data = response.data;
  console.log(data.userProfile);
});
```

### Using `GetMyProfile`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyProfileRef } from '@resiliencesoft/dataconnect';


// Call the `getMyProfileRef()` function to get a reference to the query.
const ref = getMyProfileRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyProfileRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.userProfile);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.userProfile);
});
```

## ListMyMemberships
You can execute the `ListMyMemberships` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listMyMemberships(options?: ExecuteQueryOptions): QueryPromise<ListMyMembershipsData, undefined>;

interface ListMyMembershipsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListMyMembershipsData, undefined>;
}
export const listMyMembershipsRef: ListMyMembershipsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listMyMemberships(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListMyMembershipsData, undefined>;

interface ListMyMembershipsRef {
  ...
  (dc: DataConnect): QueryRef<ListMyMembershipsData, undefined>;
}
export const listMyMembershipsRef: ListMyMembershipsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listMyMembershipsRef:
```typescript
const name = listMyMembershipsRef.operationName;
console.log(name);
```

### Variables
The `ListMyMemberships` query has no variables.
### Return Type
Recall that executing the `ListMyMemberships` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListMyMembershipsData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListMyMembershipsData {
  organizationMembers: ({
    organization: {
      id: UUIDString;
      name: string;
      slug: string;
      plan: string;
      status: string;
      industry: string;
      website: string;
      phone: string;
      address: string;
      description: string;
      ownerUid: string;
      maxMembers: number;
      maxLeads: number;
    } & Organization_Key;
    role: string;
    status: string;
    joinedAt: TimestampString;
  })[];
}
```
### Using `ListMyMemberships`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listMyMemberships } from '@resiliencesoft/dataconnect';


// Call the `listMyMemberships()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listMyMemberships();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listMyMemberships(dataConnect);

console.log(data.organizationMembers);

// Or, you can use the `Promise` API.
listMyMemberships().then((response) => {
  const data = response.data;
  console.log(data.organizationMembers);
});
```

### Using `ListMyMemberships`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listMyMembershipsRef } from '@resiliencesoft/dataconnect';


// Call the `listMyMembershipsRef()` function to get a reference to the query.
const ref = listMyMembershipsRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listMyMembershipsRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.organizationMembers);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.organizationMembers);
});
```

## ListMyPendingInvitations
You can execute the `ListMyPendingInvitations` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listMyPendingInvitations(options?: ExecuteQueryOptions): QueryPromise<ListMyPendingInvitationsData, undefined>;

interface ListMyPendingInvitationsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<ListMyPendingInvitationsData, undefined>;
}
export const listMyPendingInvitationsRef: ListMyPendingInvitationsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listMyPendingInvitations(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<ListMyPendingInvitationsData, undefined>;

interface ListMyPendingInvitationsRef {
  ...
  (dc: DataConnect): QueryRef<ListMyPendingInvitationsData, undefined>;
}
export const listMyPendingInvitationsRef: ListMyPendingInvitationsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listMyPendingInvitationsRef:
```typescript
const name = listMyPendingInvitationsRef.operationName;
console.log(name);
```

### Variables
The `ListMyPendingInvitations` query has no variables.
### Return Type
Recall that executing the `ListMyPendingInvitations` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListMyPendingInvitationsData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListMyPendingInvitationsData {
  invitations: ({
    id: UUIDString;
    organizationId: UUIDString;
    organization: {
      name: string;
    };
    email: string;
    role: string;
    status: string;
    invitedBy?: {
      uid: string;
      name: string;
    } & UserProfile_Key;
    createdAt: TimestampString;
    expiresAt: TimestampString;
  } & Invitation_Key)[];
}
```
### Using `ListMyPendingInvitations`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listMyPendingInvitations } from '@resiliencesoft/dataconnect';


// Call the `listMyPendingInvitations()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listMyPendingInvitations();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listMyPendingInvitations(dataConnect);

console.log(data.invitations);

// Or, you can use the `Promise` API.
listMyPendingInvitations().then((response) => {
  const data = response.data;
  console.log(data.invitations);
});
```

### Using `ListMyPendingInvitations`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listMyPendingInvitationsRef } from '@resiliencesoft/dataconnect';


// Call the `listMyPendingInvitationsRef()` function to get a reference to the query.
const ref = listMyPendingInvitationsRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listMyPendingInvitationsRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.invitations);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.invitations);
});
```

## GetOrganization
You can execute the `GetOrganization` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getOrganization(vars: GetOrganizationVariables, options?: ExecuteQueryOptions): QueryPromise<GetOrganizationData, GetOrganizationVariables>;

interface GetOrganizationRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetOrganizationVariables): QueryRef<GetOrganizationData, GetOrganizationVariables>;
}
export const getOrganizationRef: GetOrganizationRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getOrganization(dc: DataConnect, vars: GetOrganizationVariables, options?: ExecuteQueryOptions): QueryPromise<GetOrganizationData, GetOrganizationVariables>;

interface GetOrganizationRef {
  ...
  (dc: DataConnect, vars: GetOrganizationVariables): QueryRef<GetOrganizationData, GetOrganizationVariables>;
}
export const getOrganizationRef: GetOrganizationRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getOrganizationRef:
```typescript
const name = getOrganizationRef.operationName;
console.log(name);
```

### Variables
The `GetOrganization` query requires an argument of type `GetOrganizationVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetOrganizationVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `GetOrganization` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetOrganizationData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetOrganizationData {
  organization?: {
    id: UUIDString;
    name: string;
    slug: string;
    ownerUid: string;
    owner: {
      uid: string;
      name: string;
      email: string;
    } & UserProfile_Key;
    logoUrl?: string | null;
    plan: string;
    status: string;
    industry: string;
    website: string;
    phone: string;
    address: string;
    description: string;
    maxMembers: number;
    maxLeads: number;
    createdAt: TimestampString;
    updatedByUid?: string | null;
    updatedAt: TimestampString;
    organizationMembers_on_organization: ({
      userUid: string;
    })[];
    organizationRolePermissions_on_organization: ({
      role: string;
      permission: string;
      allowed: boolean;
    })[];
  } & Organization_Key;
}
```
### Using `GetOrganization`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getOrganization, GetOrganizationVariables } from '@resiliencesoft/dataconnect';

// The `GetOrganization` query requires an argument of type `GetOrganizationVariables`:
const getOrganizationVars: GetOrganizationVariables = {
  id: ..., 
};

// Call the `getOrganization()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getOrganization(getOrganizationVars);
// Variables can be defined inline as well.
const { data } = await getOrganization({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getOrganization(dataConnect, getOrganizationVars);

console.log(data.organization);

// Or, you can use the `Promise` API.
getOrganization(getOrganizationVars).then((response) => {
  const data = response.data;
  console.log(data.organization);
});
```

### Using `GetOrganization`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getOrganizationRef, GetOrganizationVariables } from '@resiliencesoft/dataconnect';

// The `GetOrganization` query requires an argument of type `GetOrganizationVariables`:
const getOrganizationVars: GetOrganizationVariables = {
  id: ..., 
};

// Call the `getOrganizationRef()` function to get a reference to the query.
const ref = getOrganizationRef(getOrganizationVars);
// Variables can be defined inline as well.
const ref = getOrganizationRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getOrganizationRef(dataConnect, getOrganizationVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.organization);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.organization);
});
```

## ListOrgMembers
You can execute the `ListOrgMembers` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listOrgMembers(vars: ListOrgMembersVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgMembersData, ListOrgMembersVariables>;

interface ListOrgMembersRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListOrgMembersVariables): QueryRef<ListOrgMembersData, ListOrgMembersVariables>;
}
export const listOrgMembersRef: ListOrgMembersRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listOrgMembers(dc: DataConnect, vars: ListOrgMembersVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgMembersData, ListOrgMembersVariables>;

interface ListOrgMembersRef {
  ...
  (dc: DataConnect, vars: ListOrgMembersVariables): QueryRef<ListOrgMembersData, ListOrgMembersVariables>;
}
export const listOrgMembersRef: ListOrgMembersRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listOrgMembersRef:
```typescript
const name = listOrgMembersRef.operationName;
console.log(name);
```

### Variables
The `ListOrgMembers` query requires an argument of type `ListOrgMembersVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListOrgMembersVariables {
  organizationId: UUIDString;
}
```
### Return Type
Recall that executing the `ListOrgMembers` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListOrgMembersData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListOrgMembersData {
  organizationMembers: ({
    organizationId: UUIDString;
    userUid: string;
    user: {
      name: string;
      email: string;
      photoUrl?: string | null;
    };
    role: string;
    status: string;
    invitedByUid?: string | null;
    joinedAt: TimestampString;
    updatedAt: TimestampString;
  } & OrganizationMember_Key)[];
}
```
### Using `ListOrgMembers`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listOrgMembers, ListOrgMembersVariables } from '@resiliencesoft/dataconnect';

// The `ListOrgMembers` query requires an argument of type `ListOrgMembersVariables`:
const listOrgMembersVars: ListOrgMembersVariables = {
  organizationId: ..., 
};

// Call the `listOrgMembers()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listOrgMembers(listOrgMembersVars);
// Variables can be defined inline as well.
const { data } = await listOrgMembers({ organizationId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listOrgMembers(dataConnect, listOrgMembersVars);

console.log(data.organizationMembers);

// Or, you can use the `Promise` API.
listOrgMembers(listOrgMembersVars).then((response) => {
  const data = response.data;
  console.log(data.organizationMembers);
});
```

### Using `ListOrgMembers`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listOrgMembersRef, ListOrgMembersVariables } from '@resiliencesoft/dataconnect';

// The `ListOrgMembers` query requires an argument of type `ListOrgMembersVariables`:
const listOrgMembersVars: ListOrgMembersVariables = {
  organizationId: ..., 
};

// Call the `listOrgMembersRef()` function to get a reference to the query.
const ref = listOrgMembersRef(listOrgMembersVars);
// Variables can be defined inline as well.
const ref = listOrgMembersRef({ organizationId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listOrgMembersRef(dataConnect, listOrgMembersVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.organizationMembers);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.organizationMembers);
});
```

## ListOrgInvitations
You can execute the `ListOrgInvitations` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listOrgInvitations(vars: ListOrgInvitationsVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgInvitationsData, ListOrgInvitationsVariables>;

interface ListOrgInvitationsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListOrgInvitationsVariables): QueryRef<ListOrgInvitationsData, ListOrgInvitationsVariables>;
}
export const listOrgInvitationsRef: ListOrgInvitationsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listOrgInvitations(dc: DataConnect, vars: ListOrgInvitationsVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgInvitationsData, ListOrgInvitationsVariables>;

interface ListOrgInvitationsRef {
  ...
  (dc: DataConnect, vars: ListOrgInvitationsVariables): QueryRef<ListOrgInvitationsData, ListOrgInvitationsVariables>;
}
export const listOrgInvitationsRef: ListOrgInvitationsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listOrgInvitationsRef:
```typescript
const name = listOrgInvitationsRef.operationName;
console.log(name);
```

### Variables
The `ListOrgInvitations` query requires an argument of type `ListOrgInvitationsVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListOrgInvitationsVariables {
  organizationId: UUIDString;
}
```
### Return Type
Recall that executing the `ListOrgInvitations` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListOrgInvitationsData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListOrgInvitationsData {
  invitations: ({
    id: UUIDString;
    organizationId: UUIDString;
    organization: {
      name: string;
    };
    email: string;
    role: string;
    status: string;
    invitedByUid?: string | null;
    invitedBy?: {
      name: string;
    };
    createdAt: TimestampString;
    expiresAt: TimestampString;
  } & Invitation_Key)[];
}
```
### Using `ListOrgInvitations`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listOrgInvitations, ListOrgInvitationsVariables } from '@resiliencesoft/dataconnect';

// The `ListOrgInvitations` query requires an argument of type `ListOrgInvitationsVariables`:
const listOrgInvitationsVars: ListOrgInvitationsVariables = {
  organizationId: ..., 
};

// Call the `listOrgInvitations()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listOrgInvitations(listOrgInvitationsVars);
// Variables can be defined inline as well.
const { data } = await listOrgInvitations({ organizationId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listOrgInvitations(dataConnect, listOrgInvitationsVars);

console.log(data.invitations);

// Or, you can use the `Promise` API.
listOrgInvitations(listOrgInvitationsVars).then((response) => {
  const data = response.data;
  console.log(data.invitations);
});
```

### Using `ListOrgInvitations`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listOrgInvitationsRef, ListOrgInvitationsVariables } from '@resiliencesoft/dataconnect';

// The `ListOrgInvitations` query requires an argument of type `ListOrgInvitationsVariables`:
const listOrgInvitationsVars: ListOrgInvitationsVariables = {
  organizationId: ..., 
};

// Call the `listOrgInvitationsRef()` function to get a reference to the query.
const ref = listOrgInvitationsRef(listOrgInvitationsVars);
// Variables can be defined inline as well.
const ref = listOrgInvitationsRef({ organizationId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listOrgInvitationsRef(dataConnect, listOrgInvitationsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.invitations);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.invitations);
});
```

## ListLeads
You can execute the `ListLeads` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listLeads(vars: ListLeadsVariables, options?: ExecuteQueryOptions): QueryPromise<ListLeadsData, ListLeadsVariables>;

interface ListLeadsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListLeadsVariables): QueryRef<ListLeadsData, ListLeadsVariables>;
}
export const listLeadsRef: ListLeadsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listLeads(dc: DataConnect, vars: ListLeadsVariables, options?: ExecuteQueryOptions): QueryPromise<ListLeadsData, ListLeadsVariables>;

interface ListLeadsRef {
  ...
  (dc: DataConnect, vars: ListLeadsVariables): QueryRef<ListLeadsData, ListLeadsVariables>;
}
export const listLeadsRef: ListLeadsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listLeadsRef:
```typescript
const name = listLeadsRef.operationName;
console.log(name);
```

### Variables
The `ListLeads` query requires an argument of type `ListLeadsVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListLeadsVariables {
  organizationId: UUIDString;
  archived: boolean;
}
```
### Return Type
Recall that executing the `ListLeads` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListLeadsData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListLeadsData {
  leads: ({
    id: UUIDString;
    organizationId: UUIDString;
    name: string;
    companyName: string;
    contactPerson: string;
    email: string;
    phone: string;
    whatsapp: string;
    source: string;
    status: string;
    priority: string;
    assignedToUid?: string | null;
    assignedTo?: {
      name: string;
    };
    description: string;
    tags: string[];
    archived: boolean;
    lastContactedAt?: TimestampString | null;
    createdByUid?: string | null;
    createdAt: TimestampString;
    updatedByUid?: string | null;
    updatedAt: TimestampString;
  } & Lead_Key)[];
}
```
### Using `ListLeads`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listLeads, ListLeadsVariables } from '@resiliencesoft/dataconnect';

// The `ListLeads` query requires an argument of type `ListLeadsVariables`:
const listLeadsVars: ListLeadsVariables = {
  organizationId: ..., 
  archived: ..., 
};

// Call the `listLeads()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listLeads(listLeadsVars);
// Variables can be defined inline as well.
const { data } = await listLeads({ organizationId: ..., archived: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listLeads(dataConnect, listLeadsVars);

console.log(data.leads);

// Or, you can use the `Promise` API.
listLeads(listLeadsVars).then((response) => {
  const data = response.data;
  console.log(data.leads);
});
```

### Using `ListLeads`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listLeadsRef, ListLeadsVariables } from '@resiliencesoft/dataconnect';

// The `ListLeads` query requires an argument of type `ListLeadsVariables`:
const listLeadsVars: ListLeadsVariables = {
  organizationId: ..., 
  archived: ..., 
};

// Call the `listLeadsRef()` function to get a reference to the query.
const ref = listLeadsRef(listLeadsVars);
// Variables can be defined inline as well.
const ref = listLeadsRef({ organizationId: ..., archived: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listLeadsRef(dataConnect, listLeadsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.leads);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.leads);
});
```

## GetLead
You can execute the `GetLead` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getLead(vars: GetLeadVariables, options?: ExecuteQueryOptions): QueryPromise<GetLeadData, GetLeadVariables>;

interface GetLeadRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetLeadVariables): QueryRef<GetLeadData, GetLeadVariables>;
}
export const getLeadRef: GetLeadRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getLead(dc: DataConnect, vars: GetLeadVariables, options?: ExecuteQueryOptions): QueryPromise<GetLeadData, GetLeadVariables>;

interface GetLeadRef {
  ...
  (dc: DataConnect, vars: GetLeadVariables): QueryRef<GetLeadData, GetLeadVariables>;
}
export const getLeadRef: GetLeadRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getLeadRef:
```typescript
const name = getLeadRef.operationName;
console.log(name);
```

### Variables
The `GetLead` query requires an argument of type `GetLeadVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetLeadVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `GetLead` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetLeadData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetLeadData {
  lead?: {
    id: UUIDString;
    organizationId: UUIDString;
    name: string;
    companyName: string;
    contactPerson: string;
    email: string;
    phone: string;
    whatsapp: string;
    source: string;
    status: string;
    priority: string;
    assignedToUid?: string | null;
    assignedTo?: {
      name: string;
    };
    description: string;
    tags: string[];
    archived: boolean;
    lastContactedAt?: TimestampString | null;
    createdByUid?: string | null;
    createdAt: TimestampString;
    updatedByUid?: string | null;
    updatedAt: TimestampString;
  } & Lead_Key;
}
```
### Using `GetLead`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getLead, GetLeadVariables } from '@resiliencesoft/dataconnect';

// The `GetLead` query requires an argument of type `GetLeadVariables`:
const getLeadVars: GetLeadVariables = {
  id: ..., 
};

// Call the `getLead()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getLead(getLeadVars);
// Variables can be defined inline as well.
const { data } = await getLead({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getLead(dataConnect, getLeadVars);

console.log(data.lead);

// Or, you can use the `Promise` API.
getLead(getLeadVars).then((response) => {
  const data = response.data;
  console.log(data.lead);
});
```

### Using `GetLead`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getLeadRef, GetLeadVariables } from '@resiliencesoft/dataconnect';

// The `GetLead` query requires an argument of type `GetLeadVariables`:
const getLeadVars: GetLeadVariables = {
  id: ..., 
};

// Call the `getLeadRef()` function to get a reference to the query.
const ref = getLeadRef(getLeadVars);
// Variables can be defined inline as well.
const ref = getLeadRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getLeadRef(dataConnect, getLeadVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.lead);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.lead);
});
```

## ListLeadNotes
You can execute the `ListLeadNotes` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listLeadNotes(vars: ListLeadNotesVariables, options?: ExecuteQueryOptions): QueryPromise<ListLeadNotesData, ListLeadNotesVariables>;

interface ListLeadNotesRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListLeadNotesVariables): QueryRef<ListLeadNotesData, ListLeadNotesVariables>;
}
export const listLeadNotesRef: ListLeadNotesRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listLeadNotes(dc: DataConnect, vars: ListLeadNotesVariables, options?: ExecuteQueryOptions): QueryPromise<ListLeadNotesData, ListLeadNotesVariables>;

interface ListLeadNotesRef {
  ...
  (dc: DataConnect, vars: ListLeadNotesVariables): QueryRef<ListLeadNotesData, ListLeadNotesVariables>;
}
export const listLeadNotesRef: ListLeadNotesRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listLeadNotesRef:
```typescript
const name = listLeadNotesRef.operationName;
console.log(name);
```

### Variables
The `ListLeadNotes` query requires an argument of type `ListLeadNotesVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListLeadNotesVariables {
  leadId: UUIDString;
}
```
### Return Type
Recall that executing the `ListLeadNotes` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListLeadNotesData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListLeadNotesData {
  leadNotes: ({
    id: UUIDString;
    organizationId: UUIDString;
    leadId: UUIDString;
    content: string;
    authorUid?: string | null;
    author?: {
      name: string;
    };
    createdAt: TimestampString;
  } & LeadNote_Key)[];
}
```
### Using `ListLeadNotes`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listLeadNotes, ListLeadNotesVariables } from '@resiliencesoft/dataconnect';

// The `ListLeadNotes` query requires an argument of type `ListLeadNotesVariables`:
const listLeadNotesVars: ListLeadNotesVariables = {
  leadId: ..., 
};

// Call the `listLeadNotes()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listLeadNotes(listLeadNotesVars);
// Variables can be defined inline as well.
const { data } = await listLeadNotes({ leadId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listLeadNotes(dataConnect, listLeadNotesVars);

console.log(data.leadNotes);

// Or, you can use the `Promise` API.
listLeadNotes(listLeadNotesVars).then((response) => {
  const data = response.data;
  console.log(data.leadNotes);
});
```

### Using `ListLeadNotes`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listLeadNotesRef, ListLeadNotesVariables } from '@resiliencesoft/dataconnect';

// The `ListLeadNotes` query requires an argument of type `ListLeadNotesVariables`:
const listLeadNotesVars: ListLeadNotesVariables = {
  leadId: ..., 
};

// Call the `listLeadNotesRef()` function to get a reference to the query.
const ref = listLeadNotesRef(listLeadNotesVars);
// Variables can be defined inline as well.
const ref = listLeadNotesRef({ leadId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listLeadNotesRef(dataConnect, listLeadNotesVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.leadNotes);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.leadNotes);
});
```

## ListOrgProjects
You can execute the `ListOrgProjects` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listOrgProjects(vars: ListOrgProjectsVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgProjectsData, ListOrgProjectsVariables>;

interface ListOrgProjectsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListOrgProjectsVariables): QueryRef<ListOrgProjectsData, ListOrgProjectsVariables>;
}
export const listOrgProjectsRef: ListOrgProjectsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listOrgProjects(dc: DataConnect, vars: ListOrgProjectsVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgProjectsData, ListOrgProjectsVariables>;

interface ListOrgProjectsRef {
  ...
  (dc: DataConnect, vars: ListOrgProjectsVariables): QueryRef<ListOrgProjectsData, ListOrgProjectsVariables>;
}
export const listOrgProjectsRef: ListOrgProjectsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listOrgProjectsRef:
```typescript
const name = listOrgProjectsRef.operationName;
console.log(name);
```

### Variables
The `ListOrgProjects` query requires an argument of type `ListOrgProjectsVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListOrgProjectsVariables {
  organizationId: UUIDString;
}
```
### Return Type
Recall that executing the `ListOrgProjects` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListOrgProjectsData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListOrgProjectsData {
  projects: ({
    id: UUIDString;
    organizationId: UUIDString;
    leadId: UUIDString;
    lead: {
      name: string;
    };
    name: string;
    description: string;
    category: string;
    status: string;
    objectives: string;
    scope: string;
    deliverables: string;
    budget?: number | null;
    currency: string;
    timeline: string;
    technologies: string[];
    overview: string;
    overviewVersion: number;
    createdByUid?: string | null;
    createdAt: TimestampString;
    updatedByUid?: string | null;
    updatedAt: TimestampString;
    projectMembers_on_project: ({
      userUid: string;
      roleTag: string;
      user: {
        name: string;
        email: string;
      };
    })[];
  } & Project_Key)[];
}
```
### Using `ListOrgProjects`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listOrgProjects, ListOrgProjectsVariables } from '@resiliencesoft/dataconnect';

// The `ListOrgProjects` query requires an argument of type `ListOrgProjectsVariables`:
const listOrgProjectsVars: ListOrgProjectsVariables = {
  organizationId: ..., 
};

// Call the `listOrgProjects()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listOrgProjects(listOrgProjectsVars);
// Variables can be defined inline as well.
const { data } = await listOrgProjects({ organizationId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listOrgProjects(dataConnect, listOrgProjectsVars);

console.log(data.projects);

// Or, you can use the `Promise` API.
listOrgProjects(listOrgProjectsVars).then((response) => {
  const data = response.data;
  console.log(data.projects);
});
```

### Using `ListOrgProjects`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listOrgProjectsRef, ListOrgProjectsVariables } from '@resiliencesoft/dataconnect';

// The `ListOrgProjects` query requires an argument of type `ListOrgProjectsVariables`:
const listOrgProjectsVars: ListOrgProjectsVariables = {
  organizationId: ..., 
};

// Call the `listOrgProjectsRef()` function to get a reference to the query.
const ref = listOrgProjectsRef(listOrgProjectsVars);
// Variables can be defined inline as well.
const ref = listOrgProjectsRef({ organizationId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listOrgProjectsRef(dataConnect, listOrgProjectsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.projects);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.projects);
});
```

## GetProject
You can execute the `GetProject` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getProject(vars: GetProjectVariables, options?: ExecuteQueryOptions): QueryPromise<GetProjectData, GetProjectVariables>;

interface GetProjectRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetProjectVariables): QueryRef<GetProjectData, GetProjectVariables>;
}
export const getProjectRef: GetProjectRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getProject(dc: DataConnect, vars: GetProjectVariables, options?: ExecuteQueryOptions): QueryPromise<GetProjectData, GetProjectVariables>;

interface GetProjectRef {
  ...
  (dc: DataConnect, vars: GetProjectVariables): QueryRef<GetProjectData, GetProjectVariables>;
}
export const getProjectRef: GetProjectRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getProjectRef:
```typescript
const name = getProjectRef.operationName;
console.log(name);
```

### Variables
The `GetProject` query requires an argument of type `GetProjectVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetProjectVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `GetProject` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetProjectData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetProjectData {
  project?: {
    id: UUIDString;
    organizationId: UUIDString;
    leadId: UUIDString;
    lead: {
      name: string;
    };
    name: string;
    description: string;
    category: string;
    status: string;
    objectives: string;
    scope: string;
    deliverables: string;
    budget?: number | null;
    currency: string;
    timeline: string;
    technologies: string[];
    overview: string;
    overviewVersion: number;
    createdByUid?: string | null;
    createdAt: TimestampString;
    updatedByUid?: string | null;
    updatedAt: TimestampString;
    projectMembers_on_project: ({
      userUid: string;
      roleTag: string;
      user: {
        name: string;
        email: string;
      };
    })[];
  } & Project_Key;
}
```
### Using `GetProject`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getProject, GetProjectVariables } from '@resiliencesoft/dataconnect';

// The `GetProject` query requires an argument of type `GetProjectVariables`:
const getProjectVars: GetProjectVariables = {
  id: ..., 
};

// Call the `getProject()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getProject(getProjectVars);
// Variables can be defined inline as well.
const { data } = await getProject({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getProject(dataConnect, getProjectVars);

console.log(data.project);

// Or, you can use the `Promise` API.
getProject(getProjectVars).then((response) => {
  const data = response.data;
  console.log(data.project);
});
```

### Using `GetProject`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getProjectRef, GetProjectVariables } from '@resiliencesoft/dataconnect';

// The `GetProject` query requires an argument of type `GetProjectVariables`:
const getProjectVars: GetProjectVariables = {
  id: ..., 
};

// Call the `getProjectRef()` function to get a reference to the query.
const ref = getProjectRef(getProjectVars);
// Variables can be defined inline as well.
const ref = getProjectRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getProjectRef(dataConnect, getProjectVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.project);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.project);
});
```

## ListProjectAnalyses
You can execute the `ListProjectAnalyses` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listProjectAnalyses(vars: ListProjectAnalysesVariables, options?: ExecuteQueryOptions): QueryPromise<ListProjectAnalysesData, ListProjectAnalysesVariables>;

interface ListProjectAnalysesRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListProjectAnalysesVariables): QueryRef<ListProjectAnalysesData, ListProjectAnalysesVariables>;
}
export const listProjectAnalysesRef: ListProjectAnalysesRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listProjectAnalyses(dc: DataConnect, vars: ListProjectAnalysesVariables, options?: ExecuteQueryOptions): QueryPromise<ListProjectAnalysesData, ListProjectAnalysesVariables>;

interface ListProjectAnalysesRef {
  ...
  (dc: DataConnect, vars: ListProjectAnalysesVariables): QueryRef<ListProjectAnalysesData, ListProjectAnalysesVariables>;
}
export const listProjectAnalysesRef: ListProjectAnalysesRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listProjectAnalysesRef:
```typescript
const name = listProjectAnalysesRef.operationName;
console.log(name);
```

### Variables
The `ListProjectAnalyses` query requires an argument of type `ListProjectAnalysesVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListProjectAnalysesVariables {
  projectId: UUIDString;
}
```
### Return Type
Recall that executing the `ListProjectAnalyses` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListProjectAnalysesData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListProjectAnalysesData {
  aiAnalyses: ({
    id: UUIDString;
    organizationId: UUIDString;
    leadId?: UUIDString | null;
    projectId?: UUIDString | null;
    meetingId?: UUIDString | null;
    title: string;
    sourceType: string;
    sourceFileName: string;
    language: string;
    provider: string;
    transcriptionModel?: string | null;
    analysisModel: string;
    transcript?: unknown | null;
    analysis: unknown;
    createdByUid?: string | null;
    createdBy?: {
      name: string;
    };
    createdAt: TimestampString;
  } & AiAnalysis_Key)[];
}
```
### Using `ListProjectAnalyses`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listProjectAnalyses, ListProjectAnalysesVariables } from '@resiliencesoft/dataconnect';

// The `ListProjectAnalyses` query requires an argument of type `ListProjectAnalysesVariables`:
const listProjectAnalysesVars: ListProjectAnalysesVariables = {
  projectId: ..., 
};

// Call the `listProjectAnalyses()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listProjectAnalyses(listProjectAnalysesVars);
// Variables can be defined inline as well.
const { data } = await listProjectAnalyses({ projectId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listProjectAnalyses(dataConnect, listProjectAnalysesVars);

console.log(data.aiAnalyses);

// Or, you can use the `Promise` API.
listProjectAnalyses(listProjectAnalysesVars).then((response) => {
  const data = response.data;
  console.log(data.aiAnalyses);
});
```

### Using `ListProjectAnalyses`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listProjectAnalysesRef, ListProjectAnalysesVariables } from '@resiliencesoft/dataconnect';

// The `ListProjectAnalyses` query requires an argument of type `ListProjectAnalysesVariables`:
const listProjectAnalysesVars: ListProjectAnalysesVariables = {
  projectId: ..., 
};

// Call the `listProjectAnalysesRef()` function to get a reference to the query.
const ref = listProjectAnalysesRef(listProjectAnalysesVars);
// Variables can be defined inline as well.
const ref = listProjectAnalysesRef({ projectId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listProjectAnalysesRef(dataConnect, listProjectAnalysesVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.aiAnalyses);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.aiAnalyses);
});
```

## ListOrgMeetings
You can execute the `ListOrgMeetings` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listOrgMeetings(vars: ListOrgMeetingsVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgMeetingsData, ListOrgMeetingsVariables>;

interface ListOrgMeetingsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListOrgMeetingsVariables): QueryRef<ListOrgMeetingsData, ListOrgMeetingsVariables>;
}
export const listOrgMeetingsRef: ListOrgMeetingsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listOrgMeetings(dc: DataConnect, vars: ListOrgMeetingsVariables, options?: ExecuteQueryOptions): QueryPromise<ListOrgMeetingsData, ListOrgMeetingsVariables>;

interface ListOrgMeetingsRef {
  ...
  (dc: DataConnect, vars: ListOrgMeetingsVariables): QueryRef<ListOrgMeetingsData, ListOrgMeetingsVariables>;
}
export const listOrgMeetingsRef: ListOrgMeetingsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listOrgMeetingsRef:
```typescript
const name = listOrgMeetingsRef.operationName;
console.log(name);
```

### Variables
The `ListOrgMeetings` query requires an argument of type `ListOrgMeetingsVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListOrgMeetingsVariables {
  organizationId: UUIDString;
}
```
### Return Type
Recall that executing the `ListOrgMeetings` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListOrgMeetingsData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListOrgMeetingsData {
  meetings: ({
    id: UUIDString;
    organizationId: UUIDString;
    leadId?: UUIDString | null;
    lead?: {
      name: string;
    };
    projectId?: UUIDString | null;
    project?: {
      name: string;
    };
    title: string;
    status: string;
    source: string;
    language: string;
    durationSeconds: number;
    summary: string;
    errorMessage: string;
    audioStoragePath?: string | null;
    audioFileName?: string | null;
    audioMimeType?: string | null;
    audioBytes?: number | null;
    createdByUid?: string | null;
    createdBy?: {
      name: string;
    };
    createdAt: TimestampString;
    updatedByUid?: string | null;
    updatedAt: TimestampString;
    meetingTranscripts_on_meeting: ({
      language: string;
      isPrimary: boolean;
      transcript: unknown;
      provider: string;
      model: string;
    })[];
    aiAnalyses_on_meeting: ({
      id: UUIDString;
      analysis: unknown;
      provider: string;
      transcriptionModel?: string | null;
      analysisModel: string;
    } & AiAnalysis_Key)[];
  } & Meeting_Key)[];
}
```
### Using `ListOrgMeetings`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listOrgMeetings, ListOrgMeetingsVariables } from '@resiliencesoft/dataconnect';

// The `ListOrgMeetings` query requires an argument of type `ListOrgMeetingsVariables`:
const listOrgMeetingsVars: ListOrgMeetingsVariables = {
  organizationId: ..., 
};

// Call the `listOrgMeetings()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listOrgMeetings(listOrgMeetingsVars);
// Variables can be defined inline as well.
const { data } = await listOrgMeetings({ organizationId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listOrgMeetings(dataConnect, listOrgMeetingsVars);

console.log(data.meetings);

// Or, you can use the `Promise` API.
listOrgMeetings(listOrgMeetingsVars).then((response) => {
  const data = response.data;
  console.log(data.meetings);
});
```

### Using `ListOrgMeetings`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listOrgMeetingsRef, ListOrgMeetingsVariables } from '@resiliencesoft/dataconnect';

// The `ListOrgMeetings` query requires an argument of type `ListOrgMeetingsVariables`:
const listOrgMeetingsVars: ListOrgMeetingsVariables = {
  organizationId: ..., 
};

// Call the `listOrgMeetingsRef()` function to get a reference to the query.
const ref = listOrgMeetingsRef(listOrgMeetingsVars);
// Variables can be defined inline as well.
const ref = listOrgMeetingsRef({ organizationId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listOrgMeetingsRef(dataConnect, listOrgMeetingsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.meetings);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.meetings);
});
```

## GetMeeting
You can execute the `GetMeeting` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getMeeting(vars: GetMeetingVariables, options?: ExecuteQueryOptions): QueryPromise<GetMeetingData, GetMeetingVariables>;

interface GetMeetingRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMeetingVariables): QueryRef<GetMeetingData, GetMeetingVariables>;
}
export const getMeetingRef: GetMeetingRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMeeting(dc: DataConnect, vars: GetMeetingVariables, options?: ExecuteQueryOptions): QueryPromise<GetMeetingData, GetMeetingVariables>;

interface GetMeetingRef {
  ...
  (dc: DataConnect, vars: GetMeetingVariables): QueryRef<GetMeetingData, GetMeetingVariables>;
}
export const getMeetingRef: GetMeetingRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMeetingRef:
```typescript
const name = getMeetingRef.operationName;
console.log(name);
```

### Variables
The `GetMeeting` query requires an argument of type `GetMeetingVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMeetingVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `GetMeeting` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMeetingData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMeetingData {
  meeting?: {
    id: UUIDString;
    organizationId: UUIDString;
    leadId?: UUIDString | null;
    lead?: {
      name: string;
    };
    projectId?: UUIDString | null;
    project?: {
      name: string;
    };
    title: string;
    status: string;
    source: string;
    language: string;
    durationSeconds: number;
    summary: string;
    errorMessage: string;
    audioStoragePath?: string | null;
    audioFileName?: string | null;
    audioMimeType?: string | null;
    audioBytes?: number | null;
    createdByUid?: string | null;
    createdBy?: {
      name: string;
    };
    createdAt: TimestampString;
    updatedByUid?: string | null;
    updatedAt: TimestampString;
    meetingTranscripts_on_meeting: ({
      language: string;
      isPrimary: boolean;
      transcript: unknown;
      provider: string;
      model: string;
    })[];
    aiAnalyses_on_meeting: ({
      id: UUIDString;
      analysis: unknown;
      provider: string;
      transcriptionModel?: string | null;
      analysisModel: string;
    } & AiAnalysis_Key)[];
  } & Meeting_Key;
}
```
### Using `GetMeeting`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMeeting, GetMeetingVariables } from '@resiliencesoft/dataconnect';

// The `GetMeeting` query requires an argument of type `GetMeetingVariables`:
const getMeetingVars: GetMeetingVariables = {
  id: ..., 
};

// Call the `getMeeting()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMeeting(getMeetingVars);
// Variables can be defined inline as well.
const { data } = await getMeeting({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMeeting(dataConnect, getMeetingVars);

console.log(data.meeting);

// Or, you can use the `Promise` API.
getMeeting(getMeetingVars).then((response) => {
  const data = response.data;
  console.log(data.meeting);
});
```

### Using `GetMeeting`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMeetingRef, GetMeetingVariables } from '@resiliencesoft/dataconnect';

// The `GetMeeting` query requires an argument of type `GetMeetingVariables`:
const getMeetingVars: GetMeetingVariables = {
  id: ..., 
};

// Call the `getMeetingRef()` function to get a reference to the query.
const ref = getMeetingRef(getMeetingVars);
// Variables can be defined inline as well.
const ref = getMeetingRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMeetingRef(dataConnect, getMeetingVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.meeting);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.meeting);
});
```

## ListActivityLogs
You can execute the `ListActivityLogs` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listActivityLogs(vars: ListActivityLogsVariables, options?: ExecuteQueryOptions): QueryPromise<ListActivityLogsData, ListActivityLogsVariables>;

interface ListActivityLogsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListActivityLogsVariables): QueryRef<ListActivityLogsData, ListActivityLogsVariables>;
}
export const listActivityLogsRef: ListActivityLogsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listActivityLogs(dc: DataConnect, vars: ListActivityLogsVariables, options?: ExecuteQueryOptions): QueryPromise<ListActivityLogsData, ListActivityLogsVariables>;

interface ListActivityLogsRef {
  ...
  (dc: DataConnect, vars: ListActivityLogsVariables): QueryRef<ListActivityLogsData, ListActivityLogsVariables>;
}
export const listActivityLogsRef: ListActivityLogsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listActivityLogsRef:
```typescript
const name = listActivityLogsRef.operationName;
console.log(name);
```

### Variables
The `ListActivityLogs` query requires an argument of type `ListActivityLogsVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListActivityLogsVariables {
  organizationId: UUIDString;
}
```
### Return Type
Recall that executing the `ListActivityLogs` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListActivityLogsData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListActivityLogsData {
  activityLogs: ({
    id: UUIDString;
    organizationId: UUIDString;
    action: string;
    entityType: string;
    entityId?: string | null;
    leadId?: UUIDString | null;
    projectId?: UUIDString | null;
    actorUid?: string | null;
    actor?: {
      name: string;
    };
    summary: string;
    createdAt: TimestampString;
  } & ActivityLog_Key)[];
}
```
### Using `ListActivityLogs`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listActivityLogs, ListActivityLogsVariables } from '@resiliencesoft/dataconnect';

// The `ListActivityLogs` query requires an argument of type `ListActivityLogsVariables`:
const listActivityLogsVars: ListActivityLogsVariables = {
  organizationId: ..., 
};

// Call the `listActivityLogs()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listActivityLogs(listActivityLogsVars);
// Variables can be defined inline as well.
const { data } = await listActivityLogs({ organizationId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listActivityLogs(dataConnect, listActivityLogsVars);

console.log(data.activityLogs);

// Or, you can use the `Promise` API.
listActivityLogs(listActivityLogsVars).then((response) => {
  const data = response.data;
  console.log(data.activityLogs);
});
```

### Using `ListActivityLogs`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listActivityLogsRef, ListActivityLogsVariables } from '@resiliencesoft/dataconnect';

// The `ListActivityLogs` query requires an argument of type `ListActivityLogsVariables`:
const listActivityLogsVars: ListActivityLogsVariables = {
  organizationId: ..., 
};

// Call the `listActivityLogsRef()` function to get a reference to the query.
const ref = listActivityLogsRef(listActivityLogsVars);
// Variables can be defined inline as well.
const ref = listActivityLogsRef({ organizationId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listActivityLogsRef(dataConnect, listActivityLogsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.activityLogs);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.activityLogs);
});
```

## AdminListUserSecretKeys
You can execute the `AdminListUserSecretKeys` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminListUserSecretKeys(vars: AdminListUserSecretKeysVariables, options?: ExecuteQueryOptions): QueryPromise<AdminListUserSecretKeysData, AdminListUserSecretKeysVariables>;

interface AdminListUserSecretKeysRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminListUserSecretKeysVariables): QueryRef<AdminListUserSecretKeysData, AdminListUserSecretKeysVariables>;
}
export const adminListUserSecretKeysRef: AdminListUserSecretKeysRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
adminListUserSecretKeys(dc: DataConnect, vars: AdminListUserSecretKeysVariables, options?: ExecuteQueryOptions): QueryPromise<AdminListUserSecretKeysData, AdminListUserSecretKeysVariables>;

interface AdminListUserSecretKeysRef {
  ...
  (dc: DataConnect, vars: AdminListUserSecretKeysVariables): QueryRef<AdminListUserSecretKeysData, AdminListUserSecretKeysVariables>;
}
export const adminListUserSecretKeysRef: AdminListUserSecretKeysRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminListUserSecretKeysRef:
```typescript
const name = adminListUserSecretKeysRef.operationName;
console.log(name);
```

### Variables
The `AdminListUserSecretKeys` query requires an argument of type `AdminListUserSecretKeysVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminListUserSecretKeysVariables {
  userUid: string;
}
```
### Return Type
Recall that executing the `AdminListUserSecretKeys` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminListUserSecretKeysData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminListUserSecretKeysData {
  userSecretKeys: ({
    provider: string;
    encryptedKey: string;
    iv: string;
    salt: string;
    authTag: string;
    keyVersion: number;
  })[];
}
```
### Using `AdminListUserSecretKeys`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminListUserSecretKeys, AdminListUserSecretKeysVariables } from '@resiliencesoft/dataconnect';

// The `AdminListUserSecretKeys` query requires an argument of type `AdminListUserSecretKeysVariables`:
const adminListUserSecretKeysVars: AdminListUserSecretKeysVariables = {
  userUid: ..., 
};

// Call the `adminListUserSecretKeys()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminListUserSecretKeys(adminListUserSecretKeysVars);
// Variables can be defined inline as well.
const { data } = await adminListUserSecretKeys({ userUid: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminListUserSecretKeys(dataConnect, adminListUserSecretKeysVars);

console.log(data.userSecretKeys);

// Or, you can use the `Promise` API.
adminListUserSecretKeys(adminListUserSecretKeysVars).then((response) => {
  const data = response.data;
  console.log(data.userSecretKeys);
});
```

### Using `AdminListUserSecretKeys`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, adminListUserSecretKeysRef, AdminListUserSecretKeysVariables } from '@resiliencesoft/dataconnect';

// The `AdminListUserSecretKeys` query requires an argument of type `AdminListUserSecretKeysVariables`:
const adminListUserSecretKeysVars: AdminListUserSecretKeysVariables = {
  userUid: ..., 
};

// Call the `adminListUserSecretKeysRef()` function to get a reference to the query.
const ref = adminListUserSecretKeysRef(adminListUserSecretKeysVars);
// Variables can be defined inline as well.
const ref = adminListUserSecretKeysRef({ userUid: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminListUserSecretKeysRef(dataConnect, adminListUserSecretKeysVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.userSecretKeys);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.userSecretKeys);
});
```

## AdminPlatformCounts
You can execute the `AdminPlatformCounts` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminPlatformCounts(options?: ExecuteQueryOptions): QueryPromise<AdminPlatformCountsData, undefined>;

interface AdminPlatformCountsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<AdminPlatformCountsData, undefined>;
}
export const adminPlatformCountsRef: AdminPlatformCountsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
adminPlatformCounts(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<AdminPlatformCountsData, undefined>;

interface AdminPlatformCountsRef {
  ...
  (dc: DataConnect): QueryRef<AdminPlatformCountsData, undefined>;
}
export const adminPlatformCountsRef: AdminPlatformCountsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminPlatformCountsRef:
```typescript
const name = adminPlatformCountsRef.operationName;
console.log(name);
```

### Variables
The `AdminPlatformCounts` query has no variables.
### Return Type
Recall that executing the `AdminPlatformCounts` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminPlatformCountsData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminPlatformCountsData {
  organizations: ({
    _count: number;
  })[];
  activeOrganizations: ({
    _count: number;
  })[];
  suspendedOrganizations: ({
    _count: number;
  })[];
  userProfiles: ({
    _count: number;
  })[];
  leads: ({
    _count: number;
  })[];
  projects: ({
    _count: number;
  })[];
  aiAnalyses: ({
    _count: number;
  })[];
  meetings: ({
    _count: number;
  })[];
  completedMeetings: ({
    _count: number;
  })[];
}
```
### Using `AdminPlatformCounts`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminPlatformCounts } from '@resiliencesoft/dataconnect';


// Call the `adminPlatformCounts()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminPlatformCounts();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminPlatformCounts(dataConnect);

console.log(data.organizations);
console.log(data.activeOrganizations);
console.log(data.suspendedOrganizations);
console.log(data.userProfiles);
console.log(data.leads);
console.log(data.projects);
console.log(data.aiAnalyses);
console.log(data.meetings);
console.log(data.completedMeetings);

// Or, you can use the `Promise` API.
adminPlatformCounts().then((response) => {
  const data = response.data;
  console.log(data.organizations);
  console.log(data.activeOrganizations);
  console.log(data.suspendedOrganizations);
  console.log(data.userProfiles);
  console.log(data.leads);
  console.log(data.projects);
  console.log(data.aiAnalyses);
  console.log(data.meetings);
  console.log(data.completedMeetings);
});
```

### Using `AdminPlatformCounts`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, adminPlatformCountsRef } from '@resiliencesoft/dataconnect';


// Call the `adminPlatformCountsRef()` function to get a reference to the query.
const ref = adminPlatformCountsRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminPlatformCountsRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.organizations);
console.log(data.activeOrganizations);
console.log(data.suspendedOrganizations);
console.log(data.userProfiles);
console.log(data.leads);
console.log(data.projects);
console.log(data.aiAnalyses);
console.log(data.meetings);
console.log(data.completedMeetings);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.organizations);
  console.log(data.activeOrganizations);
  console.log(data.suspendedOrganizations);
  console.log(data.userProfiles);
  console.log(data.leads);
  console.log(data.projects);
  console.log(data.aiAnalyses);
  console.log(data.meetings);
  console.log(data.completedMeetings);
});
```

## AdminGetMeetingJob
You can execute the `AdminGetMeetingJob` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminGetMeetingJob(vars: AdminGetMeetingJobVariables, options?: ExecuteQueryOptions): QueryPromise<AdminGetMeetingJobData, AdminGetMeetingJobVariables>;

interface AdminGetMeetingJobRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminGetMeetingJobVariables): QueryRef<AdminGetMeetingJobData, AdminGetMeetingJobVariables>;
}
export const adminGetMeetingJobRef: AdminGetMeetingJobRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
adminGetMeetingJob(dc: DataConnect, vars: AdminGetMeetingJobVariables, options?: ExecuteQueryOptions): QueryPromise<AdminGetMeetingJobData, AdminGetMeetingJobVariables>;

interface AdminGetMeetingJobRef {
  ...
  (dc: DataConnect, vars: AdminGetMeetingJobVariables): QueryRef<AdminGetMeetingJobData, AdminGetMeetingJobVariables>;
}
export const adminGetMeetingJobRef: AdminGetMeetingJobRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminGetMeetingJobRef:
```typescript
const name = adminGetMeetingJobRef.operationName;
console.log(name);
```

### Variables
The `AdminGetMeetingJob` query requires an argument of type `AdminGetMeetingJobVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminGetMeetingJobVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `AdminGetMeetingJob` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminGetMeetingJobData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminGetMeetingJobData {
  meetingProcessingJob?: {
    id: UUIDString;
    organizationId: UUIDString;
    meetingId: UUIDString;
    idempotencyKey: string;
    status: string;
    attempts: number;
    errorMessage: string;
    triggeredByUid?: string | null;
    startedAt?: TimestampString | null;
    completedAt?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & MeetingProcessingJob_Key;
}
```
### Using `AdminGetMeetingJob`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminGetMeetingJob, AdminGetMeetingJobVariables } from '@resiliencesoft/dataconnect';

// The `AdminGetMeetingJob` query requires an argument of type `AdminGetMeetingJobVariables`:
const adminGetMeetingJobVars: AdminGetMeetingJobVariables = {
  id: ..., 
};

// Call the `adminGetMeetingJob()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminGetMeetingJob(adminGetMeetingJobVars);
// Variables can be defined inline as well.
const { data } = await adminGetMeetingJob({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminGetMeetingJob(dataConnect, adminGetMeetingJobVars);

console.log(data.meetingProcessingJob);

// Or, you can use the `Promise` API.
adminGetMeetingJob(adminGetMeetingJobVars).then((response) => {
  const data = response.data;
  console.log(data.meetingProcessingJob);
});
```

### Using `AdminGetMeetingJob`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, adminGetMeetingJobRef, AdminGetMeetingJobVariables } from '@resiliencesoft/dataconnect';

// The `AdminGetMeetingJob` query requires an argument of type `AdminGetMeetingJobVariables`:
const adminGetMeetingJobVars: AdminGetMeetingJobVariables = {
  id: ..., 
};

// Call the `adminGetMeetingJobRef()` function to get a reference to the query.
const ref = adminGetMeetingJobRef(adminGetMeetingJobVars);
// Variables can be defined inline as well.
const ref = adminGetMeetingJobRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminGetMeetingJobRef(dataConnect, adminGetMeetingJobVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.meetingProcessingJob);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.meetingProcessingJob);
});
```

## ListProjectPlans
You can execute the `ListProjectPlans` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listProjectPlans(vars: ListProjectPlansVariables, options?: ExecuteQueryOptions): QueryPromise<ListProjectPlansData, ListProjectPlansVariables>;

interface ListProjectPlansRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListProjectPlansVariables): QueryRef<ListProjectPlansData, ListProjectPlansVariables>;
}
export const listProjectPlansRef: ListProjectPlansRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listProjectPlans(dc: DataConnect, vars: ListProjectPlansVariables, options?: ExecuteQueryOptions): QueryPromise<ListProjectPlansData, ListProjectPlansVariables>;

interface ListProjectPlansRef {
  ...
  (dc: DataConnect, vars: ListProjectPlansVariables): QueryRef<ListProjectPlansData, ListProjectPlansVariables>;
}
export const listProjectPlansRef: ListProjectPlansRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listProjectPlansRef:
```typescript
const name = listProjectPlansRef.operationName;
console.log(name);
```

### Variables
The `ListProjectPlans` query requires an argument of type `ListProjectPlansVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListProjectPlansVariables {
  projectId: UUIDString;
}
```
### Return Type
Recall that executing the `ListProjectPlans` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListProjectPlansData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListProjectPlansData {
  projectPlans: ({
    id: UUIDString;
    organizationId: UUIDString;
    projectId: UUIDString;
    version: number;
    title: string;
    summary: string;
    status: string;
    provider: string;
    model: string;
    generatedBy: string;
    parentPlanId?: UUIDString | null;
    lastSentAt?: TimestampString | null;
    createdByUid?: string | null;
    createdBy?: {
      name: string;
    };
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & ProjectPlan_Key)[];
}
```
### Using `ListProjectPlans`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listProjectPlans, ListProjectPlansVariables } from '@resiliencesoft/dataconnect';

// The `ListProjectPlans` query requires an argument of type `ListProjectPlansVariables`:
const listProjectPlansVars: ListProjectPlansVariables = {
  projectId: ..., 
};

// Call the `listProjectPlans()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listProjectPlans(listProjectPlansVars);
// Variables can be defined inline as well.
const { data } = await listProjectPlans({ projectId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listProjectPlans(dataConnect, listProjectPlansVars);

console.log(data.projectPlans);

// Or, you can use the `Promise` API.
listProjectPlans(listProjectPlansVars).then((response) => {
  const data = response.data;
  console.log(data.projectPlans);
});
```

### Using `ListProjectPlans`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listProjectPlansRef, ListProjectPlansVariables } from '@resiliencesoft/dataconnect';

// The `ListProjectPlans` query requires an argument of type `ListProjectPlansVariables`:
const listProjectPlansVars: ListProjectPlansVariables = {
  projectId: ..., 
};

// Call the `listProjectPlansRef()` function to get a reference to the query.
const ref = listProjectPlansRef(listProjectPlansVars);
// Variables can be defined inline as well.
const ref = listProjectPlansRef({ projectId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listProjectPlansRef(dataConnect, listProjectPlansVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.projectPlans);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.projectPlans);
});
```

## GetProjectPlan
You can execute the `GetProjectPlan` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getProjectPlan(vars: GetProjectPlanVariables, options?: ExecuteQueryOptions): QueryPromise<GetProjectPlanData, GetProjectPlanVariables>;

interface GetProjectPlanRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetProjectPlanVariables): QueryRef<GetProjectPlanData, GetProjectPlanVariables>;
}
export const getProjectPlanRef: GetProjectPlanRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getProjectPlan(dc: DataConnect, vars: GetProjectPlanVariables, options?: ExecuteQueryOptions): QueryPromise<GetProjectPlanData, GetProjectPlanVariables>;

interface GetProjectPlanRef {
  ...
  (dc: DataConnect, vars: GetProjectPlanVariables): QueryRef<GetProjectPlanData, GetProjectPlanVariables>;
}
export const getProjectPlanRef: GetProjectPlanRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getProjectPlanRef:
```typescript
const name = getProjectPlanRef.operationName;
console.log(name);
```

### Variables
The `GetProjectPlan` query requires an argument of type `GetProjectPlanVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetProjectPlanVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `GetProjectPlan` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetProjectPlanData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetProjectPlanData {
  projectPlan?: {
    id: UUIDString;
    organizationId: UUIDString;
    projectId: UUIDString;
    version: number;
    title: string;
    summary: string;
    status: string;
    plan: unknown;
    instructions: string;
    provider: string;
    model: string;
    generatedBy: string;
    parentPlanId?: UUIDString | null;
    lastSentAt?: TimestampString | null;
    createdByUid?: string | null;
    createdBy?: {
      name: string;
    };
    createdAt: TimestampString;
    updatedByUid?: string | null;
    updatedAt: TimestampString;
    projectPlanMeetings_on_plan: ({
      meetingId: UUIDString;
    })[];
    projectPlanAnalyses_on_plan: ({
      analysisId: UUIDString;
    })[];
  } & ProjectPlan_Key;
}
```
### Using `GetProjectPlan`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getProjectPlan, GetProjectPlanVariables } from '@resiliencesoft/dataconnect';

// The `GetProjectPlan` query requires an argument of type `GetProjectPlanVariables`:
const getProjectPlanVars: GetProjectPlanVariables = {
  id: ..., 
};

// Call the `getProjectPlan()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getProjectPlan(getProjectPlanVars);
// Variables can be defined inline as well.
const { data } = await getProjectPlan({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getProjectPlan(dataConnect, getProjectPlanVars);

console.log(data.projectPlan);

// Or, you can use the `Promise` API.
getProjectPlan(getProjectPlanVars).then((response) => {
  const data = response.data;
  console.log(data.projectPlan);
});
```

### Using `GetProjectPlan`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getProjectPlanRef, GetProjectPlanVariables } from '@resiliencesoft/dataconnect';

// The `GetProjectPlan` query requires an argument of type `GetProjectPlanVariables`:
const getProjectPlanVars: GetProjectPlanVariables = {
  id: ..., 
};

// Call the `getProjectPlanRef()` function to get a reference to the query.
const ref = getProjectPlanRef(getProjectPlanVars);
// Variables can be defined inline as well.
const ref = getProjectPlanRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getProjectPlanRef(dataConnect, getProjectPlanVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.projectPlan);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.projectPlan);
});
```

## ListMyNotifications
You can execute the `ListMyNotifications` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listMyNotifications(vars: ListMyNotificationsVariables, options?: ExecuteQueryOptions): QueryPromise<ListMyNotificationsData, ListMyNotificationsVariables>;

interface ListMyNotificationsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListMyNotificationsVariables): QueryRef<ListMyNotificationsData, ListMyNotificationsVariables>;
}
export const listMyNotificationsRef: ListMyNotificationsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listMyNotifications(dc: DataConnect, vars: ListMyNotificationsVariables, options?: ExecuteQueryOptions): QueryPromise<ListMyNotificationsData, ListMyNotificationsVariables>;

interface ListMyNotificationsRef {
  ...
  (dc: DataConnect, vars: ListMyNotificationsVariables): QueryRef<ListMyNotificationsData, ListMyNotificationsVariables>;
}
export const listMyNotificationsRef: ListMyNotificationsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listMyNotificationsRef:
```typescript
const name = listMyNotificationsRef.operationName;
console.log(name);
```

### Variables
The `ListMyNotifications` query requires an argument of type `ListMyNotificationsVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListMyNotificationsVariables {
  organizationId: UUIDString;
  recipientUid: string;
}
```
### Return Type
Recall that executing the `ListMyNotifications` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListMyNotificationsData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListMyNotificationsData {
  notificationMessages: ({
    id: UUIDString;
    projectId?: UUIDString | null;
    entityType: string;
    entityId: string;
    subject: string;
    body: string;
    channel: string;
    deliveryStatus: string;
    senderUid?: string | null;
    sender?: {
      name: string;
    };
    recipient: {
      email: string;
    };
    readAt?: TimestampString | null;
    createdAt: TimestampString;
  } & NotificationMessage_Key)[];
}
```
### Using `ListMyNotifications`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listMyNotifications, ListMyNotificationsVariables } from '@resiliencesoft/dataconnect';

// The `ListMyNotifications` query requires an argument of type `ListMyNotificationsVariables`:
const listMyNotificationsVars: ListMyNotificationsVariables = {
  organizationId: ..., 
  recipientUid: ..., 
};

// Call the `listMyNotifications()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listMyNotifications(listMyNotificationsVars);
// Variables can be defined inline as well.
const { data } = await listMyNotifications({ organizationId: ..., recipientUid: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listMyNotifications(dataConnect, listMyNotificationsVars);

console.log(data.notificationMessages);

// Or, you can use the `Promise` API.
listMyNotifications(listMyNotificationsVars).then((response) => {
  const data = response.data;
  console.log(data.notificationMessages);
});
```

### Using `ListMyNotifications`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listMyNotificationsRef, ListMyNotificationsVariables } from '@resiliencesoft/dataconnect';

// The `ListMyNotifications` query requires an argument of type `ListMyNotificationsVariables`:
const listMyNotificationsVars: ListMyNotificationsVariables = {
  organizationId: ..., 
  recipientUid: ..., 
};

// Call the `listMyNotificationsRef()` function to get a reference to the query.
const ref = listMyNotificationsRef(listMyNotificationsVars);
// Variables can be defined inline as well.
const ref = listMyNotificationsRef({ organizationId: ..., recipientUid: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listMyNotificationsRef(dataConnect, listMyNotificationsVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.notificationMessages);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.notificationMessages);
});
```

# Mutations

There are two ways to execute a Data Connect Mutation using the generated Web SDK:
- Using a Mutation Reference function, which returns a `MutationRef`
  - The `MutationRef` can be used as an argument to `executeMutation()`, which will execute the Mutation and return a `MutationPromise`
- Using an action shortcut function, which returns a `MutationPromise`
  - Calling the action shortcut function will execute the Mutation and return a `MutationPromise`

The following is true for both the action shortcut function and the `MutationRef` function:
- The `MutationPromise` returned will resolve to the result of the Mutation once it has finished executing
- If the Mutation accepts arguments, both the action shortcut function and the `MutationRef` function accept a single argument: an object that contains all the required variables (and the optional variables) for the Mutation
- Both functions can be called with or without passing in a `DataConnect` instance as an argument. If no `DataConnect` argument is passed in, then the generated SDK will call `getDataConnect(connectorConfig)` behind the scenes for you.

Below are examples of how to use the `default` connector's generated functions to execute each mutation. You can also follow the examples from the [Data Connect documentation](https://firebase.google.com/docs/data-connect/web-sdk#using-mutations).

## AdminUpsertUserProfile
You can execute the `AdminUpsertUserProfile` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminUpsertUserProfile(vars: AdminUpsertUserProfileVariables): MutationPromise<AdminUpsertUserProfileData, AdminUpsertUserProfileVariables>;

interface AdminUpsertUserProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertUserProfileVariables): MutationRef<AdminUpsertUserProfileData, AdminUpsertUserProfileVariables>;
}
export const adminUpsertUserProfileRef: AdminUpsertUserProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminUpsertUserProfile(dc: DataConnect, vars: AdminUpsertUserProfileVariables): MutationPromise<AdminUpsertUserProfileData, AdminUpsertUserProfileVariables>;

interface AdminUpsertUserProfileRef {
  ...
  (dc: DataConnect, vars: AdminUpsertUserProfileVariables): MutationRef<AdminUpsertUserProfileData, AdminUpsertUserProfileVariables>;
}
export const adminUpsertUserProfileRef: AdminUpsertUserProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminUpsertUserProfileRef:
```typescript
const name = adminUpsertUserProfileRef.operationName;
console.log(name);
```

### Variables
The `AdminUpsertUserProfile` mutation requires an argument of type `AdminUpsertUserProfileVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminUpsertUserProfileVariables {
  uid: string;
  name: string;
  email: string;
  phone: string;
  status: string;
}
```
### Return Type
Recall that executing the `AdminUpsertUserProfile` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminUpsertUserProfileData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminUpsertUserProfileData {
  userProfile_upsert: UserProfile_Key;
}
```
### Using `AdminUpsertUserProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminUpsertUserProfile, AdminUpsertUserProfileVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertUserProfile` mutation requires an argument of type `AdminUpsertUserProfileVariables`:
const adminUpsertUserProfileVars: AdminUpsertUserProfileVariables = {
  uid: ..., 
  name: ..., 
  email: ..., 
  phone: ..., 
  status: ..., 
};

// Call the `adminUpsertUserProfile()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpsertUserProfile(adminUpsertUserProfileVars);
// Variables can be defined inline as well.
const { data } = await adminUpsertUserProfile({ uid: ..., name: ..., email: ..., phone: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminUpsertUserProfile(dataConnect, adminUpsertUserProfileVars);

console.log(data.userProfile_upsert);

// Or, you can use the `Promise` API.
adminUpsertUserProfile(adminUpsertUserProfileVars).then((response) => {
  const data = response.data;
  console.log(data.userProfile_upsert);
});
```

### Using `AdminUpsertUserProfile`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminUpsertUserProfileRef, AdminUpsertUserProfileVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertUserProfile` mutation requires an argument of type `AdminUpsertUserProfileVariables`:
const adminUpsertUserProfileVars: AdminUpsertUserProfileVariables = {
  uid: ..., 
  name: ..., 
  email: ..., 
  phone: ..., 
  status: ..., 
};

// Call the `adminUpsertUserProfileRef()` function to get a reference to the mutation.
const ref = adminUpsertUserProfileRef(adminUpsertUserProfileVars);
// Variables can be defined inline as well.
const ref = adminUpsertUserProfileRef({ uid: ..., name: ..., email: ..., phone: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminUpsertUserProfileRef(dataConnect, adminUpsertUserProfileVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userProfile_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userProfile_upsert);
});
```

## UpdateMyPreferences
You can execute the `UpdateMyPreferences` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateMyPreferences(vars?: UpdateMyPreferencesVariables): MutationPromise<UpdateMyPreferencesData, UpdateMyPreferencesVariables>;

interface UpdateMyPreferencesRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars?: UpdateMyPreferencesVariables): MutationRef<UpdateMyPreferencesData, UpdateMyPreferencesVariables>;
}
export const updateMyPreferencesRef: UpdateMyPreferencesRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateMyPreferences(dc: DataConnect, vars?: UpdateMyPreferencesVariables): MutationPromise<UpdateMyPreferencesData, UpdateMyPreferencesVariables>;

interface UpdateMyPreferencesRef {
  ...
  (dc: DataConnect, vars?: UpdateMyPreferencesVariables): MutationRef<UpdateMyPreferencesData, UpdateMyPreferencesVariables>;
}
export const updateMyPreferencesRef: UpdateMyPreferencesRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateMyPreferencesRef:
```typescript
const name = updateMyPreferencesRef.operationName;
console.log(name);
```

### Variables
The `UpdateMyPreferences` mutation has an optional argument of type `UpdateMyPreferencesVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateMyPreferencesVariables {
  themeMode?: string | null;
  activeOrganizationId?: UUIDString | null;
  aiProvider?: string | null;
  aiTranscriptionModel?: string | null;
  aiAnalysisModel?: string | null;
}
```
### Return Type
Recall that executing the `UpdateMyPreferences` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateMyPreferencesData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateMyPreferencesData {
  userProfile_update?: UserProfile_Key | null;
}
```
### Using `UpdateMyPreferences`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateMyPreferences, UpdateMyPreferencesVariables } from '@resiliencesoft/dataconnect';

// The `UpdateMyPreferences` mutation has an optional argument of type `UpdateMyPreferencesVariables`:
const updateMyPreferencesVars: UpdateMyPreferencesVariables = {
  themeMode: ..., // optional
  activeOrganizationId: ..., // optional
  aiProvider: ..., // optional
  aiTranscriptionModel: ..., // optional
  aiAnalysisModel: ..., // optional
};

// Call the `updateMyPreferences()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMyPreferences(updateMyPreferencesVars);
// Variables can be defined inline as well.
const { data } = await updateMyPreferences({ themeMode: ..., activeOrganizationId: ..., aiProvider: ..., aiTranscriptionModel: ..., aiAnalysisModel: ..., });
// Since all variables are optional for this mutation, you can omit the `UpdateMyPreferencesVariables` argument.
const { data } = await updateMyPreferences();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateMyPreferences(dataConnect, updateMyPreferencesVars);

console.log(data.userProfile_update);

// Or, you can use the `Promise` API.
updateMyPreferences(updateMyPreferencesVars).then((response) => {
  const data = response.data;
  console.log(data.userProfile_update);
});
```

### Using `UpdateMyPreferences`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateMyPreferencesRef, UpdateMyPreferencesVariables } from '@resiliencesoft/dataconnect';

// The `UpdateMyPreferences` mutation has an optional argument of type `UpdateMyPreferencesVariables`:
const updateMyPreferencesVars: UpdateMyPreferencesVariables = {
  themeMode: ..., // optional
  activeOrganizationId: ..., // optional
  aiProvider: ..., // optional
  aiTranscriptionModel: ..., // optional
  aiAnalysisModel: ..., // optional
};

// Call the `updateMyPreferencesRef()` function to get a reference to the mutation.
const ref = updateMyPreferencesRef(updateMyPreferencesVars);
// Variables can be defined inline as well.
const ref = updateMyPreferencesRef({ themeMode: ..., activeOrganizationId: ..., aiProvider: ..., aiTranscriptionModel: ..., aiAnalysisModel: ..., });
// Since all variables are optional for this mutation, you can omit the `UpdateMyPreferencesVariables` argument.
const ref = updateMyPreferencesRef();

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateMyPreferencesRef(dataConnect, updateMyPreferencesVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userProfile_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userProfile_update);
});
```

## AdminUpsertUserSecretKey
You can execute the `AdminUpsertUserSecretKey` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminUpsertUserSecretKey(vars: AdminUpsertUserSecretKeyVariables): MutationPromise<AdminUpsertUserSecretKeyData, AdminUpsertUserSecretKeyVariables>;

interface AdminUpsertUserSecretKeyRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertUserSecretKeyVariables): MutationRef<AdminUpsertUserSecretKeyData, AdminUpsertUserSecretKeyVariables>;
}
export const adminUpsertUserSecretKeyRef: AdminUpsertUserSecretKeyRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminUpsertUserSecretKey(dc: DataConnect, vars: AdminUpsertUserSecretKeyVariables): MutationPromise<AdminUpsertUserSecretKeyData, AdminUpsertUserSecretKeyVariables>;

interface AdminUpsertUserSecretKeyRef {
  ...
  (dc: DataConnect, vars: AdminUpsertUserSecretKeyVariables): MutationRef<AdminUpsertUserSecretKeyData, AdminUpsertUserSecretKeyVariables>;
}
export const adminUpsertUserSecretKeyRef: AdminUpsertUserSecretKeyRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminUpsertUserSecretKeyRef:
```typescript
const name = adminUpsertUserSecretKeyRef.operationName;
console.log(name);
```

### Variables
The `AdminUpsertUserSecretKey` mutation requires an argument of type `AdminUpsertUserSecretKeyVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminUpsertUserSecretKeyVariables {
  userUid: string;
  provider: string;
  encryptedKey: string;
  iv: string;
  salt: string;
  authTag: string;
  keyVersion: number;
}
```
### Return Type
Recall that executing the `AdminUpsertUserSecretKey` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminUpsertUserSecretKeyData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminUpsertUserSecretKeyData {
  userSecretKey_upsert: UserSecretKey_Key;
}
```
### Using `AdminUpsertUserSecretKey`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminUpsertUserSecretKey, AdminUpsertUserSecretKeyVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertUserSecretKey` mutation requires an argument of type `AdminUpsertUserSecretKeyVariables`:
const adminUpsertUserSecretKeyVars: AdminUpsertUserSecretKeyVariables = {
  userUid: ..., 
  provider: ..., 
  encryptedKey: ..., 
  iv: ..., 
  salt: ..., 
  authTag: ..., 
  keyVersion: ..., 
};

// Call the `adminUpsertUserSecretKey()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpsertUserSecretKey(adminUpsertUserSecretKeyVars);
// Variables can be defined inline as well.
const { data } = await adminUpsertUserSecretKey({ userUid: ..., provider: ..., encryptedKey: ..., iv: ..., salt: ..., authTag: ..., keyVersion: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminUpsertUserSecretKey(dataConnect, adminUpsertUserSecretKeyVars);

console.log(data.userSecretKey_upsert);

// Or, you can use the `Promise` API.
adminUpsertUserSecretKey(adminUpsertUserSecretKeyVars).then((response) => {
  const data = response.data;
  console.log(data.userSecretKey_upsert);
});
```

### Using `AdminUpsertUserSecretKey`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminUpsertUserSecretKeyRef, AdminUpsertUserSecretKeyVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertUserSecretKey` mutation requires an argument of type `AdminUpsertUserSecretKeyVariables`:
const adminUpsertUserSecretKeyVars: AdminUpsertUserSecretKeyVariables = {
  userUid: ..., 
  provider: ..., 
  encryptedKey: ..., 
  iv: ..., 
  salt: ..., 
  authTag: ..., 
  keyVersion: ..., 
};

// Call the `adminUpsertUserSecretKeyRef()` function to get a reference to the mutation.
const ref = adminUpsertUserSecretKeyRef(adminUpsertUserSecretKeyVars);
// Variables can be defined inline as well.
const ref = adminUpsertUserSecretKeyRef({ userUid: ..., provider: ..., encryptedKey: ..., iv: ..., salt: ..., authTag: ..., keyVersion: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminUpsertUserSecretKeyRef(dataConnect, adminUpsertUserSecretKeyVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userSecretKey_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userSecretKey_upsert);
});
```

## AdminDeleteUserSecretKey
You can execute the `AdminDeleteUserSecretKey` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminDeleteUserSecretKey(vars: AdminDeleteUserSecretKeyVariables): MutationPromise<AdminDeleteUserSecretKeyData, AdminDeleteUserSecretKeyVariables>;

interface AdminDeleteUserSecretKeyRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminDeleteUserSecretKeyVariables): MutationRef<AdminDeleteUserSecretKeyData, AdminDeleteUserSecretKeyVariables>;
}
export const adminDeleteUserSecretKeyRef: AdminDeleteUserSecretKeyRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminDeleteUserSecretKey(dc: DataConnect, vars: AdminDeleteUserSecretKeyVariables): MutationPromise<AdminDeleteUserSecretKeyData, AdminDeleteUserSecretKeyVariables>;

interface AdminDeleteUserSecretKeyRef {
  ...
  (dc: DataConnect, vars: AdminDeleteUserSecretKeyVariables): MutationRef<AdminDeleteUserSecretKeyData, AdminDeleteUserSecretKeyVariables>;
}
export const adminDeleteUserSecretKeyRef: AdminDeleteUserSecretKeyRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminDeleteUserSecretKeyRef:
```typescript
const name = adminDeleteUserSecretKeyRef.operationName;
console.log(name);
```

### Variables
The `AdminDeleteUserSecretKey` mutation requires an argument of type `AdminDeleteUserSecretKeyVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminDeleteUserSecretKeyVariables {
  userUid: string;
  provider: string;
}
```
### Return Type
Recall that executing the `AdminDeleteUserSecretKey` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminDeleteUserSecretKeyData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminDeleteUserSecretKeyData {
  userSecretKey_delete?: UserSecretKey_Key | null;
}
```
### Using `AdminDeleteUserSecretKey`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminDeleteUserSecretKey, AdminDeleteUserSecretKeyVariables } from '@resiliencesoft/dataconnect';

// The `AdminDeleteUserSecretKey` mutation requires an argument of type `AdminDeleteUserSecretKeyVariables`:
const adminDeleteUserSecretKeyVars: AdminDeleteUserSecretKeyVariables = {
  userUid: ..., 
  provider: ..., 
};

// Call the `adminDeleteUserSecretKey()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminDeleteUserSecretKey(adminDeleteUserSecretKeyVars);
// Variables can be defined inline as well.
const { data } = await adminDeleteUserSecretKey({ userUid: ..., provider: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminDeleteUserSecretKey(dataConnect, adminDeleteUserSecretKeyVars);

console.log(data.userSecretKey_delete);

// Or, you can use the `Promise` API.
adminDeleteUserSecretKey(adminDeleteUserSecretKeyVars).then((response) => {
  const data = response.data;
  console.log(data.userSecretKey_delete);
});
```

### Using `AdminDeleteUserSecretKey`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminDeleteUserSecretKeyRef, AdminDeleteUserSecretKeyVariables } from '@resiliencesoft/dataconnect';

// The `AdminDeleteUserSecretKey` mutation requires an argument of type `AdminDeleteUserSecretKeyVariables`:
const adminDeleteUserSecretKeyVars: AdminDeleteUserSecretKeyVariables = {
  userUid: ..., 
  provider: ..., 
};

// Call the `adminDeleteUserSecretKeyRef()` function to get a reference to the mutation.
const ref = adminDeleteUserSecretKeyRef(adminDeleteUserSecretKeyVars);
// Variables can be defined inline as well.
const ref = adminDeleteUserSecretKeyRef({ userUid: ..., provider: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminDeleteUserSecretKeyRef(dataConnect, adminDeleteUserSecretKeyVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userSecretKey_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userSecretKey_delete);
});
```

## AdminSetPlatformAdmin
You can execute the `AdminSetPlatformAdmin` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminSetPlatformAdmin(vars: AdminSetPlatformAdminVariables): MutationPromise<AdminSetPlatformAdminData, AdminSetPlatformAdminVariables>;

interface AdminSetPlatformAdminRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminSetPlatformAdminVariables): MutationRef<AdminSetPlatformAdminData, AdminSetPlatformAdminVariables>;
}
export const adminSetPlatformAdminRef: AdminSetPlatformAdminRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminSetPlatformAdmin(dc: DataConnect, vars: AdminSetPlatformAdminVariables): MutationPromise<AdminSetPlatformAdminData, AdminSetPlatformAdminVariables>;

interface AdminSetPlatformAdminRef {
  ...
  (dc: DataConnect, vars: AdminSetPlatformAdminVariables): MutationRef<AdminSetPlatformAdminData, AdminSetPlatformAdminVariables>;
}
export const adminSetPlatformAdminRef: AdminSetPlatformAdminRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminSetPlatformAdminRef:
```typescript
const name = adminSetPlatformAdminRef.operationName;
console.log(name);
```

### Variables
The `AdminSetPlatformAdmin` mutation requires an argument of type `AdminSetPlatformAdminVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminSetPlatformAdminVariables {
  uid: string;
  isPlatformAdmin: boolean;
}
```
### Return Type
Recall that executing the `AdminSetPlatformAdmin` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminSetPlatformAdminData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminSetPlatformAdminData {
  userProfile_update?: UserProfile_Key | null;
}
```
### Using `AdminSetPlatformAdmin`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminSetPlatformAdmin, AdminSetPlatformAdminVariables } from '@resiliencesoft/dataconnect';

// The `AdminSetPlatformAdmin` mutation requires an argument of type `AdminSetPlatformAdminVariables`:
const adminSetPlatformAdminVars: AdminSetPlatformAdminVariables = {
  uid: ..., 
  isPlatformAdmin: ..., 
};

// Call the `adminSetPlatformAdmin()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminSetPlatformAdmin(adminSetPlatformAdminVars);
// Variables can be defined inline as well.
const { data } = await adminSetPlatformAdmin({ uid: ..., isPlatformAdmin: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminSetPlatformAdmin(dataConnect, adminSetPlatformAdminVars);

console.log(data.userProfile_update);

// Or, you can use the `Promise` API.
adminSetPlatformAdmin(adminSetPlatformAdminVars).then((response) => {
  const data = response.data;
  console.log(data.userProfile_update);
});
```

### Using `AdminSetPlatformAdmin`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminSetPlatformAdminRef, AdminSetPlatformAdminVariables } from '@resiliencesoft/dataconnect';

// The `AdminSetPlatformAdmin` mutation requires an argument of type `AdminSetPlatformAdminVariables`:
const adminSetPlatformAdminVars: AdminSetPlatformAdminVariables = {
  uid: ..., 
  isPlatformAdmin: ..., 
};

// Call the `adminSetPlatformAdminRef()` function to get a reference to the mutation.
const ref = adminSetPlatformAdminRef(adminSetPlatformAdminVars);
// Variables can be defined inline as well.
const ref = adminSetPlatformAdminRef({ uid: ..., isPlatformAdmin: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminSetPlatformAdminRef(dataConnect, adminSetPlatformAdminVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.userProfile_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.userProfile_update);
});
```

## AdminCreateOrganization
You can execute the `AdminCreateOrganization` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminCreateOrganization(vars: AdminCreateOrganizationVariables): MutationPromise<AdminCreateOrganizationData, AdminCreateOrganizationVariables>;

interface AdminCreateOrganizationRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminCreateOrganizationVariables): MutationRef<AdminCreateOrganizationData, AdminCreateOrganizationVariables>;
}
export const adminCreateOrganizationRef: AdminCreateOrganizationRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminCreateOrganization(dc: DataConnect, vars: AdminCreateOrganizationVariables): MutationPromise<AdminCreateOrganizationData, AdminCreateOrganizationVariables>;

interface AdminCreateOrganizationRef {
  ...
  (dc: DataConnect, vars: AdminCreateOrganizationVariables): MutationRef<AdminCreateOrganizationData, AdminCreateOrganizationVariables>;
}
export const adminCreateOrganizationRef: AdminCreateOrganizationRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminCreateOrganizationRef:
```typescript
const name = adminCreateOrganizationRef.operationName;
console.log(name);
```

### Variables
The `AdminCreateOrganization` mutation requires an argument of type `AdminCreateOrganizationVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminCreateOrganizationVariables {
  name: string;
  slug: string;
  ownerUid: string;
  plan: string;
  status: string;
  industry: string;
  website: string;
  phone: string;
  address: string;
  description: string;
  maxMembers: number;
  maxLeads: number;
  updatedByUid?: string | null;
}
```
### Return Type
Recall that executing the `AdminCreateOrganization` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminCreateOrganizationData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminCreateOrganizationData {
  organization_insert: Organization_Key;
}
```
### Using `AdminCreateOrganization`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminCreateOrganization, AdminCreateOrganizationVariables } from '@resiliencesoft/dataconnect';

// The `AdminCreateOrganization` mutation requires an argument of type `AdminCreateOrganizationVariables`:
const adminCreateOrganizationVars: AdminCreateOrganizationVariables = {
  name: ..., 
  slug: ..., 
  ownerUid: ..., 
  plan: ..., 
  status: ..., 
  industry: ..., 
  website: ..., 
  phone: ..., 
  address: ..., 
  description: ..., 
  maxMembers: ..., 
  maxLeads: ..., 
  updatedByUid: ..., // optional
};

// Call the `adminCreateOrganization()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminCreateOrganization(adminCreateOrganizationVars);
// Variables can be defined inline as well.
const { data } = await adminCreateOrganization({ name: ..., slug: ..., ownerUid: ..., plan: ..., status: ..., industry: ..., website: ..., phone: ..., address: ..., description: ..., maxMembers: ..., maxLeads: ..., updatedByUid: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminCreateOrganization(dataConnect, adminCreateOrganizationVars);

console.log(data.organization_insert);

// Or, you can use the `Promise` API.
adminCreateOrganization(adminCreateOrganizationVars).then((response) => {
  const data = response.data;
  console.log(data.organization_insert);
});
```

### Using `AdminCreateOrganization`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminCreateOrganizationRef, AdminCreateOrganizationVariables } from '@resiliencesoft/dataconnect';

// The `AdminCreateOrganization` mutation requires an argument of type `AdminCreateOrganizationVariables`:
const adminCreateOrganizationVars: AdminCreateOrganizationVariables = {
  name: ..., 
  slug: ..., 
  ownerUid: ..., 
  plan: ..., 
  status: ..., 
  industry: ..., 
  website: ..., 
  phone: ..., 
  address: ..., 
  description: ..., 
  maxMembers: ..., 
  maxLeads: ..., 
  updatedByUid: ..., // optional
};

// Call the `adminCreateOrganizationRef()` function to get a reference to the mutation.
const ref = adminCreateOrganizationRef(adminCreateOrganizationVars);
// Variables can be defined inline as well.
const ref = adminCreateOrganizationRef({ name: ..., slug: ..., ownerUid: ..., plan: ..., status: ..., industry: ..., website: ..., phone: ..., address: ..., description: ..., maxMembers: ..., maxLeads: ..., updatedByUid: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminCreateOrganizationRef(dataConnect, adminCreateOrganizationVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.organization_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.organization_insert);
});
```

## AdminUpsertMember
You can execute the `AdminUpsertMember` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminUpsertMember(vars: AdminUpsertMemberVariables): MutationPromise<AdminUpsertMemberData, AdminUpsertMemberVariables>;

interface AdminUpsertMemberRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertMemberVariables): MutationRef<AdminUpsertMemberData, AdminUpsertMemberVariables>;
}
export const adminUpsertMemberRef: AdminUpsertMemberRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminUpsertMember(dc: DataConnect, vars: AdminUpsertMemberVariables): MutationPromise<AdminUpsertMemberData, AdminUpsertMemberVariables>;

interface AdminUpsertMemberRef {
  ...
  (dc: DataConnect, vars: AdminUpsertMemberVariables): MutationRef<AdminUpsertMemberData, AdminUpsertMemberVariables>;
}
export const adminUpsertMemberRef: AdminUpsertMemberRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminUpsertMemberRef:
```typescript
const name = adminUpsertMemberRef.operationName;
console.log(name);
```

### Variables
The `AdminUpsertMember` mutation requires an argument of type `AdminUpsertMemberVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminUpsertMemberVariables {
  organizationId: UUIDString;
  userUid: string;
  role: string;
  status: string;
  invitedByUid?: string | null;
}
```
### Return Type
Recall that executing the `AdminUpsertMember` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminUpsertMemberData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminUpsertMemberData {
  organizationMember_upsert: OrganizationMember_Key;
}
```
### Using `AdminUpsertMember`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminUpsertMember, AdminUpsertMemberVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertMember` mutation requires an argument of type `AdminUpsertMemberVariables`:
const adminUpsertMemberVars: AdminUpsertMemberVariables = {
  organizationId: ..., 
  userUid: ..., 
  role: ..., 
  status: ..., 
  invitedByUid: ..., // optional
};

// Call the `adminUpsertMember()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpsertMember(adminUpsertMemberVars);
// Variables can be defined inline as well.
const { data } = await adminUpsertMember({ organizationId: ..., userUid: ..., role: ..., status: ..., invitedByUid: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminUpsertMember(dataConnect, adminUpsertMemberVars);

console.log(data.organizationMember_upsert);

// Or, you can use the `Promise` API.
adminUpsertMember(adminUpsertMemberVars).then((response) => {
  const data = response.data;
  console.log(data.organizationMember_upsert);
});
```

### Using `AdminUpsertMember`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminUpsertMemberRef, AdminUpsertMemberVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertMember` mutation requires an argument of type `AdminUpsertMemberVariables`:
const adminUpsertMemberVars: AdminUpsertMemberVariables = {
  organizationId: ..., 
  userUid: ..., 
  role: ..., 
  status: ..., 
  invitedByUid: ..., // optional
};

// Call the `adminUpsertMemberRef()` function to get a reference to the mutation.
const ref = adminUpsertMemberRef(adminUpsertMemberVars);
// Variables can be defined inline as well.
const ref = adminUpsertMemberRef({ organizationId: ..., userUid: ..., role: ..., status: ..., invitedByUid: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminUpsertMemberRef(dataConnect, adminUpsertMemberVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.organizationMember_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.organizationMember_upsert);
});
```

## AdminDeleteMember
You can execute the `AdminDeleteMember` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminDeleteMember(vars: AdminDeleteMemberVariables): MutationPromise<AdminDeleteMemberData, AdminDeleteMemberVariables>;

interface AdminDeleteMemberRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminDeleteMemberVariables): MutationRef<AdminDeleteMemberData, AdminDeleteMemberVariables>;
}
export const adminDeleteMemberRef: AdminDeleteMemberRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminDeleteMember(dc: DataConnect, vars: AdminDeleteMemberVariables): MutationPromise<AdminDeleteMemberData, AdminDeleteMemberVariables>;

interface AdminDeleteMemberRef {
  ...
  (dc: DataConnect, vars: AdminDeleteMemberVariables): MutationRef<AdminDeleteMemberData, AdminDeleteMemberVariables>;
}
export const adminDeleteMemberRef: AdminDeleteMemberRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminDeleteMemberRef:
```typescript
const name = adminDeleteMemberRef.operationName;
console.log(name);
```

### Variables
The `AdminDeleteMember` mutation requires an argument of type `AdminDeleteMemberVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminDeleteMemberVariables {
  organizationId: UUIDString;
  userUid: string;
}
```
### Return Type
Recall that executing the `AdminDeleteMember` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminDeleteMemberData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminDeleteMemberData {
  organizationMember_delete?: OrganizationMember_Key | null;
}
```
### Using `AdminDeleteMember`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminDeleteMember, AdminDeleteMemberVariables } from '@resiliencesoft/dataconnect';

// The `AdminDeleteMember` mutation requires an argument of type `AdminDeleteMemberVariables`:
const adminDeleteMemberVars: AdminDeleteMemberVariables = {
  organizationId: ..., 
  userUid: ..., 
};

// Call the `adminDeleteMember()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminDeleteMember(adminDeleteMemberVars);
// Variables can be defined inline as well.
const { data } = await adminDeleteMember({ organizationId: ..., userUid: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminDeleteMember(dataConnect, adminDeleteMemberVars);

console.log(data.organizationMember_delete);

// Or, you can use the `Promise` API.
adminDeleteMember(adminDeleteMemberVars).then((response) => {
  const data = response.data;
  console.log(data.organizationMember_delete);
});
```

### Using `AdminDeleteMember`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminDeleteMemberRef, AdminDeleteMemberVariables } from '@resiliencesoft/dataconnect';

// The `AdminDeleteMember` mutation requires an argument of type `AdminDeleteMemberVariables`:
const adminDeleteMemberVars: AdminDeleteMemberVariables = {
  organizationId: ..., 
  userUid: ..., 
};

// Call the `adminDeleteMemberRef()` function to get a reference to the mutation.
const ref = adminDeleteMemberRef(adminDeleteMemberVars);
// Variables can be defined inline as well.
const ref = adminDeleteMemberRef({ organizationId: ..., userUid: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminDeleteMemberRef(dataConnect, adminDeleteMemberVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.organizationMember_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.organizationMember_delete);
});
```

## AdminUpsertRolePermission
You can execute the `AdminUpsertRolePermission` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminUpsertRolePermission(vars: AdminUpsertRolePermissionVariables): MutationPromise<AdminUpsertRolePermissionData, AdminUpsertRolePermissionVariables>;

interface AdminUpsertRolePermissionRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertRolePermissionVariables): MutationRef<AdminUpsertRolePermissionData, AdminUpsertRolePermissionVariables>;
}
export const adminUpsertRolePermissionRef: AdminUpsertRolePermissionRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminUpsertRolePermission(dc: DataConnect, vars: AdminUpsertRolePermissionVariables): MutationPromise<AdminUpsertRolePermissionData, AdminUpsertRolePermissionVariables>;

interface AdminUpsertRolePermissionRef {
  ...
  (dc: DataConnect, vars: AdminUpsertRolePermissionVariables): MutationRef<AdminUpsertRolePermissionData, AdminUpsertRolePermissionVariables>;
}
export const adminUpsertRolePermissionRef: AdminUpsertRolePermissionRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminUpsertRolePermissionRef:
```typescript
const name = adminUpsertRolePermissionRef.operationName;
console.log(name);
```

### Variables
The `AdminUpsertRolePermission` mutation requires an argument of type `AdminUpsertRolePermissionVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminUpsertRolePermissionVariables {
  organizationId: UUIDString;
  role: string;
  permission: string;
  allowed: boolean;
  updatedByUid?: string | null;
}
```
### Return Type
Recall that executing the `AdminUpsertRolePermission` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminUpsertRolePermissionData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminUpsertRolePermissionData {
  organizationRolePermission_upsert: OrganizationRolePermission_Key;
}
```
### Using `AdminUpsertRolePermission`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminUpsertRolePermission, AdminUpsertRolePermissionVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertRolePermission` mutation requires an argument of type `AdminUpsertRolePermissionVariables`:
const adminUpsertRolePermissionVars: AdminUpsertRolePermissionVariables = {
  organizationId: ..., 
  role: ..., 
  permission: ..., 
  allowed: ..., 
  updatedByUid: ..., // optional
};

// Call the `adminUpsertRolePermission()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpsertRolePermission(adminUpsertRolePermissionVars);
// Variables can be defined inline as well.
const { data } = await adminUpsertRolePermission({ organizationId: ..., role: ..., permission: ..., allowed: ..., updatedByUid: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminUpsertRolePermission(dataConnect, adminUpsertRolePermissionVars);

console.log(data.organizationRolePermission_upsert);

// Or, you can use the `Promise` API.
adminUpsertRolePermission(adminUpsertRolePermissionVars).then((response) => {
  const data = response.data;
  console.log(data.organizationRolePermission_upsert);
});
```

### Using `AdminUpsertRolePermission`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminUpsertRolePermissionRef, AdminUpsertRolePermissionVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertRolePermission` mutation requires an argument of type `AdminUpsertRolePermissionVariables`:
const adminUpsertRolePermissionVars: AdminUpsertRolePermissionVariables = {
  organizationId: ..., 
  role: ..., 
  permission: ..., 
  allowed: ..., 
  updatedByUid: ..., // optional
};

// Call the `adminUpsertRolePermissionRef()` function to get a reference to the mutation.
const ref = adminUpsertRolePermissionRef(adminUpsertRolePermissionVars);
// Variables can be defined inline as well.
const ref = adminUpsertRolePermissionRef({ organizationId: ..., role: ..., permission: ..., allowed: ..., updatedByUid: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminUpsertRolePermissionRef(dataConnect, adminUpsertRolePermissionVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.organizationRolePermission_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.organizationRolePermission_upsert);
});
```

## AdminUpsertMemberPermission
You can execute the `AdminUpsertMemberPermission` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminUpsertMemberPermission(vars: AdminUpsertMemberPermissionVariables): MutationPromise<AdminUpsertMemberPermissionData, AdminUpsertMemberPermissionVariables>;

interface AdminUpsertMemberPermissionRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertMemberPermissionVariables): MutationRef<AdminUpsertMemberPermissionData, AdminUpsertMemberPermissionVariables>;
}
export const adminUpsertMemberPermissionRef: AdminUpsertMemberPermissionRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminUpsertMemberPermission(dc: DataConnect, vars: AdminUpsertMemberPermissionVariables): MutationPromise<AdminUpsertMemberPermissionData, AdminUpsertMemberPermissionVariables>;

interface AdminUpsertMemberPermissionRef {
  ...
  (dc: DataConnect, vars: AdminUpsertMemberPermissionVariables): MutationRef<AdminUpsertMemberPermissionData, AdminUpsertMemberPermissionVariables>;
}
export const adminUpsertMemberPermissionRef: AdminUpsertMemberPermissionRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminUpsertMemberPermissionRef:
```typescript
const name = adminUpsertMemberPermissionRef.operationName;
console.log(name);
```

### Variables
The `AdminUpsertMemberPermission` mutation requires an argument of type `AdminUpsertMemberPermissionVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminUpsertMemberPermissionVariables {
  organizationId: UUIDString;
  userUid: string;
  permission: string;
  allowed: boolean;
}
```
### Return Type
Recall that executing the `AdminUpsertMemberPermission` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminUpsertMemberPermissionData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminUpsertMemberPermissionData {
  organizationMemberPermission_upsert: OrganizationMemberPermission_Key;
}
```
### Using `AdminUpsertMemberPermission`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminUpsertMemberPermission, AdminUpsertMemberPermissionVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertMemberPermission` mutation requires an argument of type `AdminUpsertMemberPermissionVariables`:
const adminUpsertMemberPermissionVars: AdminUpsertMemberPermissionVariables = {
  organizationId: ..., 
  userUid: ..., 
  permission: ..., 
  allowed: ..., 
};

// Call the `adminUpsertMemberPermission()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpsertMemberPermission(adminUpsertMemberPermissionVars);
// Variables can be defined inline as well.
const { data } = await adminUpsertMemberPermission({ organizationId: ..., userUid: ..., permission: ..., allowed: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminUpsertMemberPermission(dataConnect, adminUpsertMemberPermissionVars);

console.log(data.organizationMemberPermission_upsert);

// Or, you can use the `Promise` API.
adminUpsertMemberPermission(adminUpsertMemberPermissionVars).then((response) => {
  const data = response.data;
  console.log(data.organizationMemberPermission_upsert);
});
```

### Using `AdminUpsertMemberPermission`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminUpsertMemberPermissionRef, AdminUpsertMemberPermissionVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertMemberPermission` mutation requires an argument of type `AdminUpsertMemberPermissionVariables`:
const adminUpsertMemberPermissionVars: AdminUpsertMemberPermissionVariables = {
  organizationId: ..., 
  userUid: ..., 
  permission: ..., 
  allowed: ..., 
};

// Call the `adminUpsertMemberPermissionRef()` function to get a reference to the mutation.
const ref = adminUpsertMemberPermissionRef(adminUpsertMemberPermissionVars);
// Variables can be defined inline as well.
const ref = adminUpsertMemberPermissionRef({ organizationId: ..., userUid: ..., permission: ..., allowed: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminUpsertMemberPermissionRef(dataConnect, adminUpsertMemberPermissionVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.organizationMemberPermission_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.organizationMemberPermission_upsert);
});
```

## AdminUpsertProjectMember
You can execute the `AdminUpsertProjectMember` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminUpsertProjectMember(vars: AdminUpsertProjectMemberVariables): MutationPromise<AdminUpsertProjectMemberData, AdminUpsertProjectMemberVariables>;

interface AdminUpsertProjectMemberRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertProjectMemberVariables): MutationRef<AdminUpsertProjectMemberData, AdminUpsertProjectMemberVariables>;
}
export const adminUpsertProjectMemberRef: AdminUpsertProjectMemberRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminUpsertProjectMember(dc: DataConnect, vars: AdminUpsertProjectMemberVariables): MutationPromise<AdminUpsertProjectMemberData, AdminUpsertProjectMemberVariables>;

interface AdminUpsertProjectMemberRef {
  ...
  (dc: DataConnect, vars: AdminUpsertProjectMemberVariables): MutationRef<AdminUpsertProjectMemberData, AdminUpsertProjectMemberVariables>;
}
export const adminUpsertProjectMemberRef: AdminUpsertProjectMemberRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminUpsertProjectMemberRef:
```typescript
const name = adminUpsertProjectMemberRef.operationName;
console.log(name);
```

### Variables
The `AdminUpsertProjectMember` mutation requires an argument of type `AdminUpsertProjectMemberVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminUpsertProjectMemberVariables {
  projectId: UUIDString;
  organizationId: UUIDString;
  userUid: string;
  roleTag: string;
}
```
### Return Type
Recall that executing the `AdminUpsertProjectMember` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminUpsertProjectMemberData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminUpsertProjectMemberData {
  projectMember_upsert: ProjectMember_Key;
}
```
### Using `AdminUpsertProjectMember`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminUpsertProjectMember, AdminUpsertProjectMemberVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertProjectMember` mutation requires an argument of type `AdminUpsertProjectMemberVariables`:
const adminUpsertProjectMemberVars: AdminUpsertProjectMemberVariables = {
  projectId: ..., 
  organizationId: ..., 
  userUid: ..., 
  roleTag: ..., 
};

// Call the `adminUpsertProjectMember()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpsertProjectMember(adminUpsertProjectMemberVars);
// Variables can be defined inline as well.
const { data } = await adminUpsertProjectMember({ projectId: ..., organizationId: ..., userUid: ..., roleTag: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminUpsertProjectMember(dataConnect, adminUpsertProjectMemberVars);

console.log(data.projectMember_upsert);

// Or, you can use the `Promise` API.
adminUpsertProjectMember(adminUpsertProjectMemberVars).then((response) => {
  const data = response.data;
  console.log(data.projectMember_upsert);
});
```

### Using `AdminUpsertProjectMember`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminUpsertProjectMemberRef, AdminUpsertProjectMemberVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertProjectMember` mutation requires an argument of type `AdminUpsertProjectMemberVariables`:
const adminUpsertProjectMemberVars: AdminUpsertProjectMemberVariables = {
  projectId: ..., 
  organizationId: ..., 
  userUid: ..., 
  roleTag: ..., 
};

// Call the `adminUpsertProjectMemberRef()` function to get a reference to the mutation.
const ref = adminUpsertProjectMemberRef(adminUpsertProjectMemberVars);
// Variables can be defined inline as well.
const ref = adminUpsertProjectMemberRef({ projectId: ..., organizationId: ..., userUid: ..., roleTag: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminUpsertProjectMemberRef(dataConnect, adminUpsertProjectMemberVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.projectMember_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.projectMember_upsert);
});
```

## AdminInsertActivityLog
You can execute the `AdminInsertActivityLog` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminInsertActivityLog(vars: AdminInsertActivityLogVariables): MutationPromise<AdminInsertActivityLogData, AdminInsertActivityLogVariables>;

interface AdminInsertActivityLogRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminInsertActivityLogVariables): MutationRef<AdminInsertActivityLogData, AdminInsertActivityLogVariables>;
}
export const adminInsertActivityLogRef: AdminInsertActivityLogRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminInsertActivityLog(dc: DataConnect, vars: AdminInsertActivityLogVariables): MutationPromise<AdminInsertActivityLogData, AdminInsertActivityLogVariables>;

interface AdminInsertActivityLogRef {
  ...
  (dc: DataConnect, vars: AdminInsertActivityLogVariables): MutationRef<AdminInsertActivityLogData, AdminInsertActivityLogVariables>;
}
export const adminInsertActivityLogRef: AdminInsertActivityLogRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminInsertActivityLogRef:
```typescript
const name = adminInsertActivityLogRef.operationName;
console.log(name);
```

### Variables
The `AdminInsertActivityLog` mutation requires an argument of type `AdminInsertActivityLogVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminInsertActivityLogVariables {
  organizationId: UUIDString;
  action: string;
  entityType: string;
  entityId?: string | null;
  leadId?: UUIDString | null;
  projectId?: UUIDString | null;
  actorUid?: string | null;
  summary: string;
}
```
### Return Type
Recall that executing the `AdminInsertActivityLog` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminInsertActivityLogData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminInsertActivityLogData {
  activityLog_insert: ActivityLog_Key;
}
```
### Using `AdminInsertActivityLog`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminInsertActivityLog, AdminInsertActivityLogVariables } from '@resiliencesoft/dataconnect';

// The `AdminInsertActivityLog` mutation requires an argument of type `AdminInsertActivityLogVariables`:
const adminInsertActivityLogVars: AdminInsertActivityLogVariables = {
  organizationId: ..., 
  action: ..., 
  entityType: ..., 
  entityId: ..., // optional
  leadId: ..., // optional
  projectId: ..., // optional
  actorUid: ..., // optional
  summary: ..., 
};

// Call the `adminInsertActivityLog()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminInsertActivityLog(adminInsertActivityLogVars);
// Variables can be defined inline as well.
const { data } = await adminInsertActivityLog({ organizationId: ..., action: ..., entityType: ..., entityId: ..., leadId: ..., projectId: ..., actorUid: ..., summary: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminInsertActivityLog(dataConnect, adminInsertActivityLogVars);

console.log(data.activityLog_insert);

// Or, you can use the `Promise` API.
adminInsertActivityLog(adminInsertActivityLogVars).then((response) => {
  const data = response.data;
  console.log(data.activityLog_insert);
});
```

### Using `AdminInsertActivityLog`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminInsertActivityLogRef, AdminInsertActivityLogVariables } from '@resiliencesoft/dataconnect';

// The `AdminInsertActivityLog` mutation requires an argument of type `AdminInsertActivityLogVariables`:
const adminInsertActivityLogVars: AdminInsertActivityLogVariables = {
  organizationId: ..., 
  action: ..., 
  entityType: ..., 
  entityId: ..., // optional
  leadId: ..., // optional
  projectId: ..., // optional
  actorUid: ..., // optional
  summary: ..., 
};

// Call the `adminInsertActivityLogRef()` function to get a reference to the mutation.
const ref = adminInsertActivityLogRef(adminInsertActivityLogVars);
// Variables can be defined inline as well.
const ref = adminInsertActivityLogRef({ organizationId: ..., action: ..., entityType: ..., entityId: ..., leadId: ..., projectId: ..., actorUid: ..., summary: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminInsertActivityLogRef(dataConnect, adminInsertActivityLogVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.activityLog_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.activityLog_insert);
});
```

