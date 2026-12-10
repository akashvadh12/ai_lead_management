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
  - [*GetMyOrgMember*](#getmyorgmember)
  - [*ListOrgMembers*](#listorgmembers)
  - [*ListOrgInvitations*](#listorginvitations)
  - [*ListLeads*](#listleads)
  - [*GetLead*](#getlead)
  - [*ListLeadNotes*](#listleadnotes)
  - [*ListOrgProjects*](#listorgprojects)
  - [*ListLeadProjects*](#listleadprojects)
  - [*GetProject*](#getproject)
  - [*ListProjectAnalyses*](#listprojectanalyses)
  - [*ListOrgMeetings*](#listorgmeetings)
  - [*GetMeeting*](#getmeeting)
  - [*ListActivityLogs*](#listactivitylogs)
  - [*AdminListUserSecretKeys*](#adminlistusersecretkeys)
  - [*AdminPlatformSnapshot*](#adminplatformsnapshot)
  - [*AdminPlatformCounts*](#adminplatformcounts)
  - [*AdminListOrganizationsPage*](#adminlistorganizationspage)
  - [*AdminListMeetingsPage*](#adminlistmeetingspage)
  - [*AdminGetMeetingJob*](#admingetmeetingjob)
  - [*AdminFindMeetingJobByKey*](#adminfindmeetingjobbykey)
  - [*ListProjectPlans*](#listprojectplans)
  - [*GetProjectPlan*](#getprojectplan)
  - [*ListMyNotifications*](#listmynotifications)
- [**Mutations**](#mutations)
  - [*UpsertMyProfile*](#upsertmyprofile)
  - [*UpdateMyPreferences*](#updatemypreferences)
  - [*UpdateOrganizationProfile*](#updateorganizationprofile)
  - [*CreateLead*](#createlead)
  - [*UpdateLead*](#updatelead)
  - [*AddLeadNote*](#addleadnote)
  - [*DeleteLeadNote*](#deleteleadnote)
  - [*CreateProject*](#createproject)
  - [*UpdateProject*](#updateproject)
  - [*CreateAiAnalysis*](#createaianalysis)
  - [*DeleteAiAnalysis*](#deleteaianalysis)
  - [*CreateMeeting*](#createmeeting)
  - [*UpdateMeeting*](#updatemeeting)
  - [*DeleteMeeting*](#deletemeeting)
  - [*AdminUpsertUserSecretKey*](#adminupsertusersecretkey)
  - [*AdminDeleteUserSecretKey*](#admindeleteusersecretkey)
  - [*AdminUpsertUserProfile*](#adminupsertuserprofile)
  - [*AdminUpsertPlatformAdmin*](#adminupsertplatformadmin)
  - [*AdminCreateOrganization*](#admincreateorganization)
  - [*AdminUpdateOrganization*](#adminupdateorganization)
  - [*AdminUpsertMember*](#adminupsertmember)
  - [*AdminDeleteMember*](#admindeletemember)
  - [*AdminUpsertInvitation*](#adminupsertinvitation)
  - [*AdminUpdateInvitationStatus*](#adminupdateinvitationstatus)
  - [*AdminInsertActivityLog*](#admininsertactivitylog)
  - [*AdminDeleteLeadCascade*](#admindeleteleadcascade)
  - [*AdminDeleteProjectCascade*](#admindeleteprojectcascade)
  - [*AdminInsertMeetingJob*](#admininsertmeetingjob)
  - [*AdminUpdateMeetingJob*](#adminupdatemeetingjob)
  - [*AdminUpsertRolePermission*](#adminupsertrolepermission)
  - [*AdminUpsertMemberPermission*](#adminupsertmemberpermission)
  - [*AdminUpsertProjectMember*](#adminupsertprojectmember)
  - [*CreateProjectPlan*](#createprojectplan)
  - [*UpdateProjectPlanStatus*](#updateprojectplanstatus)
  - [*CreateNotificationMessage*](#createnotificationmessage)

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
    themeMode: string;
    activeOrganizationId?: string | null;
    aiProvider: string;
    aiBaseUrl: string;
    aiTranscriptionModel: string;
    aiAnalysisModel: string;
    aiSpeechModel: string;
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
      ownerId: string;
      maxMembers: number;
      maxLeads: number;
      memberCount: number;
      rolePermissionsJson: string;
    } & Organization_Key;
    role: string;
    permissionsJson: string;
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
    id: string;
    organizationId: UUIDString;
    organizationName: string;
    email: string;
    role: string;
    status: string;
    invitedByName: string;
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
    ownerId: string;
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
    memberCount: number;
    rolePermissionsJson: string;
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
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

## GetMyOrgMember
You can execute the `GetMyOrgMember` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
getMyOrgMember(vars: GetMyOrgMemberVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyOrgMemberData, GetMyOrgMemberVariables>;

interface GetMyOrgMemberRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: GetMyOrgMemberVariables): QueryRef<GetMyOrgMemberData, GetMyOrgMemberVariables>;
}
export const getMyOrgMemberRef: GetMyOrgMemberRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
getMyOrgMember(dc: DataConnect, vars: GetMyOrgMemberVariables, options?: ExecuteQueryOptions): QueryPromise<GetMyOrgMemberData, GetMyOrgMemberVariables>;

interface GetMyOrgMemberRef {
  ...
  (dc: DataConnect, vars: GetMyOrgMemberVariables): QueryRef<GetMyOrgMemberData, GetMyOrgMemberVariables>;
}
export const getMyOrgMemberRef: GetMyOrgMemberRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the getMyOrgMemberRef:
```typescript
const name = getMyOrgMemberRef.operationName;
console.log(name);
```

### Variables
The `GetMyOrgMember` query requires an argument of type `GetMyOrgMemberVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface GetMyOrgMemberVariables {
  organizationId: UUIDString;
}
```
### Return Type
Recall that executing the `GetMyOrgMember` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `GetMyOrgMemberData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface GetMyOrgMemberData {
  organizationMember?: {
    organizationId: UUIDString;
    userUid: string;
    name: string;
    email: string;
    role: string;
    permissionsJson: string;
    status: string;
    invitedBy?: string | null;
    joinedAt: TimestampString;
    updatedAt: TimestampString;
  } & OrganizationMember_Key;
}
```
### Using `GetMyOrgMember`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, getMyOrgMember, GetMyOrgMemberVariables } from '@resiliencesoft/dataconnect';

// The `GetMyOrgMember` query requires an argument of type `GetMyOrgMemberVariables`:
const getMyOrgMemberVars: GetMyOrgMemberVariables = {
  organizationId: ..., 
};

// Call the `getMyOrgMember()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await getMyOrgMember(getMyOrgMemberVars);
// Variables can be defined inline as well.
const { data } = await getMyOrgMember({ organizationId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await getMyOrgMember(dataConnect, getMyOrgMemberVars);

console.log(data.organizationMember);

// Or, you can use the `Promise` API.
getMyOrgMember(getMyOrgMemberVars).then((response) => {
  const data = response.data;
  console.log(data.organizationMember);
});
```

### Using `GetMyOrgMember`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, getMyOrgMemberRef, GetMyOrgMemberVariables } from '@resiliencesoft/dataconnect';

// The `GetMyOrgMember` query requires an argument of type `GetMyOrgMemberVariables`:
const getMyOrgMemberVars: GetMyOrgMemberVariables = {
  organizationId: ..., 
};

// Call the `getMyOrgMemberRef()` function to get a reference to the query.
const ref = getMyOrgMemberRef(getMyOrgMemberVars);
// Variables can be defined inline as well.
const ref = getMyOrgMemberRef({ organizationId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = getMyOrgMemberRef(dataConnect, getMyOrgMemberVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.organizationMember);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.organizationMember);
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
    name: string;
    email: string;
    role: string;
    permissionsJson: string;
    status: string;
    invitedBy?: string | null;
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
    id: string;
    organizationId: UUIDString;
    organizationName: string;
    email: string;
    role: string;
    status: string;
    invitedBy: string;
    invitedByName: string;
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
    assignedToName?: string | null;
    description: string;
    tagsJson: string;
    archived: boolean;
    lastContactedAt?: TimestampString | null;
    createdBy: string;
    createdAt: TimestampString;
    updatedBy: string;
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
    assignedToName?: string | null;
    description: string;
    tagsJson: string;
    archived: boolean;
    lastContactedAt?: TimestampString | null;
    createdBy: string;
    createdAt: TimestampString;
    updatedBy: string;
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
    authorId: string;
    authorName: string;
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
    leadName: string;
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
    technologiesJson: string;
    assignedTeamJson: string;
    overview: string;
    overviewVersion: number;
    createdBy: string;
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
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

## ListLeadProjects
You can execute the `ListLeadProjects` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
listLeadProjects(vars: ListLeadProjectsVariables, options?: ExecuteQueryOptions): QueryPromise<ListLeadProjectsData, ListLeadProjectsVariables>;

interface ListLeadProjectsRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: ListLeadProjectsVariables): QueryRef<ListLeadProjectsData, ListLeadProjectsVariables>;
}
export const listLeadProjectsRef: ListLeadProjectsRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
listLeadProjects(dc: DataConnect, vars: ListLeadProjectsVariables, options?: ExecuteQueryOptions): QueryPromise<ListLeadProjectsData, ListLeadProjectsVariables>;

interface ListLeadProjectsRef {
  ...
  (dc: DataConnect, vars: ListLeadProjectsVariables): QueryRef<ListLeadProjectsData, ListLeadProjectsVariables>;
}
export const listLeadProjectsRef: ListLeadProjectsRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the listLeadProjectsRef:
```typescript
const name = listLeadProjectsRef.operationName;
console.log(name);
```

### Variables
The `ListLeadProjects` query requires an argument of type `ListLeadProjectsVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface ListLeadProjectsVariables {
  leadId: UUIDString;
}
```
### Return Type
Recall that executing the `ListLeadProjects` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `ListLeadProjectsData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface ListLeadProjectsData {
  projects: ({
    id: UUIDString;
    organizationId: UUIDString;
    leadId: UUIDString;
    leadName: string;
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
    technologiesJson: string;
    assignedTeamJson: string;
    overview: string;
    overviewVersion: number;
    createdBy: string;
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
  } & Project_Key)[];
}
```
### Using `ListLeadProjects`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, listLeadProjects, ListLeadProjectsVariables } from '@resiliencesoft/dataconnect';

// The `ListLeadProjects` query requires an argument of type `ListLeadProjectsVariables`:
const listLeadProjectsVars: ListLeadProjectsVariables = {
  leadId: ..., 
};

// Call the `listLeadProjects()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await listLeadProjects(listLeadProjectsVars);
// Variables can be defined inline as well.
const { data } = await listLeadProjects({ leadId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await listLeadProjects(dataConnect, listLeadProjectsVars);

console.log(data.projects);

// Or, you can use the `Promise` API.
listLeadProjects(listLeadProjectsVars).then((response) => {
  const data = response.data;
  console.log(data.projects);
});
```

### Using `ListLeadProjects`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, listLeadProjectsRef, ListLeadProjectsVariables } from '@resiliencesoft/dataconnect';

// The `ListLeadProjects` query requires an argument of type `ListLeadProjectsVariables`:
const listLeadProjectsVars: ListLeadProjectsVariables = {
  leadId: ..., 
};

// Call the `listLeadProjectsRef()` function to get a reference to the query.
const ref = listLeadProjectsRef(listLeadProjectsVars);
// Variables can be defined inline as well.
const ref = listLeadProjectsRef({ leadId: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = listLeadProjectsRef(dataConnect, listLeadProjectsVars);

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
    leadName: string;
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
    technologiesJson: string;
    assignedTeamJson: string;
    overview: string;
    overviewVersion: number;
    createdBy: string;
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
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
    title: string;
    sourceType: string;
    sourceFileName: string;
    language: string;
    provider: string;
    transcriptionModel?: string | null;
    analysisModel: string;
    transcriptJson: string;
    analysisJson: string;
    createdBy: string;
    createdByName: string;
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
    leadName: string;
    projectId?: UUIDString | null;
    projectName: string;
    title: string;
    status: string;
    source: string;
    language: string;
    durationSeconds: number;
    analysisId?: UUIDString | null;
    summary: string;
    errorMessage: string;
    provider: string;
    transcriptionModel?: string | null;
    analysisModel?: string | null;
    audioStoragePath?: string | null;
    audioFileName?: string | null;
    audioMimeType?: string | null;
    audioBytes?: number | null;
    transcriptJson?: string | null;
    transcriptsJson?: string | null;
    analysisJson?: string | null;
    createdBy: string;
    createdByName: string;
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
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
    leadName: string;
    projectId?: UUIDString | null;
    projectName: string;
    title: string;
    status: string;
    source: string;
    language: string;
    durationSeconds: number;
    analysisId?: UUIDString | null;
    summary: string;
    errorMessage: string;
    provider: string;
    transcriptionModel?: string | null;
    analysisModel?: string | null;
    audioStoragePath?: string | null;
    audioFileName?: string | null;
    audioMimeType?: string | null;
    audioBytes?: number | null;
    transcriptJson?: string | null;
    transcriptsJson?: string | null;
    analysisJson?: string | null;
    createdBy: string;
    createdByName: string;
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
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
    leadId?: string | null;
    projectId?: string | null;
    actorId?: string | null;
    actorName: string;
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

## AdminPlatformSnapshot
You can execute the `AdminPlatformSnapshot` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminPlatformSnapshot(options?: ExecuteQueryOptions): QueryPromise<AdminPlatformSnapshotData, undefined>;

interface AdminPlatformSnapshotRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (): QueryRef<AdminPlatformSnapshotData, undefined>;
}
export const adminPlatformSnapshotRef: AdminPlatformSnapshotRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
adminPlatformSnapshot(dc: DataConnect, options?: ExecuteQueryOptions): QueryPromise<AdminPlatformSnapshotData, undefined>;

interface AdminPlatformSnapshotRef {
  ...
  (dc: DataConnect): QueryRef<AdminPlatformSnapshotData, undefined>;
}
export const adminPlatformSnapshotRef: AdminPlatformSnapshotRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminPlatformSnapshotRef:
```typescript
const name = adminPlatformSnapshotRef.operationName;
console.log(name);
```

### Variables
The `AdminPlatformSnapshot` query has no variables.
### Return Type
Recall that executing the `AdminPlatformSnapshot` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminPlatformSnapshotData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminPlatformSnapshotData {
  organizations: ({
    id: UUIDString;
    name: string;
    slug: string;
    ownerId: string;
    plan: string;
    status: string;
    industry: string;
    website: string;
    phone: string;
    address: string;
    description: string;
    maxMembers: number;
    maxLeads: number;
    memberCount: number;
    rolePermissionsJson: string;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Organization_Key)[];
  userProfiles: ({
    uid: string;
    name: string;
    email: string;
    phone: string;
    status: string;
    createdAt: TimestampString;
  } & UserProfile_Key)[];
  platformAdmins: ({
    uid: string;
    email: string;
    name: string;
    active: boolean;
  } & PlatformAdmin_Key)[];
  organizationMembers: ({
    organizationId: UUIDString;
    userUid: string;
    name: string;
    email: string;
    role: string;
    status: string;
  } & OrganizationMember_Key)[];
  leads: ({
    id: UUIDString;
    organizationId: UUIDString;
  } & Lead_Key)[];
  projects: ({
    id: UUIDString;
    organizationId: UUIDString;
  } & Project_Key)[];
  aiAnalyses: ({
    id: UUIDString;
    organizationId: UUIDString;
  } & AiAnalysis_Key)[];
  meetings: ({
    id: UUIDString;
    organizationId: UUIDString;
    leadId?: UUIDString | null;
    leadName: string;
    projectId?: UUIDString | null;
    projectName: string;
    title: string;
    status: string;
    source: string;
    language: string;
    durationSeconds: number;
    analysisId?: UUIDString | null;
    summary: string;
    errorMessage: string;
    provider: string;
    transcriptionModel?: string | null;
    analysisModel?: string | null;
    audioStoragePath?: string | null;
    audioFileName?: string | null;
    audioMimeType?: string | null;
    audioBytes?: number | null;
    transcriptJson?: string | null;
    transcriptsJson?: string | null;
    analysisJson?: string | null;
    createdBy: string;
    createdByName: string;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Meeting_Key)[];
}
```
### Using `AdminPlatformSnapshot`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminPlatformSnapshot } from '@resiliencesoft/dataconnect';


// Call the `adminPlatformSnapshot()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminPlatformSnapshot();

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminPlatformSnapshot(dataConnect);

console.log(data.organizations);
console.log(data.userProfiles);
console.log(data.platformAdmins);
console.log(data.organizationMembers);
console.log(data.leads);
console.log(data.projects);
console.log(data.aiAnalyses);
console.log(data.meetings);

// Or, you can use the `Promise` API.
adminPlatformSnapshot().then((response) => {
  const data = response.data;
  console.log(data.organizations);
  console.log(data.userProfiles);
  console.log(data.platformAdmins);
  console.log(data.organizationMembers);
  console.log(data.leads);
  console.log(data.projects);
  console.log(data.aiAnalyses);
  console.log(data.meetings);
});
```

### Using `AdminPlatformSnapshot`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, adminPlatformSnapshotRef } from '@resiliencesoft/dataconnect';


// Call the `adminPlatformSnapshotRef()` function to get a reference to the query.
const ref = adminPlatformSnapshotRef();

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminPlatformSnapshotRef(dataConnect);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.organizations);
console.log(data.userProfiles);
console.log(data.platformAdmins);
console.log(data.organizationMembers);
console.log(data.leads);
console.log(data.projects);
console.log(data.aiAnalyses);
console.log(data.meetings);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.organizations);
  console.log(data.userProfiles);
  console.log(data.platformAdmins);
  console.log(data.organizationMembers);
  console.log(data.leads);
  console.log(data.projects);
  console.log(data.aiAnalyses);
  console.log(data.meetings);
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

## AdminListOrganizationsPage
You can execute the `AdminListOrganizationsPage` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminListOrganizationsPage(vars: AdminListOrganizationsPageVariables, options?: ExecuteQueryOptions): QueryPromise<AdminListOrganizationsPageData, AdminListOrganizationsPageVariables>;

interface AdminListOrganizationsPageRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminListOrganizationsPageVariables): QueryRef<AdminListOrganizationsPageData, AdminListOrganizationsPageVariables>;
}
export const adminListOrganizationsPageRef: AdminListOrganizationsPageRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
adminListOrganizationsPage(dc: DataConnect, vars: AdminListOrganizationsPageVariables, options?: ExecuteQueryOptions): QueryPromise<AdminListOrganizationsPageData, AdminListOrganizationsPageVariables>;

interface AdminListOrganizationsPageRef {
  ...
  (dc: DataConnect, vars: AdminListOrganizationsPageVariables): QueryRef<AdminListOrganizationsPageData, AdminListOrganizationsPageVariables>;
}
export const adminListOrganizationsPageRef: AdminListOrganizationsPageRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminListOrganizationsPageRef:
```typescript
const name = adminListOrganizationsPageRef.operationName;
console.log(name);
```

### Variables
The `AdminListOrganizationsPage` query requires an argument of type `AdminListOrganizationsPageVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminListOrganizationsPageVariables {
  limit: number;
  offset: number;
}
```
### Return Type
Recall that executing the `AdminListOrganizationsPage` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminListOrganizationsPageData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminListOrganizationsPageData {
  organizations: ({
    id: UUIDString;
    name: string;
    slug: string;
    ownerId: string;
    plan: string;
    status: string;
    industry: string;
    website: string;
    phone: string;
    address: string;
    description: string;
    maxMembers: number;
    maxLeads: number;
    memberCount: number;
    rolePermissionsJson: string;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Organization_Key)[];
}
```
### Using `AdminListOrganizationsPage`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminListOrganizationsPage, AdminListOrganizationsPageVariables } from '@resiliencesoft/dataconnect';

// The `AdminListOrganizationsPage` query requires an argument of type `AdminListOrganizationsPageVariables`:
const adminListOrganizationsPageVars: AdminListOrganizationsPageVariables = {
  limit: ..., 
  offset: ..., 
};

// Call the `adminListOrganizationsPage()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminListOrganizationsPage(adminListOrganizationsPageVars);
// Variables can be defined inline as well.
const { data } = await adminListOrganizationsPage({ limit: ..., offset: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminListOrganizationsPage(dataConnect, adminListOrganizationsPageVars);

console.log(data.organizations);

// Or, you can use the `Promise` API.
adminListOrganizationsPage(adminListOrganizationsPageVars).then((response) => {
  const data = response.data;
  console.log(data.organizations);
});
```

### Using `AdminListOrganizationsPage`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, adminListOrganizationsPageRef, AdminListOrganizationsPageVariables } from '@resiliencesoft/dataconnect';

// The `AdminListOrganizationsPage` query requires an argument of type `AdminListOrganizationsPageVariables`:
const adminListOrganizationsPageVars: AdminListOrganizationsPageVariables = {
  limit: ..., 
  offset: ..., 
};

// Call the `adminListOrganizationsPageRef()` function to get a reference to the query.
const ref = adminListOrganizationsPageRef(adminListOrganizationsPageVars);
// Variables can be defined inline as well.
const ref = adminListOrganizationsPageRef({ limit: ..., offset: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminListOrganizationsPageRef(dataConnect, adminListOrganizationsPageVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.organizations);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.organizations);
});
```

## AdminListMeetingsPage
You can execute the `AdminListMeetingsPage` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminListMeetingsPage(vars: AdminListMeetingsPageVariables, options?: ExecuteQueryOptions): QueryPromise<AdminListMeetingsPageData, AdminListMeetingsPageVariables>;

interface AdminListMeetingsPageRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminListMeetingsPageVariables): QueryRef<AdminListMeetingsPageData, AdminListMeetingsPageVariables>;
}
export const adminListMeetingsPageRef: AdminListMeetingsPageRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
adminListMeetingsPage(dc: DataConnect, vars: AdminListMeetingsPageVariables, options?: ExecuteQueryOptions): QueryPromise<AdminListMeetingsPageData, AdminListMeetingsPageVariables>;

interface AdminListMeetingsPageRef {
  ...
  (dc: DataConnect, vars: AdminListMeetingsPageVariables): QueryRef<AdminListMeetingsPageData, AdminListMeetingsPageVariables>;
}
export const adminListMeetingsPageRef: AdminListMeetingsPageRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminListMeetingsPageRef:
```typescript
const name = adminListMeetingsPageRef.operationName;
console.log(name);
```

### Variables
The `AdminListMeetingsPage` query requires an argument of type `AdminListMeetingsPageVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminListMeetingsPageVariables {
  organizationId?: UUIDString | null;
  limit: number;
  offset: number;
}
```
### Return Type
Recall that executing the `AdminListMeetingsPage` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminListMeetingsPageData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminListMeetingsPageData {
  meetings: ({
    id: UUIDString;
    organizationId: UUIDString;
    leadId?: UUIDString | null;
    leadName: string;
    projectId?: UUIDString | null;
    projectName: string;
    title: string;
    status: string;
    source: string;
    language: string;
    durationSeconds: number;
    analysisId?: UUIDString | null;
    summary: string;
    errorMessage: string;
    provider: string;
    transcriptionModel?: string | null;
    analysisModel?: string | null;
    audioStoragePath?: string | null;
    audioFileName?: string | null;
    audioMimeType?: string | null;
    audioBytes?: number | null;
    createdBy: string;
    createdByName: string;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & Meeting_Key)[];
}
```
### Using `AdminListMeetingsPage`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminListMeetingsPage, AdminListMeetingsPageVariables } from '@resiliencesoft/dataconnect';

// The `AdminListMeetingsPage` query requires an argument of type `AdminListMeetingsPageVariables`:
const adminListMeetingsPageVars: AdminListMeetingsPageVariables = {
  organizationId: ..., // optional
  limit: ..., 
  offset: ..., 
};

// Call the `adminListMeetingsPage()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminListMeetingsPage(adminListMeetingsPageVars);
// Variables can be defined inline as well.
const { data } = await adminListMeetingsPage({ organizationId: ..., limit: ..., offset: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminListMeetingsPage(dataConnect, adminListMeetingsPageVars);

console.log(data.meetings);

// Or, you can use the `Promise` API.
adminListMeetingsPage(adminListMeetingsPageVars).then((response) => {
  const data = response.data;
  console.log(data.meetings);
});
```

### Using `AdminListMeetingsPage`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, adminListMeetingsPageRef, AdminListMeetingsPageVariables } from '@resiliencesoft/dataconnect';

// The `AdminListMeetingsPage` query requires an argument of type `AdminListMeetingsPageVariables`:
const adminListMeetingsPageVars: AdminListMeetingsPageVariables = {
  organizationId: ..., // optional
  limit: ..., 
  offset: ..., 
};

// Call the `adminListMeetingsPageRef()` function to get a reference to the query.
const ref = adminListMeetingsPageRef(adminListMeetingsPageVars);
// Variables can be defined inline as well.
const ref = adminListMeetingsPageRef({ organizationId: ..., limit: ..., offset: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminListMeetingsPageRef(dataConnect, adminListMeetingsPageVars);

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
    triggeredBy: string;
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

## AdminFindMeetingJobByKey
You can execute the `AdminFindMeetingJobByKey` query using the following action shortcut function, or by calling `executeQuery()` after calling the following `QueryRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminFindMeetingJobByKey(vars: AdminFindMeetingJobByKeyVariables, options?: ExecuteQueryOptions): QueryPromise<AdminFindMeetingJobByKeyData, AdminFindMeetingJobByKeyVariables>;

interface AdminFindMeetingJobByKeyRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminFindMeetingJobByKeyVariables): QueryRef<AdminFindMeetingJobByKeyData, AdminFindMeetingJobByKeyVariables>;
}
export const adminFindMeetingJobByKeyRef: AdminFindMeetingJobByKeyRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `QueryRef` function.
```typescript
adminFindMeetingJobByKey(dc: DataConnect, vars: AdminFindMeetingJobByKeyVariables, options?: ExecuteQueryOptions): QueryPromise<AdminFindMeetingJobByKeyData, AdminFindMeetingJobByKeyVariables>;

interface AdminFindMeetingJobByKeyRef {
  ...
  (dc: DataConnect, vars: AdminFindMeetingJobByKeyVariables): QueryRef<AdminFindMeetingJobByKeyData, AdminFindMeetingJobByKeyVariables>;
}
export const adminFindMeetingJobByKeyRef: AdminFindMeetingJobByKeyRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminFindMeetingJobByKeyRef:
```typescript
const name = adminFindMeetingJobByKeyRef.operationName;
console.log(name);
```

### Variables
The `AdminFindMeetingJobByKey` query requires an argument of type `AdminFindMeetingJobByKeyVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminFindMeetingJobByKeyVariables {
  meetingId: UUIDString;
  idempotencyKey: string;
}
```
### Return Type
Recall that executing the `AdminFindMeetingJobByKey` query returns a `QueryPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminFindMeetingJobByKeyData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminFindMeetingJobByKeyData {
  meetingProcessingJobs: ({
    id: UUIDString;
    organizationId: UUIDString;
    meetingId: UUIDString;
    idempotencyKey: string;
    status: string;
    attempts: number;
    errorMessage: string;
    triggeredBy: string;
    startedAt?: TimestampString | null;
    completedAt?: TimestampString | null;
    createdAt: TimestampString;
    updatedAt: TimestampString;
  } & MeetingProcessingJob_Key)[];
}
```
### Using `AdminFindMeetingJobByKey`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminFindMeetingJobByKey, AdminFindMeetingJobByKeyVariables } from '@resiliencesoft/dataconnect';

// The `AdminFindMeetingJobByKey` query requires an argument of type `AdminFindMeetingJobByKeyVariables`:
const adminFindMeetingJobByKeyVars: AdminFindMeetingJobByKeyVariables = {
  meetingId: ..., 
  idempotencyKey: ..., 
};

// Call the `adminFindMeetingJobByKey()` function to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminFindMeetingJobByKey(adminFindMeetingJobByKeyVars);
// Variables can be defined inline as well.
const { data } = await adminFindMeetingJobByKey({ meetingId: ..., idempotencyKey: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminFindMeetingJobByKey(dataConnect, adminFindMeetingJobByKeyVars);

console.log(data.meetingProcessingJobs);

// Or, you can use the `Promise` API.
adminFindMeetingJobByKey(adminFindMeetingJobByKeyVars).then((response) => {
  const data = response.data;
  console.log(data.meetingProcessingJobs);
});
```

### Using `AdminFindMeetingJobByKey`'s `QueryRef` function

```typescript
import { getDataConnect, executeQuery } from 'firebase/data-connect';
import { connectorConfig, adminFindMeetingJobByKeyRef, AdminFindMeetingJobByKeyVariables } from '@resiliencesoft/dataconnect';

// The `AdminFindMeetingJobByKey` query requires an argument of type `AdminFindMeetingJobByKeyVariables`:
const adminFindMeetingJobByKeyVars: AdminFindMeetingJobByKeyVariables = {
  meetingId: ..., 
  idempotencyKey: ..., 
};

// Call the `adminFindMeetingJobByKeyRef()` function to get a reference to the query.
const ref = adminFindMeetingJobByKeyRef(adminFindMeetingJobByKeyVars);
// Variables can be defined inline as well.
const ref = adminFindMeetingJobByKeyRef({ meetingId: ..., idempotencyKey: ..., });

// You can also pass in a `DataConnect` instance to the `QueryRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminFindMeetingJobByKeyRef(dataConnect, adminFindMeetingJobByKeyVars);

// Call `executeQuery()` on the reference to execute the query.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeQuery(ref);

console.log(data.meetingProcessingJobs);

// Or, you can use the `Promise` API.
executeQuery(ref).then((response) => {
  const data = response.data;
  console.log(data.meetingProcessingJobs);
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
    createdBy: string;
    createdByName: string;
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
    planJson: string;
    sourceMeetingIdsJson: string;
    sourceAnalysisIdsJson: string;
    instructions: string;
    provider: string;
    model: string;
    generatedBy: string;
    parentPlanId?: UUIDString | null;
    lastSentAt?: TimestampString | null;
    createdBy: string;
    createdByName: string;
    createdAt: TimestampString;
    updatedBy: string;
    updatedAt: TimestampString;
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
    senderName: string;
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

## UpsertMyProfile
You can execute the `UpsertMyProfile` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
upsertMyProfile(vars: UpsertMyProfileVariables): MutationPromise<UpsertMyProfileData, UpsertMyProfileVariables>;

interface UpsertMyProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpsertMyProfileVariables): MutationRef<UpsertMyProfileData, UpsertMyProfileVariables>;
}
export const upsertMyProfileRef: UpsertMyProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
upsertMyProfile(dc: DataConnect, vars: UpsertMyProfileVariables): MutationPromise<UpsertMyProfileData, UpsertMyProfileVariables>;

interface UpsertMyProfileRef {
  ...
  (dc: DataConnect, vars: UpsertMyProfileVariables): MutationRef<UpsertMyProfileData, UpsertMyProfileVariables>;
}
export const upsertMyProfileRef: UpsertMyProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the upsertMyProfileRef:
```typescript
const name = upsertMyProfileRef.operationName;
console.log(name);
```

### Variables
The `UpsertMyProfile` mutation requires an argument of type `UpsertMyProfileVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpsertMyProfileVariables {
  name: string;
  email: string;
  phone: string;
  photoUrl?: string | null;
}
```
### Return Type
Recall that executing the `UpsertMyProfile` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpsertMyProfileData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpsertMyProfileData {
  userProfile_upsert: UserProfile_Key;
}
```
### Using `UpsertMyProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, upsertMyProfile, UpsertMyProfileVariables } from '@resiliencesoft/dataconnect';

// The `UpsertMyProfile` mutation requires an argument of type `UpsertMyProfileVariables`:
const upsertMyProfileVars: UpsertMyProfileVariables = {
  name: ..., 
  email: ..., 
  phone: ..., 
  photoUrl: ..., // optional
};

// Call the `upsertMyProfile()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await upsertMyProfile(upsertMyProfileVars);
// Variables can be defined inline as well.
const { data } = await upsertMyProfile({ name: ..., email: ..., phone: ..., photoUrl: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await upsertMyProfile(dataConnect, upsertMyProfileVars);

console.log(data.userProfile_upsert);

// Or, you can use the `Promise` API.
upsertMyProfile(upsertMyProfileVars).then((response) => {
  const data = response.data;
  console.log(data.userProfile_upsert);
});
```

### Using `UpsertMyProfile`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, upsertMyProfileRef, UpsertMyProfileVariables } from '@resiliencesoft/dataconnect';

// The `UpsertMyProfile` mutation requires an argument of type `UpsertMyProfileVariables`:
const upsertMyProfileVars: UpsertMyProfileVariables = {
  name: ..., 
  email: ..., 
  phone: ..., 
  photoUrl: ..., // optional
};

// Call the `upsertMyProfileRef()` function to get a reference to the mutation.
const ref = upsertMyProfileRef(upsertMyProfileVars);
// Variables can be defined inline as well.
const ref = upsertMyProfileRef({ name: ..., email: ..., phone: ..., photoUrl: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = upsertMyProfileRef(dataConnect, upsertMyProfileVars);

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
  activeOrganizationId?: string | null;
  aiProvider?: string | null;
  aiBaseUrl?: string | null;
  aiTranscriptionModel?: string | null;
  aiAnalysisModel?: string | null;
  aiSpeechModel?: string | null;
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
  aiBaseUrl: ..., // optional
  aiTranscriptionModel: ..., // optional
  aiAnalysisModel: ..., // optional
  aiSpeechModel: ..., // optional
};

// Call the `updateMyPreferences()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMyPreferences(updateMyPreferencesVars);
// Variables can be defined inline as well.
const { data } = await updateMyPreferences({ themeMode: ..., activeOrganizationId: ..., aiProvider: ..., aiBaseUrl: ..., aiTranscriptionModel: ..., aiAnalysisModel: ..., aiSpeechModel: ..., });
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
  aiBaseUrl: ..., // optional
  aiTranscriptionModel: ..., // optional
  aiAnalysisModel: ..., // optional
  aiSpeechModel: ..., // optional
};

// Call the `updateMyPreferencesRef()` function to get a reference to the mutation.
const ref = updateMyPreferencesRef(updateMyPreferencesVars);
// Variables can be defined inline as well.
const ref = updateMyPreferencesRef({ themeMode: ..., activeOrganizationId: ..., aiProvider: ..., aiBaseUrl: ..., aiTranscriptionModel: ..., aiAnalysisModel: ..., aiSpeechModel: ..., });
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

## UpdateOrganizationProfile
You can execute the `UpdateOrganizationProfile` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateOrganizationProfile(vars: UpdateOrganizationProfileVariables): MutationPromise<UpdateOrganizationProfileData, UpdateOrganizationProfileVariables>;

interface UpdateOrganizationProfileRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateOrganizationProfileVariables): MutationRef<UpdateOrganizationProfileData, UpdateOrganizationProfileVariables>;
}
export const updateOrganizationProfileRef: UpdateOrganizationProfileRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateOrganizationProfile(dc: DataConnect, vars: UpdateOrganizationProfileVariables): MutationPromise<UpdateOrganizationProfileData, UpdateOrganizationProfileVariables>;

interface UpdateOrganizationProfileRef {
  ...
  (dc: DataConnect, vars: UpdateOrganizationProfileVariables): MutationRef<UpdateOrganizationProfileData, UpdateOrganizationProfileVariables>;
}
export const updateOrganizationProfileRef: UpdateOrganizationProfileRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateOrganizationProfileRef:
```typescript
const name = updateOrganizationProfileRef.operationName;
console.log(name);
```

### Variables
The `UpdateOrganizationProfile` mutation requires an argument of type `UpdateOrganizationProfileVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateOrganizationProfileVariables {
  id: UUIDString;
  name: string;
  industry: string;
  website: string;
  phone: string;
  address: string;
  description: string;
}
```
### Return Type
Recall that executing the `UpdateOrganizationProfile` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateOrganizationProfileData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateOrganizationProfileData {
  organization_update?: Organization_Key | null;
}
```
### Using `UpdateOrganizationProfile`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateOrganizationProfile, UpdateOrganizationProfileVariables } from '@resiliencesoft/dataconnect';

// The `UpdateOrganizationProfile` mutation requires an argument of type `UpdateOrganizationProfileVariables`:
const updateOrganizationProfileVars: UpdateOrganizationProfileVariables = {
  id: ..., 
  name: ..., 
  industry: ..., 
  website: ..., 
  phone: ..., 
  address: ..., 
  description: ..., 
};

// Call the `updateOrganizationProfile()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateOrganizationProfile(updateOrganizationProfileVars);
// Variables can be defined inline as well.
const { data } = await updateOrganizationProfile({ id: ..., name: ..., industry: ..., website: ..., phone: ..., address: ..., description: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateOrganizationProfile(dataConnect, updateOrganizationProfileVars);

console.log(data.organization_update);

// Or, you can use the `Promise` API.
updateOrganizationProfile(updateOrganizationProfileVars).then((response) => {
  const data = response.data;
  console.log(data.organization_update);
});
```

### Using `UpdateOrganizationProfile`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateOrganizationProfileRef, UpdateOrganizationProfileVariables } from '@resiliencesoft/dataconnect';

// The `UpdateOrganizationProfile` mutation requires an argument of type `UpdateOrganizationProfileVariables`:
const updateOrganizationProfileVars: UpdateOrganizationProfileVariables = {
  id: ..., 
  name: ..., 
  industry: ..., 
  website: ..., 
  phone: ..., 
  address: ..., 
  description: ..., 
};

// Call the `updateOrganizationProfileRef()` function to get a reference to the mutation.
const ref = updateOrganizationProfileRef(updateOrganizationProfileVars);
// Variables can be defined inline as well.
const ref = updateOrganizationProfileRef({ id: ..., name: ..., industry: ..., website: ..., phone: ..., address: ..., description: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateOrganizationProfileRef(dataConnect, updateOrganizationProfileVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.organization_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.organization_update);
});
```

## CreateLead
You can execute the `CreateLead` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createLead(vars: CreateLeadVariables): MutationPromise<CreateLeadData, CreateLeadVariables>;

interface CreateLeadRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateLeadVariables): MutationRef<CreateLeadData, CreateLeadVariables>;
}
export const createLeadRef: CreateLeadRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createLead(dc: DataConnect, vars: CreateLeadVariables): MutationPromise<CreateLeadData, CreateLeadVariables>;

interface CreateLeadRef {
  ...
  (dc: DataConnect, vars: CreateLeadVariables): MutationRef<CreateLeadData, CreateLeadVariables>;
}
export const createLeadRef: CreateLeadRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createLeadRef:
```typescript
const name = createLeadRef.operationName;
console.log(name);
```

### Variables
The `CreateLead` mutation requires an argument of type `CreateLeadVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateLeadVariables {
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
  assignedToName?: string | null;
  description: string;
  tagsJson: string;
}
```
### Return Type
Recall that executing the `CreateLead` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateLeadData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateLeadData {
  lead_insert: Lead_Key;
}
```
### Using `CreateLead`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createLead, CreateLeadVariables } from '@resiliencesoft/dataconnect';

// The `CreateLead` mutation requires an argument of type `CreateLeadVariables`:
const createLeadVars: CreateLeadVariables = {
  organizationId: ..., 
  name: ..., 
  companyName: ..., 
  contactPerson: ..., 
  email: ..., 
  phone: ..., 
  whatsapp: ..., 
  source: ..., 
  status: ..., 
  priority: ..., 
  assignedToUid: ..., // optional
  assignedToName: ..., // optional
  description: ..., 
  tagsJson: ..., 
};

// Call the `createLead()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createLead(createLeadVars);
// Variables can be defined inline as well.
const { data } = await createLead({ organizationId: ..., name: ..., companyName: ..., contactPerson: ..., email: ..., phone: ..., whatsapp: ..., source: ..., status: ..., priority: ..., assignedToUid: ..., assignedToName: ..., description: ..., tagsJson: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createLead(dataConnect, createLeadVars);

console.log(data.lead_insert);

// Or, you can use the `Promise` API.
createLead(createLeadVars).then((response) => {
  const data = response.data;
  console.log(data.lead_insert);
});
```

### Using `CreateLead`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createLeadRef, CreateLeadVariables } from '@resiliencesoft/dataconnect';

// The `CreateLead` mutation requires an argument of type `CreateLeadVariables`:
const createLeadVars: CreateLeadVariables = {
  organizationId: ..., 
  name: ..., 
  companyName: ..., 
  contactPerson: ..., 
  email: ..., 
  phone: ..., 
  whatsapp: ..., 
  source: ..., 
  status: ..., 
  priority: ..., 
  assignedToUid: ..., // optional
  assignedToName: ..., // optional
  description: ..., 
  tagsJson: ..., 
};

// Call the `createLeadRef()` function to get a reference to the mutation.
const ref = createLeadRef(createLeadVars);
// Variables can be defined inline as well.
const ref = createLeadRef({ organizationId: ..., name: ..., companyName: ..., contactPerson: ..., email: ..., phone: ..., whatsapp: ..., source: ..., status: ..., priority: ..., assignedToUid: ..., assignedToName: ..., description: ..., tagsJson: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createLeadRef(dataConnect, createLeadVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.lead_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.lead_insert);
});
```

## UpdateLead
You can execute the `UpdateLead` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateLead(vars: UpdateLeadVariables): MutationPromise<UpdateLeadData, UpdateLeadVariables>;

interface UpdateLeadRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateLeadVariables): MutationRef<UpdateLeadData, UpdateLeadVariables>;
}
export const updateLeadRef: UpdateLeadRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateLead(dc: DataConnect, vars: UpdateLeadVariables): MutationPromise<UpdateLeadData, UpdateLeadVariables>;

interface UpdateLeadRef {
  ...
  (dc: DataConnect, vars: UpdateLeadVariables): MutationRef<UpdateLeadData, UpdateLeadVariables>;
}
export const updateLeadRef: UpdateLeadRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateLeadRef:
```typescript
const name = updateLeadRef.operationName;
console.log(name);
```

### Variables
The `UpdateLead` mutation requires an argument of type `UpdateLeadVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateLeadVariables {
  id: UUIDString;
  name?: string | null;
  companyName?: string | null;
  contactPerson?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  source?: string | null;
  status?: string | null;
  priority?: string | null;
  assignedToUid?: string | null;
  assignedToName?: string | null;
  description?: string | null;
  tagsJson?: string | null;
  archived?: boolean | null;
}
```
### Return Type
Recall that executing the `UpdateLead` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateLeadData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateLeadData {
  lead_update?: Lead_Key | null;
}
```
### Using `UpdateLead`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateLead, UpdateLeadVariables } from '@resiliencesoft/dataconnect';

// The `UpdateLead` mutation requires an argument of type `UpdateLeadVariables`:
const updateLeadVars: UpdateLeadVariables = {
  id: ..., 
  name: ..., // optional
  companyName: ..., // optional
  contactPerson: ..., // optional
  email: ..., // optional
  phone: ..., // optional
  whatsapp: ..., // optional
  source: ..., // optional
  status: ..., // optional
  priority: ..., // optional
  assignedToUid: ..., // optional
  assignedToName: ..., // optional
  description: ..., // optional
  tagsJson: ..., // optional
  archived: ..., // optional
};

// Call the `updateLead()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateLead(updateLeadVars);
// Variables can be defined inline as well.
const { data } = await updateLead({ id: ..., name: ..., companyName: ..., contactPerson: ..., email: ..., phone: ..., whatsapp: ..., source: ..., status: ..., priority: ..., assignedToUid: ..., assignedToName: ..., description: ..., tagsJson: ..., archived: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateLead(dataConnect, updateLeadVars);

console.log(data.lead_update);

// Or, you can use the `Promise` API.
updateLead(updateLeadVars).then((response) => {
  const data = response.data;
  console.log(data.lead_update);
});
```

### Using `UpdateLead`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateLeadRef, UpdateLeadVariables } from '@resiliencesoft/dataconnect';

// The `UpdateLead` mutation requires an argument of type `UpdateLeadVariables`:
const updateLeadVars: UpdateLeadVariables = {
  id: ..., 
  name: ..., // optional
  companyName: ..., // optional
  contactPerson: ..., // optional
  email: ..., // optional
  phone: ..., // optional
  whatsapp: ..., // optional
  source: ..., // optional
  status: ..., // optional
  priority: ..., // optional
  assignedToUid: ..., // optional
  assignedToName: ..., // optional
  description: ..., // optional
  tagsJson: ..., // optional
  archived: ..., // optional
};

// Call the `updateLeadRef()` function to get a reference to the mutation.
const ref = updateLeadRef(updateLeadVars);
// Variables can be defined inline as well.
const ref = updateLeadRef({ id: ..., name: ..., companyName: ..., contactPerson: ..., email: ..., phone: ..., whatsapp: ..., source: ..., status: ..., priority: ..., assignedToUid: ..., assignedToName: ..., description: ..., tagsJson: ..., archived: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateLeadRef(dataConnect, updateLeadVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.lead_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.lead_update);
});
```

## AddLeadNote
You can execute the `AddLeadNote` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
addLeadNote(vars: AddLeadNoteVariables): MutationPromise<AddLeadNoteData, AddLeadNoteVariables>;

interface AddLeadNoteRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AddLeadNoteVariables): MutationRef<AddLeadNoteData, AddLeadNoteVariables>;
}
export const addLeadNoteRef: AddLeadNoteRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
addLeadNote(dc: DataConnect, vars: AddLeadNoteVariables): MutationPromise<AddLeadNoteData, AddLeadNoteVariables>;

interface AddLeadNoteRef {
  ...
  (dc: DataConnect, vars: AddLeadNoteVariables): MutationRef<AddLeadNoteData, AddLeadNoteVariables>;
}
export const addLeadNoteRef: AddLeadNoteRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the addLeadNoteRef:
```typescript
const name = addLeadNoteRef.operationName;
console.log(name);
```

### Variables
The `AddLeadNote` mutation requires an argument of type `AddLeadNoteVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AddLeadNoteVariables {
  organizationId: UUIDString;
  leadId: UUIDString;
  content: string;
  authorName: string;
}
```
### Return Type
Recall that executing the `AddLeadNote` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AddLeadNoteData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AddLeadNoteData {
  leadNote_insert: LeadNote_Key;
}
```
### Using `AddLeadNote`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, addLeadNote, AddLeadNoteVariables } from '@resiliencesoft/dataconnect';

// The `AddLeadNote` mutation requires an argument of type `AddLeadNoteVariables`:
const addLeadNoteVars: AddLeadNoteVariables = {
  organizationId: ..., 
  leadId: ..., 
  content: ..., 
  authorName: ..., 
};

// Call the `addLeadNote()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await addLeadNote(addLeadNoteVars);
// Variables can be defined inline as well.
const { data } = await addLeadNote({ organizationId: ..., leadId: ..., content: ..., authorName: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await addLeadNote(dataConnect, addLeadNoteVars);

console.log(data.leadNote_insert);

// Or, you can use the `Promise` API.
addLeadNote(addLeadNoteVars).then((response) => {
  const data = response.data;
  console.log(data.leadNote_insert);
});
```

### Using `AddLeadNote`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, addLeadNoteRef, AddLeadNoteVariables } from '@resiliencesoft/dataconnect';

// The `AddLeadNote` mutation requires an argument of type `AddLeadNoteVariables`:
const addLeadNoteVars: AddLeadNoteVariables = {
  organizationId: ..., 
  leadId: ..., 
  content: ..., 
  authorName: ..., 
};

// Call the `addLeadNoteRef()` function to get a reference to the mutation.
const ref = addLeadNoteRef(addLeadNoteVars);
// Variables can be defined inline as well.
const ref = addLeadNoteRef({ organizationId: ..., leadId: ..., content: ..., authorName: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = addLeadNoteRef(dataConnect, addLeadNoteVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.leadNote_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.leadNote_insert);
});
```

## DeleteLeadNote
You can execute the `DeleteLeadNote` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
deleteLeadNote(vars: DeleteLeadNoteVariables): MutationPromise<DeleteLeadNoteData, DeleteLeadNoteVariables>;

interface DeleteLeadNoteRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteLeadNoteVariables): MutationRef<DeleteLeadNoteData, DeleteLeadNoteVariables>;
}
export const deleteLeadNoteRef: DeleteLeadNoteRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteLeadNote(dc: DataConnect, vars: DeleteLeadNoteVariables): MutationPromise<DeleteLeadNoteData, DeleteLeadNoteVariables>;

interface DeleteLeadNoteRef {
  ...
  (dc: DataConnect, vars: DeleteLeadNoteVariables): MutationRef<DeleteLeadNoteData, DeleteLeadNoteVariables>;
}
export const deleteLeadNoteRef: DeleteLeadNoteRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteLeadNoteRef:
```typescript
const name = deleteLeadNoteRef.operationName;
console.log(name);
```

### Variables
The `DeleteLeadNote` mutation requires an argument of type `DeleteLeadNoteVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteLeadNoteVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `DeleteLeadNote` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteLeadNoteData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteLeadNoteData {
  leadNote_delete?: LeadNote_Key | null;
}
```
### Using `DeleteLeadNote`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteLeadNote, DeleteLeadNoteVariables } from '@resiliencesoft/dataconnect';

// The `DeleteLeadNote` mutation requires an argument of type `DeleteLeadNoteVariables`:
const deleteLeadNoteVars: DeleteLeadNoteVariables = {
  id: ..., 
};

// Call the `deleteLeadNote()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteLeadNote(deleteLeadNoteVars);
// Variables can be defined inline as well.
const { data } = await deleteLeadNote({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteLeadNote(dataConnect, deleteLeadNoteVars);

console.log(data.leadNote_delete);

// Or, you can use the `Promise` API.
deleteLeadNote(deleteLeadNoteVars).then((response) => {
  const data = response.data;
  console.log(data.leadNote_delete);
});
```

### Using `DeleteLeadNote`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteLeadNoteRef, DeleteLeadNoteVariables } from '@resiliencesoft/dataconnect';

// The `DeleteLeadNote` mutation requires an argument of type `DeleteLeadNoteVariables`:
const deleteLeadNoteVars: DeleteLeadNoteVariables = {
  id: ..., 
};

// Call the `deleteLeadNoteRef()` function to get a reference to the mutation.
const ref = deleteLeadNoteRef(deleteLeadNoteVars);
// Variables can be defined inline as well.
const ref = deleteLeadNoteRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteLeadNoteRef(dataConnect, deleteLeadNoteVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.leadNote_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.leadNote_delete);
});
```

## CreateProject
You can execute the `CreateProject` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createProject(vars: CreateProjectVariables): MutationPromise<CreateProjectData, CreateProjectVariables>;

interface CreateProjectRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateProjectVariables): MutationRef<CreateProjectData, CreateProjectVariables>;
}
export const createProjectRef: CreateProjectRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createProject(dc: DataConnect, vars: CreateProjectVariables): MutationPromise<CreateProjectData, CreateProjectVariables>;

interface CreateProjectRef {
  ...
  (dc: DataConnect, vars: CreateProjectVariables): MutationRef<CreateProjectData, CreateProjectVariables>;
}
export const createProjectRef: CreateProjectRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createProjectRef:
```typescript
const name = createProjectRef.operationName;
console.log(name);
```

### Variables
The `CreateProject` mutation requires an argument of type `CreateProjectVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateProjectVariables {
  organizationId: UUIDString;
  leadId: UUIDString;
  leadName: string;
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
  technologiesJson: string;
}
```
### Return Type
Recall that executing the `CreateProject` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateProjectData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateProjectData {
  project_insert: Project_Key;
}
```
### Using `CreateProject`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createProject, CreateProjectVariables } from '@resiliencesoft/dataconnect';

// The `CreateProject` mutation requires an argument of type `CreateProjectVariables`:
const createProjectVars: CreateProjectVariables = {
  organizationId: ..., 
  leadId: ..., 
  leadName: ..., 
  name: ..., 
  description: ..., 
  category: ..., 
  status: ..., 
  objectives: ..., 
  scope: ..., 
  deliverables: ..., 
  budget: ..., // optional
  currency: ..., 
  timeline: ..., 
  technologiesJson: ..., 
};

// Call the `createProject()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createProject(createProjectVars);
// Variables can be defined inline as well.
const { data } = await createProject({ organizationId: ..., leadId: ..., leadName: ..., name: ..., description: ..., category: ..., status: ..., objectives: ..., scope: ..., deliverables: ..., budget: ..., currency: ..., timeline: ..., technologiesJson: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createProject(dataConnect, createProjectVars);

console.log(data.project_insert);

// Or, you can use the `Promise` API.
createProject(createProjectVars).then((response) => {
  const data = response.data;
  console.log(data.project_insert);
});
```

### Using `CreateProject`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createProjectRef, CreateProjectVariables } from '@resiliencesoft/dataconnect';

// The `CreateProject` mutation requires an argument of type `CreateProjectVariables`:
const createProjectVars: CreateProjectVariables = {
  organizationId: ..., 
  leadId: ..., 
  leadName: ..., 
  name: ..., 
  description: ..., 
  category: ..., 
  status: ..., 
  objectives: ..., 
  scope: ..., 
  deliverables: ..., 
  budget: ..., // optional
  currency: ..., 
  timeline: ..., 
  technologiesJson: ..., 
};

// Call the `createProjectRef()` function to get a reference to the mutation.
const ref = createProjectRef(createProjectVars);
// Variables can be defined inline as well.
const ref = createProjectRef({ organizationId: ..., leadId: ..., leadName: ..., name: ..., description: ..., category: ..., status: ..., objectives: ..., scope: ..., deliverables: ..., budget: ..., currency: ..., timeline: ..., technologiesJson: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createProjectRef(dataConnect, createProjectVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.project_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.project_insert);
});
```

## UpdateProject
You can execute the `UpdateProject` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateProject(vars: UpdateProjectVariables): MutationPromise<UpdateProjectData, UpdateProjectVariables>;

interface UpdateProjectRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateProjectVariables): MutationRef<UpdateProjectData, UpdateProjectVariables>;
}
export const updateProjectRef: UpdateProjectRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateProject(dc: DataConnect, vars: UpdateProjectVariables): MutationPromise<UpdateProjectData, UpdateProjectVariables>;

interface UpdateProjectRef {
  ...
  (dc: DataConnect, vars: UpdateProjectVariables): MutationRef<UpdateProjectData, UpdateProjectVariables>;
}
export const updateProjectRef: UpdateProjectRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateProjectRef:
```typescript
const name = updateProjectRef.operationName;
console.log(name);
```

### Variables
The `UpdateProject` mutation requires an argument of type `UpdateProjectVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateProjectVariables {
  id: UUIDString;
  name?: string | null;
  description?: string | null;
  category?: string | null;
  status?: string | null;
  objectives?: string | null;
  scope?: string | null;
  deliverables?: string | null;
  budget?: number | null;
  currency?: string | null;
  timeline?: string | null;
  technologiesJson?: string | null;
  assignedTeamJson?: string | null;
  overview?: string | null;
  overviewVersion?: number | null;
}
```
### Return Type
Recall that executing the `UpdateProject` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateProjectData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateProjectData {
  project_update?: Project_Key | null;
}
```
### Using `UpdateProject`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateProject, UpdateProjectVariables } from '@resiliencesoft/dataconnect';

// The `UpdateProject` mutation requires an argument of type `UpdateProjectVariables`:
const updateProjectVars: UpdateProjectVariables = {
  id: ..., 
  name: ..., // optional
  description: ..., // optional
  category: ..., // optional
  status: ..., // optional
  objectives: ..., // optional
  scope: ..., // optional
  deliverables: ..., // optional
  budget: ..., // optional
  currency: ..., // optional
  timeline: ..., // optional
  technologiesJson: ..., // optional
  assignedTeamJson: ..., // optional
  overview: ..., // optional
  overviewVersion: ..., // optional
};

// Call the `updateProject()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateProject(updateProjectVars);
// Variables can be defined inline as well.
const { data } = await updateProject({ id: ..., name: ..., description: ..., category: ..., status: ..., objectives: ..., scope: ..., deliverables: ..., budget: ..., currency: ..., timeline: ..., technologiesJson: ..., assignedTeamJson: ..., overview: ..., overviewVersion: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateProject(dataConnect, updateProjectVars);

console.log(data.project_update);

// Or, you can use the `Promise` API.
updateProject(updateProjectVars).then((response) => {
  const data = response.data;
  console.log(data.project_update);
});
```

### Using `UpdateProject`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateProjectRef, UpdateProjectVariables } from '@resiliencesoft/dataconnect';

// The `UpdateProject` mutation requires an argument of type `UpdateProjectVariables`:
const updateProjectVars: UpdateProjectVariables = {
  id: ..., 
  name: ..., // optional
  description: ..., // optional
  category: ..., // optional
  status: ..., // optional
  objectives: ..., // optional
  scope: ..., // optional
  deliverables: ..., // optional
  budget: ..., // optional
  currency: ..., // optional
  timeline: ..., // optional
  technologiesJson: ..., // optional
  assignedTeamJson: ..., // optional
  overview: ..., // optional
  overviewVersion: ..., // optional
};

// Call the `updateProjectRef()` function to get a reference to the mutation.
const ref = updateProjectRef(updateProjectVars);
// Variables can be defined inline as well.
const ref = updateProjectRef({ id: ..., name: ..., description: ..., category: ..., status: ..., objectives: ..., scope: ..., deliverables: ..., budget: ..., currency: ..., timeline: ..., technologiesJson: ..., assignedTeamJson: ..., overview: ..., overviewVersion: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateProjectRef(dataConnect, updateProjectVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.project_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.project_update);
});
```

## CreateAiAnalysis
You can execute the `CreateAiAnalysis` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createAiAnalysis(vars: CreateAiAnalysisVariables): MutationPromise<CreateAiAnalysisData, CreateAiAnalysisVariables>;

interface CreateAiAnalysisRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateAiAnalysisVariables): MutationRef<CreateAiAnalysisData, CreateAiAnalysisVariables>;
}
export const createAiAnalysisRef: CreateAiAnalysisRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createAiAnalysis(dc: DataConnect, vars: CreateAiAnalysisVariables): MutationPromise<CreateAiAnalysisData, CreateAiAnalysisVariables>;

interface CreateAiAnalysisRef {
  ...
  (dc: DataConnect, vars: CreateAiAnalysisVariables): MutationRef<CreateAiAnalysisData, CreateAiAnalysisVariables>;
}
export const createAiAnalysisRef: CreateAiAnalysisRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createAiAnalysisRef:
```typescript
const name = createAiAnalysisRef.operationName;
console.log(name);
```

### Variables
The `CreateAiAnalysis` mutation requires an argument of type `CreateAiAnalysisVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateAiAnalysisVariables {
  organizationId: UUIDString;
  leadId: UUIDString;
  projectId: UUIDString;
  title: string;
  sourceType: string;
  sourceFileName: string;
  language: string;
  provider: string;
  transcriptionModel?: string | null;
  analysisModel: string;
  transcriptJson: string;
  analysisJson: string;
  createdByName: string;
}
```
### Return Type
Recall that executing the `CreateAiAnalysis` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateAiAnalysisData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateAiAnalysisData {
  aiAnalysis_insert: AiAnalysis_Key;
}
```
### Using `CreateAiAnalysis`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createAiAnalysis, CreateAiAnalysisVariables } from '@resiliencesoft/dataconnect';

// The `CreateAiAnalysis` mutation requires an argument of type `CreateAiAnalysisVariables`:
const createAiAnalysisVars: CreateAiAnalysisVariables = {
  organizationId: ..., 
  leadId: ..., 
  projectId: ..., 
  title: ..., 
  sourceType: ..., 
  sourceFileName: ..., 
  language: ..., 
  provider: ..., 
  transcriptionModel: ..., // optional
  analysisModel: ..., 
  transcriptJson: ..., 
  analysisJson: ..., 
  createdByName: ..., 
};

// Call the `createAiAnalysis()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createAiAnalysis(createAiAnalysisVars);
// Variables can be defined inline as well.
const { data } = await createAiAnalysis({ organizationId: ..., leadId: ..., projectId: ..., title: ..., sourceType: ..., sourceFileName: ..., language: ..., provider: ..., transcriptionModel: ..., analysisModel: ..., transcriptJson: ..., analysisJson: ..., createdByName: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createAiAnalysis(dataConnect, createAiAnalysisVars);

console.log(data.aiAnalysis_insert);

// Or, you can use the `Promise` API.
createAiAnalysis(createAiAnalysisVars).then((response) => {
  const data = response.data;
  console.log(data.aiAnalysis_insert);
});
```

### Using `CreateAiAnalysis`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createAiAnalysisRef, CreateAiAnalysisVariables } from '@resiliencesoft/dataconnect';

// The `CreateAiAnalysis` mutation requires an argument of type `CreateAiAnalysisVariables`:
const createAiAnalysisVars: CreateAiAnalysisVariables = {
  organizationId: ..., 
  leadId: ..., 
  projectId: ..., 
  title: ..., 
  sourceType: ..., 
  sourceFileName: ..., 
  language: ..., 
  provider: ..., 
  transcriptionModel: ..., // optional
  analysisModel: ..., 
  transcriptJson: ..., 
  analysisJson: ..., 
  createdByName: ..., 
};

// Call the `createAiAnalysisRef()` function to get a reference to the mutation.
const ref = createAiAnalysisRef(createAiAnalysisVars);
// Variables can be defined inline as well.
const ref = createAiAnalysisRef({ organizationId: ..., leadId: ..., projectId: ..., title: ..., sourceType: ..., sourceFileName: ..., language: ..., provider: ..., transcriptionModel: ..., analysisModel: ..., transcriptJson: ..., analysisJson: ..., createdByName: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createAiAnalysisRef(dataConnect, createAiAnalysisVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.aiAnalysis_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.aiAnalysis_insert);
});
```

## DeleteAiAnalysis
You can execute the `DeleteAiAnalysis` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
deleteAiAnalysis(vars: DeleteAiAnalysisVariables): MutationPromise<DeleteAiAnalysisData, DeleteAiAnalysisVariables>;

interface DeleteAiAnalysisRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteAiAnalysisVariables): MutationRef<DeleteAiAnalysisData, DeleteAiAnalysisVariables>;
}
export const deleteAiAnalysisRef: DeleteAiAnalysisRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteAiAnalysis(dc: DataConnect, vars: DeleteAiAnalysisVariables): MutationPromise<DeleteAiAnalysisData, DeleteAiAnalysisVariables>;

interface DeleteAiAnalysisRef {
  ...
  (dc: DataConnect, vars: DeleteAiAnalysisVariables): MutationRef<DeleteAiAnalysisData, DeleteAiAnalysisVariables>;
}
export const deleteAiAnalysisRef: DeleteAiAnalysisRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteAiAnalysisRef:
```typescript
const name = deleteAiAnalysisRef.operationName;
console.log(name);
```

### Variables
The `DeleteAiAnalysis` mutation requires an argument of type `DeleteAiAnalysisVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteAiAnalysisVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `DeleteAiAnalysis` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteAiAnalysisData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteAiAnalysisData {
  aiAnalysis_delete?: AiAnalysis_Key | null;
}
```
### Using `DeleteAiAnalysis`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteAiAnalysis, DeleteAiAnalysisVariables } from '@resiliencesoft/dataconnect';

// The `DeleteAiAnalysis` mutation requires an argument of type `DeleteAiAnalysisVariables`:
const deleteAiAnalysisVars: DeleteAiAnalysisVariables = {
  id: ..., 
};

// Call the `deleteAiAnalysis()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteAiAnalysis(deleteAiAnalysisVars);
// Variables can be defined inline as well.
const { data } = await deleteAiAnalysis({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteAiAnalysis(dataConnect, deleteAiAnalysisVars);

console.log(data.aiAnalysis_delete);

// Or, you can use the `Promise` API.
deleteAiAnalysis(deleteAiAnalysisVars).then((response) => {
  const data = response.data;
  console.log(data.aiAnalysis_delete);
});
```

### Using `DeleteAiAnalysis`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteAiAnalysisRef, DeleteAiAnalysisVariables } from '@resiliencesoft/dataconnect';

// The `DeleteAiAnalysis` mutation requires an argument of type `DeleteAiAnalysisVariables`:
const deleteAiAnalysisVars: DeleteAiAnalysisVariables = {
  id: ..., 
};

// Call the `deleteAiAnalysisRef()` function to get a reference to the mutation.
const ref = deleteAiAnalysisRef(deleteAiAnalysisVars);
// Variables can be defined inline as well.
const ref = deleteAiAnalysisRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteAiAnalysisRef(dataConnect, deleteAiAnalysisVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.aiAnalysis_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.aiAnalysis_delete);
});
```

## CreateMeeting
You can execute the `CreateMeeting` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createMeeting(vars: CreateMeetingVariables): MutationPromise<CreateMeetingData, CreateMeetingVariables>;

interface CreateMeetingRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateMeetingVariables): MutationRef<CreateMeetingData, CreateMeetingVariables>;
}
export const createMeetingRef: CreateMeetingRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createMeeting(dc: DataConnect, vars: CreateMeetingVariables): MutationPromise<CreateMeetingData, CreateMeetingVariables>;

interface CreateMeetingRef {
  ...
  (dc: DataConnect, vars: CreateMeetingVariables): MutationRef<CreateMeetingData, CreateMeetingVariables>;
}
export const createMeetingRef: CreateMeetingRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createMeetingRef:
```typescript
const name = createMeetingRef.operationName;
console.log(name);
```

### Variables
The `CreateMeeting` mutation requires an argument of type `CreateMeetingVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateMeetingVariables {
  organizationId: UUIDString;
  leadId?: UUIDString | null;
  leadName: string;
  projectId?: UUIDString | null;
  projectName: string;
  title: string;
  status: string;
  source: string;
  language: string;
  durationSeconds: number;
  provider: string;
  transcriptionModel?: string | null;
  analysisModel?: string | null;
  transcriptJson?: string | null;
  createdByName: string;
}
```
### Return Type
Recall that executing the `CreateMeeting` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateMeetingData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateMeetingData {
  meeting_insert: Meeting_Key;
}
```
### Using `CreateMeeting`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createMeeting, CreateMeetingVariables } from '@resiliencesoft/dataconnect';

// The `CreateMeeting` mutation requires an argument of type `CreateMeetingVariables`:
const createMeetingVars: CreateMeetingVariables = {
  organizationId: ..., 
  leadId: ..., // optional
  leadName: ..., 
  projectId: ..., // optional
  projectName: ..., 
  title: ..., 
  status: ..., 
  source: ..., 
  language: ..., 
  durationSeconds: ..., 
  provider: ..., 
  transcriptionModel: ..., // optional
  analysisModel: ..., // optional
  transcriptJson: ..., // optional
  createdByName: ..., 
};

// Call the `createMeeting()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createMeeting(createMeetingVars);
// Variables can be defined inline as well.
const { data } = await createMeeting({ organizationId: ..., leadId: ..., leadName: ..., projectId: ..., projectName: ..., title: ..., status: ..., source: ..., language: ..., durationSeconds: ..., provider: ..., transcriptionModel: ..., analysisModel: ..., transcriptJson: ..., createdByName: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createMeeting(dataConnect, createMeetingVars);

console.log(data.meeting_insert);

// Or, you can use the `Promise` API.
createMeeting(createMeetingVars).then((response) => {
  const data = response.data;
  console.log(data.meeting_insert);
});
```

### Using `CreateMeeting`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createMeetingRef, CreateMeetingVariables } from '@resiliencesoft/dataconnect';

// The `CreateMeeting` mutation requires an argument of type `CreateMeetingVariables`:
const createMeetingVars: CreateMeetingVariables = {
  organizationId: ..., 
  leadId: ..., // optional
  leadName: ..., 
  projectId: ..., // optional
  projectName: ..., 
  title: ..., 
  status: ..., 
  source: ..., 
  language: ..., 
  durationSeconds: ..., 
  provider: ..., 
  transcriptionModel: ..., // optional
  analysisModel: ..., // optional
  transcriptJson: ..., // optional
  createdByName: ..., 
};

// Call the `createMeetingRef()` function to get a reference to the mutation.
const ref = createMeetingRef(createMeetingVars);
// Variables can be defined inline as well.
const ref = createMeetingRef({ organizationId: ..., leadId: ..., leadName: ..., projectId: ..., projectName: ..., title: ..., status: ..., source: ..., language: ..., durationSeconds: ..., provider: ..., transcriptionModel: ..., analysisModel: ..., transcriptJson: ..., createdByName: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createMeetingRef(dataConnect, createMeetingVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.meeting_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.meeting_insert);
});
```

## UpdateMeeting
You can execute the `UpdateMeeting` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateMeeting(vars: UpdateMeetingVariables): MutationPromise<UpdateMeetingData, UpdateMeetingVariables>;

interface UpdateMeetingRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateMeetingVariables): MutationRef<UpdateMeetingData, UpdateMeetingVariables>;
}
export const updateMeetingRef: UpdateMeetingRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateMeeting(dc: DataConnect, vars: UpdateMeetingVariables): MutationPromise<UpdateMeetingData, UpdateMeetingVariables>;

interface UpdateMeetingRef {
  ...
  (dc: DataConnect, vars: UpdateMeetingVariables): MutationRef<UpdateMeetingData, UpdateMeetingVariables>;
}
export const updateMeetingRef: UpdateMeetingRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateMeetingRef:
```typescript
const name = updateMeetingRef.operationName;
console.log(name);
```

### Variables
The `UpdateMeeting` mutation requires an argument of type `UpdateMeetingVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateMeetingVariables {
  id: UUIDString;
  title?: string | null;
  status?: string | null;
  leadId?: UUIDString | null;
  leadName?: string | null;
  projectId?: UUIDString | null;
  projectName?: string | null;
  analysisId?: UUIDString | null;
  summary?: string | null;
  errorMessage?: string | null;
  provider?: string | null;
  transcriptionModel?: string | null;
  analysisModel?: string | null;
  audioStoragePath?: string | null;
  audioFileName?: string | null;
  audioMimeType?: string | null;
  audioBytes?: number | null;
  transcriptJson?: string | null;
  transcriptsJson?: string | null;
  analysisJson?: string | null;
}
```
### Return Type
Recall that executing the `UpdateMeeting` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateMeetingData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateMeetingData {
  meeting_update?: Meeting_Key | null;
}
```
### Using `UpdateMeeting`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateMeeting, UpdateMeetingVariables } from '@resiliencesoft/dataconnect';

// The `UpdateMeeting` mutation requires an argument of type `UpdateMeetingVariables`:
const updateMeetingVars: UpdateMeetingVariables = {
  id: ..., 
  title: ..., // optional
  status: ..., // optional
  leadId: ..., // optional
  leadName: ..., // optional
  projectId: ..., // optional
  projectName: ..., // optional
  analysisId: ..., // optional
  summary: ..., // optional
  errorMessage: ..., // optional
  provider: ..., // optional
  transcriptionModel: ..., // optional
  analysisModel: ..., // optional
  audioStoragePath: ..., // optional
  audioFileName: ..., // optional
  audioMimeType: ..., // optional
  audioBytes: ..., // optional
  transcriptJson: ..., // optional
  transcriptsJson: ..., // optional
  analysisJson: ..., // optional
};

// Call the `updateMeeting()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateMeeting(updateMeetingVars);
// Variables can be defined inline as well.
const { data } = await updateMeeting({ id: ..., title: ..., status: ..., leadId: ..., leadName: ..., projectId: ..., projectName: ..., analysisId: ..., summary: ..., errorMessage: ..., provider: ..., transcriptionModel: ..., analysisModel: ..., audioStoragePath: ..., audioFileName: ..., audioMimeType: ..., audioBytes: ..., transcriptJson: ..., transcriptsJson: ..., analysisJson: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateMeeting(dataConnect, updateMeetingVars);

console.log(data.meeting_update);

// Or, you can use the `Promise` API.
updateMeeting(updateMeetingVars).then((response) => {
  const data = response.data;
  console.log(data.meeting_update);
});
```

### Using `UpdateMeeting`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateMeetingRef, UpdateMeetingVariables } from '@resiliencesoft/dataconnect';

// The `UpdateMeeting` mutation requires an argument of type `UpdateMeetingVariables`:
const updateMeetingVars: UpdateMeetingVariables = {
  id: ..., 
  title: ..., // optional
  status: ..., // optional
  leadId: ..., // optional
  leadName: ..., // optional
  projectId: ..., // optional
  projectName: ..., // optional
  analysisId: ..., // optional
  summary: ..., // optional
  errorMessage: ..., // optional
  provider: ..., // optional
  transcriptionModel: ..., // optional
  analysisModel: ..., // optional
  audioStoragePath: ..., // optional
  audioFileName: ..., // optional
  audioMimeType: ..., // optional
  audioBytes: ..., // optional
  transcriptJson: ..., // optional
  transcriptsJson: ..., // optional
  analysisJson: ..., // optional
};

// Call the `updateMeetingRef()` function to get a reference to the mutation.
const ref = updateMeetingRef(updateMeetingVars);
// Variables can be defined inline as well.
const ref = updateMeetingRef({ id: ..., title: ..., status: ..., leadId: ..., leadName: ..., projectId: ..., projectName: ..., analysisId: ..., summary: ..., errorMessage: ..., provider: ..., transcriptionModel: ..., analysisModel: ..., audioStoragePath: ..., audioFileName: ..., audioMimeType: ..., audioBytes: ..., transcriptJson: ..., transcriptsJson: ..., analysisJson: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateMeetingRef(dataConnect, updateMeetingVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.meeting_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.meeting_update);
});
```

## DeleteMeeting
You can execute the `DeleteMeeting` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
deleteMeeting(vars: DeleteMeetingVariables): MutationPromise<DeleteMeetingData, DeleteMeetingVariables>;

interface DeleteMeetingRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: DeleteMeetingVariables): MutationRef<DeleteMeetingData, DeleteMeetingVariables>;
}
export const deleteMeetingRef: DeleteMeetingRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
deleteMeeting(dc: DataConnect, vars: DeleteMeetingVariables): MutationPromise<DeleteMeetingData, DeleteMeetingVariables>;

interface DeleteMeetingRef {
  ...
  (dc: DataConnect, vars: DeleteMeetingVariables): MutationRef<DeleteMeetingData, DeleteMeetingVariables>;
}
export const deleteMeetingRef: DeleteMeetingRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the deleteMeetingRef:
```typescript
const name = deleteMeetingRef.operationName;
console.log(name);
```

### Variables
The `DeleteMeeting` mutation requires an argument of type `DeleteMeetingVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface DeleteMeetingVariables {
  id: UUIDString;
}
```
### Return Type
Recall that executing the `DeleteMeeting` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `DeleteMeetingData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface DeleteMeetingData {
  meeting_delete?: Meeting_Key | null;
}
```
### Using `DeleteMeeting`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, deleteMeeting, DeleteMeetingVariables } from '@resiliencesoft/dataconnect';

// The `DeleteMeeting` mutation requires an argument of type `DeleteMeetingVariables`:
const deleteMeetingVars: DeleteMeetingVariables = {
  id: ..., 
};

// Call the `deleteMeeting()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await deleteMeeting(deleteMeetingVars);
// Variables can be defined inline as well.
const { data } = await deleteMeeting({ id: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await deleteMeeting(dataConnect, deleteMeetingVars);

console.log(data.meeting_delete);

// Or, you can use the `Promise` API.
deleteMeeting(deleteMeetingVars).then((response) => {
  const data = response.data;
  console.log(data.meeting_delete);
});
```

### Using `DeleteMeeting`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, deleteMeetingRef, DeleteMeetingVariables } from '@resiliencesoft/dataconnect';

// The `DeleteMeeting` mutation requires an argument of type `DeleteMeetingVariables`:
const deleteMeetingVars: DeleteMeetingVariables = {
  id: ..., 
};

// Call the `deleteMeetingRef()` function to get a reference to the mutation.
const ref = deleteMeetingRef(deleteMeetingVars);
// Variables can be defined inline as well.
const ref = deleteMeetingRef({ id: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = deleteMeetingRef(dataConnect, deleteMeetingVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.meeting_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.meeting_delete);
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

## AdminUpsertPlatformAdmin
You can execute the `AdminUpsertPlatformAdmin` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminUpsertPlatformAdmin(vars: AdminUpsertPlatformAdminVariables): MutationPromise<AdminUpsertPlatformAdminData, AdminUpsertPlatformAdminVariables>;

interface AdminUpsertPlatformAdminRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertPlatformAdminVariables): MutationRef<AdminUpsertPlatformAdminData, AdminUpsertPlatformAdminVariables>;
}
export const adminUpsertPlatformAdminRef: AdminUpsertPlatformAdminRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminUpsertPlatformAdmin(dc: DataConnect, vars: AdminUpsertPlatformAdminVariables): MutationPromise<AdminUpsertPlatformAdminData, AdminUpsertPlatformAdminVariables>;

interface AdminUpsertPlatformAdminRef {
  ...
  (dc: DataConnect, vars: AdminUpsertPlatformAdminVariables): MutationRef<AdminUpsertPlatformAdminData, AdminUpsertPlatformAdminVariables>;
}
export const adminUpsertPlatformAdminRef: AdminUpsertPlatformAdminRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminUpsertPlatformAdminRef:
```typescript
const name = adminUpsertPlatformAdminRef.operationName;
console.log(name);
```

### Variables
The `AdminUpsertPlatformAdmin` mutation requires an argument of type `AdminUpsertPlatformAdminVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminUpsertPlatformAdminVariables {
  uid: string;
  email: string;
  name: string;
  active: boolean;
  updatedBy: string;
}
```
### Return Type
Recall that executing the `AdminUpsertPlatformAdmin` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminUpsertPlatformAdminData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminUpsertPlatformAdminData {
  platformAdmin_upsert: PlatformAdmin_Key;
}
```
### Using `AdminUpsertPlatformAdmin`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminUpsertPlatformAdmin, AdminUpsertPlatformAdminVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertPlatformAdmin` mutation requires an argument of type `AdminUpsertPlatformAdminVariables`:
const adminUpsertPlatformAdminVars: AdminUpsertPlatformAdminVariables = {
  uid: ..., 
  email: ..., 
  name: ..., 
  active: ..., 
  updatedBy: ..., 
};

// Call the `adminUpsertPlatformAdmin()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpsertPlatformAdmin(adminUpsertPlatformAdminVars);
// Variables can be defined inline as well.
const { data } = await adminUpsertPlatformAdmin({ uid: ..., email: ..., name: ..., active: ..., updatedBy: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminUpsertPlatformAdmin(dataConnect, adminUpsertPlatformAdminVars);

console.log(data.platformAdmin_upsert);

// Or, you can use the `Promise` API.
adminUpsertPlatformAdmin(adminUpsertPlatformAdminVars).then((response) => {
  const data = response.data;
  console.log(data.platformAdmin_upsert);
});
```

### Using `AdminUpsertPlatformAdmin`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminUpsertPlatformAdminRef, AdminUpsertPlatformAdminVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertPlatformAdmin` mutation requires an argument of type `AdminUpsertPlatformAdminVariables`:
const adminUpsertPlatformAdminVars: AdminUpsertPlatformAdminVariables = {
  uid: ..., 
  email: ..., 
  name: ..., 
  active: ..., 
  updatedBy: ..., 
};

// Call the `adminUpsertPlatformAdminRef()` function to get a reference to the mutation.
const ref = adminUpsertPlatformAdminRef(adminUpsertPlatformAdminVars);
// Variables can be defined inline as well.
const ref = adminUpsertPlatformAdminRef({ uid: ..., email: ..., name: ..., active: ..., updatedBy: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminUpsertPlatformAdminRef(dataConnect, adminUpsertPlatformAdminVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.platformAdmin_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.platformAdmin_upsert);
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
  ownerId: string;
  plan: string;
  status: string;
  industry: string;
  website: string;
  phone: string;
  address: string;
  description: string;
  maxMembers: number;
  maxLeads: number;
  rolePermissionsJson: string;
  updatedBy: string;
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
  ownerId: ..., 
  plan: ..., 
  status: ..., 
  industry: ..., 
  website: ..., 
  phone: ..., 
  address: ..., 
  description: ..., 
  maxMembers: ..., 
  maxLeads: ..., 
  rolePermissionsJson: ..., 
  updatedBy: ..., 
};

// Call the `adminCreateOrganization()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminCreateOrganization(adminCreateOrganizationVars);
// Variables can be defined inline as well.
const { data } = await adminCreateOrganization({ name: ..., slug: ..., ownerId: ..., plan: ..., status: ..., industry: ..., website: ..., phone: ..., address: ..., description: ..., maxMembers: ..., maxLeads: ..., rolePermissionsJson: ..., updatedBy: ..., });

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
  ownerId: ..., 
  plan: ..., 
  status: ..., 
  industry: ..., 
  website: ..., 
  phone: ..., 
  address: ..., 
  description: ..., 
  maxMembers: ..., 
  maxLeads: ..., 
  rolePermissionsJson: ..., 
  updatedBy: ..., 
};

// Call the `adminCreateOrganizationRef()` function to get a reference to the mutation.
const ref = adminCreateOrganizationRef(adminCreateOrganizationVars);
// Variables can be defined inline as well.
const ref = adminCreateOrganizationRef({ name: ..., slug: ..., ownerId: ..., plan: ..., status: ..., industry: ..., website: ..., phone: ..., address: ..., description: ..., maxMembers: ..., maxLeads: ..., rolePermissionsJson: ..., updatedBy: ..., });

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

## AdminUpdateOrganization
You can execute the `AdminUpdateOrganization` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminUpdateOrganization(vars: AdminUpdateOrganizationVariables): MutationPromise<AdminUpdateOrganizationData, AdminUpdateOrganizationVariables>;

interface AdminUpdateOrganizationRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpdateOrganizationVariables): MutationRef<AdminUpdateOrganizationData, AdminUpdateOrganizationVariables>;
}
export const adminUpdateOrganizationRef: AdminUpdateOrganizationRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminUpdateOrganization(dc: DataConnect, vars: AdminUpdateOrganizationVariables): MutationPromise<AdminUpdateOrganizationData, AdminUpdateOrganizationVariables>;

interface AdminUpdateOrganizationRef {
  ...
  (dc: DataConnect, vars: AdminUpdateOrganizationVariables): MutationRef<AdminUpdateOrganizationData, AdminUpdateOrganizationVariables>;
}
export const adminUpdateOrganizationRef: AdminUpdateOrganizationRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminUpdateOrganizationRef:
```typescript
const name = adminUpdateOrganizationRef.operationName;
console.log(name);
```

### Variables
The `AdminUpdateOrganization` mutation requires an argument of type `AdminUpdateOrganizationVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminUpdateOrganizationVariables {
  id: UUIDString;
  name?: string | null;
  plan?: string | null;
  status?: string | null;
  industry?: string | null;
  website?: string | null;
  phone?: string | null;
  address?: string | null;
  description?: string | null;
  maxMembers?: number | null;
  maxLeads?: number | null;
  memberCount?: number | null;
  rolePermissionsJson?: string | null;
  updatedBy: string;
}
```
### Return Type
Recall that executing the `AdminUpdateOrganization` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminUpdateOrganizationData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminUpdateOrganizationData {
  organization_update?: Organization_Key | null;
}
```
### Using `AdminUpdateOrganization`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminUpdateOrganization, AdminUpdateOrganizationVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpdateOrganization` mutation requires an argument of type `AdminUpdateOrganizationVariables`:
const adminUpdateOrganizationVars: AdminUpdateOrganizationVariables = {
  id: ..., 
  name: ..., // optional
  plan: ..., // optional
  status: ..., // optional
  industry: ..., // optional
  website: ..., // optional
  phone: ..., // optional
  address: ..., // optional
  description: ..., // optional
  maxMembers: ..., // optional
  maxLeads: ..., // optional
  memberCount: ..., // optional
  rolePermissionsJson: ..., // optional
  updatedBy: ..., 
};

// Call the `adminUpdateOrganization()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpdateOrganization(adminUpdateOrganizationVars);
// Variables can be defined inline as well.
const { data } = await adminUpdateOrganization({ id: ..., name: ..., plan: ..., status: ..., industry: ..., website: ..., phone: ..., address: ..., description: ..., maxMembers: ..., maxLeads: ..., memberCount: ..., rolePermissionsJson: ..., updatedBy: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminUpdateOrganization(dataConnect, adminUpdateOrganizationVars);

console.log(data.organization_update);

// Or, you can use the `Promise` API.
adminUpdateOrganization(adminUpdateOrganizationVars).then((response) => {
  const data = response.data;
  console.log(data.organization_update);
});
```

### Using `AdminUpdateOrganization`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminUpdateOrganizationRef, AdminUpdateOrganizationVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpdateOrganization` mutation requires an argument of type `AdminUpdateOrganizationVariables`:
const adminUpdateOrganizationVars: AdminUpdateOrganizationVariables = {
  id: ..., 
  name: ..., // optional
  plan: ..., // optional
  status: ..., // optional
  industry: ..., // optional
  website: ..., // optional
  phone: ..., // optional
  address: ..., // optional
  description: ..., // optional
  maxMembers: ..., // optional
  maxLeads: ..., // optional
  memberCount: ..., // optional
  rolePermissionsJson: ..., // optional
  updatedBy: ..., 
};

// Call the `adminUpdateOrganizationRef()` function to get a reference to the mutation.
const ref = adminUpdateOrganizationRef(adminUpdateOrganizationVars);
// Variables can be defined inline as well.
const ref = adminUpdateOrganizationRef({ id: ..., name: ..., plan: ..., status: ..., industry: ..., website: ..., phone: ..., address: ..., description: ..., maxMembers: ..., maxLeads: ..., memberCount: ..., rolePermissionsJson: ..., updatedBy: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminUpdateOrganizationRef(dataConnect, adminUpdateOrganizationVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.organization_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.organization_update);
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
  name: string;
  email: string;
  role: string;
  permissionsJson: string;
  status: string;
  invitedBy?: string | null;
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
  name: ..., 
  email: ..., 
  role: ..., 
  permissionsJson: ..., 
  status: ..., 
  invitedBy: ..., // optional
};

// Call the `adminUpsertMember()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpsertMember(adminUpsertMemberVars);
// Variables can be defined inline as well.
const { data } = await adminUpsertMember({ organizationId: ..., userUid: ..., name: ..., email: ..., role: ..., permissionsJson: ..., status: ..., invitedBy: ..., });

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
  name: ..., 
  email: ..., 
  role: ..., 
  permissionsJson: ..., 
  status: ..., 
  invitedBy: ..., // optional
};

// Call the `adminUpsertMemberRef()` function to get a reference to the mutation.
const ref = adminUpsertMemberRef(adminUpsertMemberVars);
// Variables can be defined inline as well.
const ref = adminUpsertMemberRef({ organizationId: ..., userUid: ..., name: ..., email: ..., role: ..., permissionsJson: ..., status: ..., invitedBy: ..., });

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

## AdminUpsertInvitation
You can execute the `AdminUpsertInvitation` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminUpsertInvitation(vars: AdminUpsertInvitationVariables): MutationPromise<AdminUpsertInvitationData, AdminUpsertInvitationVariables>;

interface AdminUpsertInvitationRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpsertInvitationVariables): MutationRef<AdminUpsertInvitationData, AdminUpsertInvitationVariables>;
}
export const adminUpsertInvitationRef: AdminUpsertInvitationRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminUpsertInvitation(dc: DataConnect, vars: AdminUpsertInvitationVariables): MutationPromise<AdminUpsertInvitationData, AdminUpsertInvitationVariables>;

interface AdminUpsertInvitationRef {
  ...
  (dc: DataConnect, vars: AdminUpsertInvitationVariables): MutationRef<AdminUpsertInvitationData, AdminUpsertInvitationVariables>;
}
export const adminUpsertInvitationRef: AdminUpsertInvitationRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminUpsertInvitationRef:
```typescript
const name = adminUpsertInvitationRef.operationName;
console.log(name);
```

### Variables
The `AdminUpsertInvitation` mutation requires an argument of type `AdminUpsertInvitationVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminUpsertInvitationVariables {
  id: string;
  organizationId: UUIDString;
  organizationName: string;
  email: string;
  role: string;
  status: string;
  invitedBy: string;
  invitedByName: string;
  expiresAt: TimestampString;
}
```
### Return Type
Recall that executing the `AdminUpsertInvitation` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminUpsertInvitationData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminUpsertInvitationData {
  invitation_upsert: Invitation_Key;
}
```
### Using `AdminUpsertInvitation`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminUpsertInvitation, AdminUpsertInvitationVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertInvitation` mutation requires an argument of type `AdminUpsertInvitationVariables`:
const adminUpsertInvitationVars: AdminUpsertInvitationVariables = {
  id: ..., 
  organizationId: ..., 
  organizationName: ..., 
  email: ..., 
  role: ..., 
  status: ..., 
  invitedBy: ..., 
  invitedByName: ..., 
  expiresAt: ..., 
};

// Call the `adminUpsertInvitation()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpsertInvitation(adminUpsertInvitationVars);
// Variables can be defined inline as well.
const { data } = await adminUpsertInvitation({ id: ..., organizationId: ..., organizationName: ..., email: ..., role: ..., status: ..., invitedBy: ..., invitedByName: ..., expiresAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminUpsertInvitation(dataConnect, adminUpsertInvitationVars);

console.log(data.invitation_upsert);

// Or, you can use the `Promise` API.
adminUpsertInvitation(adminUpsertInvitationVars).then((response) => {
  const data = response.data;
  console.log(data.invitation_upsert);
});
```

### Using `AdminUpsertInvitation`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminUpsertInvitationRef, AdminUpsertInvitationVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpsertInvitation` mutation requires an argument of type `AdminUpsertInvitationVariables`:
const adminUpsertInvitationVars: AdminUpsertInvitationVariables = {
  id: ..., 
  organizationId: ..., 
  organizationName: ..., 
  email: ..., 
  role: ..., 
  status: ..., 
  invitedBy: ..., 
  invitedByName: ..., 
  expiresAt: ..., 
};

// Call the `adminUpsertInvitationRef()` function to get a reference to the mutation.
const ref = adminUpsertInvitationRef(adminUpsertInvitationVars);
// Variables can be defined inline as well.
const ref = adminUpsertInvitationRef({ id: ..., organizationId: ..., organizationName: ..., email: ..., role: ..., status: ..., invitedBy: ..., invitedByName: ..., expiresAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminUpsertInvitationRef(dataConnect, adminUpsertInvitationVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.invitation_upsert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.invitation_upsert);
});
```

## AdminUpdateInvitationStatus
You can execute the `AdminUpdateInvitationStatus` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminUpdateInvitationStatus(vars: AdminUpdateInvitationStatusVariables): MutationPromise<AdminUpdateInvitationStatusData, AdminUpdateInvitationStatusVariables>;

interface AdminUpdateInvitationStatusRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpdateInvitationStatusVariables): MutationRef<AdminUpdateInvitationStatusData, AdminUpdateInvitationStatusVariables>;
}
export const adminUpdateInvitationStatusRef: AdminUpdateInvitationStatusRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminUpdateInvitationStatus(dc: DataConnect, vars: AdminUpdateInvitationStatusVariables): MutationPromise<AdminUpdateInvitationStatusData, AdminUpdateInvitationStatusVariables>;

interface AdminUpdateInvitationStatusRef {
  ...
  (dc: DataConnect, vars: AdminUpdateInvitationStatusVariables): MutationRef<AdminUpdateInvitationStatusData, AdminUpdateInvitationStatusVariables>;
}
export const adminUpdateInvitationStatusRef: AdminUpdateInvitationStatusRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminUpdateInvitationStatusRef:
```typescript
const name = adminUpdateInvitationStatusRef.operationName;
console.log(name);
```

### Variables
The `AdminUpdateInvitationStatus` mutation requires an argument of type `AdminUpdateInvitationStatusVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminUpdateInvitationStatusVariables {
  id: string;
  status: string;
}
```
### Return Type
Recall that executing the `AdminUpdateInvitationStatus` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminUpdateInvitationStatusData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminUpdateInvitationStatusData {
  invitation_update?: Invitation_Key | null;
}
```
### Using `AdminUpdateInvitationStatus`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminUpdateInvitationStatus, AdminUpdateInvitationStatusVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpdateInvitationStatus` mutation requires an argument of type `AdminUpdateInvitationStatusVariables`:
const adminUpdateInvitationStatusVars: AdminUpdateInvitationStatusVariables = {
  id: ..., 
  status: ..., 
};

// Call the `adminUpdateInvitationStatus()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpdateInvitationStatus(adminUpdateInvitationStatusVars);
// Variables can be defined inline as well.
const { data } = await adminUpdateInvitationStatus({ id: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminUpdateInvitationStatus(dataConnect, adminUpdateInvitationStatusVars);

console.log(data.invitation_update);

// Or, you can use the `Promise` API.
adminUpdateInvitationStatus(adminUpdateInvitationStatusVars).then((response) => {
  const data = response.data;
  console.log(data.invitation_update);
});
```

### Using `AdminUpdateInvitationStatus`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminUpdateInvitationStatusRef, AdminUpdateInvitationStatusVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpdateInvitationStatus` mutation requires an argument of type `AdminUpdateInvitationStatusVariables`:
const adminUpdateInvitationStatusVars: AdminUpdateInvitationStatusVariables = {
  id: ..., 
  status: ..., 
};

// Call the `adminUpdateInvitationStatusRef()` function to get a reference to the mutation.
const ref = adminUpdateInvitationStatusRef(adminUpdateInvitationStatusVars);
// Variables can be defined inline as well.
const ref = adminUpdateInvitationStatusRef({ id: ..., status: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminUpdateInvitationStatusRef(dataConnect, adminUpdateInvitationStatusVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.invitation_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.invitation_update);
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
  leadId?: string | null;
  projectId?: string | null;
  actorId?: string | null;
  actorName: string;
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
  actorId: ..., // optional
  actorName: ..., 
  summary: ..., 
};

// Call the `adminInsertActivityLog()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminInsertActivityLog(adminInsertActivityLogVars);
// Variables can be defined inline as well.
const { data } = await adminInsertActivityLog({ organizationId: ..., action: ..., entityType: ..., entityId: ..., leadId: ..., projectId: ..., actorId: ..., actorName: ..., summary: ..., });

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
  actorId: ..., // optional
  actorName: ..., 
  summary: ..., 
};

// Call the `adminInsertActivityLogRef()` function to get a reference to the mutation.
const ref = adminInsertActivityLogRef(adminInsertActivityLogVars);
// Variables can be defined inline as well.
const ref = adminInsertActivityLogRef({ organizationId: ..., action: ..., entityType: ..., entityId: ..., leadId: ..., projectId: ..., actorId: ..., actorName: ..., summary: ..., });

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

## AdminDeleteLeadCascade
You can execute the `AdminDeleteLeadCascade` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminDeleteLeadCascade(vars: AdminDeleteLeadCascadeVariables): MutationPromise<AdminDeleteLeadCascadeData, AdminDeleteLeadCascadeVariables>;

interface AdminDeleteLeadCascadeRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminDeleteLeadCascadeVariables): MutationRef<AdminDeleteLeadCascadeData, AdminDeleteLeadCascadeVariables>;
}
export const adminDeleteLeadCascadeRef: AdminDeleteLeadCascadeRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminDeleteLeadCascade(dc: DataConnect, vars: AdminDeleteLeadCascadeVariables): MutationPromise<AdminDeleteLeadCascadeData, AdminDeleteLeadCascadeVariables>;

interface AdminDeleteLeadCascadeRef {
  ...
  (dc: DataConnect, vars: AdminDeleteLeadCascadeVariables): MutationRef<AdminDeleteLeadCascadeData, AdminDeleteLeadCascadeVariables>;
}
export const adminDeleteLeadCascadeRef: AdminDeleteLeadCascadeRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminDeleteLeadCascadeRef:
```typescript
const name = adminDeleteLeadCascadeRef.operationName;
console.log(name);
```

### Variables
The `AdminDeleteLeadCascade` mutation requires an argument of type `AdminDeleteLeadCascadeVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminDeleteLeadCascadeVariables {
  leadId: UUIDString;
}
```
### Return Type
Recall that executing the `AdminDeleteLeadCascade` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminDeleteLeadCascadeData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminDeleteLeadCascadeData {
  aiAnalysis_deleteMany: number;
  project_deleteMany: number;
  leadNote_deleteMany: number;
  lead_delete?: Lead_Key | null;
}
```
### Using `AdminDeleteLeadCascade`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminDeleteLeadCascade, AdminDeleteLeadCascadeVariables } from '@resiliencesoft/dataconnect';

// The `AdminDeleteLeadCascade` mutation requires an argument of type `AdminDeleteLeadCascadeVariables`:
const adminDeleteLeadCascadeVars: AdminDeleteLeadCascadeVariables = {
  leadId: ..., 
};

// Call the `adminDeleteLeadCascade()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminDeleteLeadCascade(adminDeleteLeadCascadeVars);
// Variables can be defined inline as well.
const { data } = await adminDeleteLeadCascade({ leadId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminDeleteLeadCascade(dataConnect, adminDeleteLeadCascadeVars);

console.log(data.aiAnalysis_deleteMany);
console.log(data.project_deleteMany);
console.log(data.leadNote_deleteMany);
console.log(data.lead_delete);

// Or, you can use the `Promise` API.
adminDeleteLeadCascade(adminDeleteLeadCascadeVars).then((response) => {
  const data = response.data;
  console.log(data.aiAnalysis_deleteMany);
  console.log(data.project_deleteMany);
  console.log(data.leadNote_deleteMany);
  console.log(data.lead_delete);
});
```

### Using `AdminDeleteLeadCascade`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminDeleteLeadCascadeRef, AdminDeleteLeadCascadeVariables } from '@resiliencesoft/dataconnect';

// The `AdminDeleteLeadCascade` mutation requires an argument of type `AdminDeleteLeadCascadeVariables`:
const adminDeleteLeadCascadeVars: AdminDeleteLeadCascadeVariables = {
  leadId: ..., 
};

// Call the `adminDeleteLeadCascadeRef()` function to get a reference to the mutation.
const ref = adminDeleteLeadCascadeRef(adminDeleteLeadCascadeVars);
// Variables can be defined inline as well.
const ref = adminDeleteLeadCascadeRef({ leadId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminDeleteLeadCascadeRef(dataConnect, adminDeleteLeadCascadeVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.aiAnalysis_deleteMany);
console.log(data.project_deleteMany);
console.log(data.leadNote_deleteMany);
console.log(data.lead_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.aiAnalysis_deleteMany);
  console.log(data.project_deleteMany);
  console.log(data.leadNote_deleteMany);
  console.log(data.lead_delete);
});
```

## AdminDeleteProjectCascade
You can execute the `AdminDeleteProjectCascade` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminDeleteProjectCascade(vars: AdminDeleteProjectCascadeVariables): MutationPromise<AdminDeleteProjectCascadeData, AdminDeleteProjectCascadeVariables>;

interface AdminDeleteProjectCascadeRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminDeleteProjectCascadeVariables): MutationRef<AdminDeleteProjectCascadeData, AdminDeleteProjectCascadeVariables>;
}
export const adminDeleteProjectCascadeRef: AdminDeleteProjectCascadeRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminDeleteProjectCascade(dc: DataConnect, vars: AdminDeleteProjectCascadeVariables): MutationPromise<AdminDeleteProjectCascadeData, AdminDeleteProjectCascadeVariables>;

interface AdminDeleteProjectCascadeRef {
  ...
  (dc: DataConnect, vars: AdminDeleteProjectCascadeVariables): MutationRef<AdminDeleteProjectCascadeData, AdminDeleteProjectCascadeVariables>;
}
export const adminDeleteProjectCascadeRef: AdminDeleteProjectCascadeRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminDeleteProjectCascadeRef:
```typescript
const name = adminDeleteProjectCascadeRef.operationName;
console.log(name);
```

### Variables
The `AdminDeleteProjectCascade` mutation requires an argument of type `AdminDeleteProjectCascadeVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminDeleteProjectCascadeVariables {
  projectId: UUIDString;
}
```
### Return Type
Recall that executing the `AdminDeleteProjectCascade` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminDeleteProjectCascadeData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminDeleteProjectCascadeData {
  aiAnalysis_deleteMany: number;
  project_delete?: Project_Key | null;
}
```
### Using `AdminDeleteProjectCascade`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminDeleteProjectCascade, AdminDeleteProjectCascadeVariables } from '@resiliencesoft/dataconnect';

// The `AdminDeleteProjectCascade` mutation requires an argument of type `AdminDeleteProjectCascadeVariables`:
const adminDeleteProjectCascadeVars: AdminDeleteProjectCascadeVariables = {
  projectId: ..., 
};

// Call the `adminDeleteProjectCascade()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminDeleteProjectCascade(adminDeleteProjectCascadeVars);
// Variables can be defined inline as well.
const { data } = await adminDeleteProjectCascade({ projectId: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminDeleteProjectCascade(dataConnect, adminDeleteProjectCascadeVars);

console.log(data.aiAnalysis_deleteMany);
console.log(data.project_delete);

// Or, you can use the `Promise` API.
adminDeleteProjectCascade(adminDeleteProjectCascadeVars).then((response) => {
  const data = response.data;
  console.log(data.aiAnalysis_deleteMany);
  console.log(data.project_delete);
});
```

### Using `AdminDeleteProjectCascade`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminDeleteProjectCascadeRef, AdminDeleteProjectCascadeVariables } from '@resiliencesoft/dataconnect';

// The `AdminDeleteProjectCascade` mutation requires an argument of type `AdminDeleteProjectCascadeVariables`:
const adminDeleteProjectCascadeVars: AdminDeleteProjectCascadeVariables = {
  projectId: ..., 
};

// Call the `adminDeleteProjectCascadeRef()` function to get a reference to the mutation.
const ref = adminDeleteProjectCascadeRef(adminDeleteProjectCascadeVars);
// Variables can be defined inline as well.
const ref = adminDeleteProjectCascadeRef({ projectId: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminDeleteProjectCascadeRef(dataConnect, adminDeleteProjectCascadeVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.aiAnalysis_deleteMany);
console.log(data.project_delete);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.aiAnalysis_deleteMany);
  console.log(data.project_delete);
});
```

## AdminInsertMeetingJob
You can execute the `AdminInsertMeetingJob` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminInsertMeetingJob(vars: AdminInsertMeetingJobVariables): MutationPromise<AdminInsertMeetingJobData, AdminInsertMeetingJobVariables>;

interface AdminInsertMeetingJobRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminInsertMeetingJobVariables): MutationRef<AdminInsertMeetingJobData, AdminInsertMeetingJobVariables>;
}
export const adminInsertMeetingJobRef: AdminInsertMeetingJobRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminInsertMeetingJob(dc: DataConnect, vars: AdminInsertMeetingJobVariables): MutationPromise<AdminInsertMeetingJobData, AdminInsertMeetingJobVariables>;

interface AdminInsertMeetingJobRef {
  ...
  (dc: DataConnect, vars: AdminInsertMeetingJobVariables): MutationRef<AdminInsertMeetingJobData, AdminInsertMeetingJobVariables>;
}
export const adminInsertMeetingJobRef: AdminInsertMeetingJobRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminInsertMeetingJobRef:
```typescript
const name = adminInsertMeetingJobRef.operationName;
console.log(name);
```

### Variables
The `AdminInsertMeetingJob` mutation requires an argument of type `AdminInsertMeetingJobVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminInsertMeetingJobVariables {
  organizationId: UUIDString;
  meetingId: UUIDString;
  idempotencyKey: string;
  triggeredBy: string;
}
```
### Return Type
Recall that executing the `AdminInsertMeetingJob` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminInsertMeetingJobData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminInsertMeetingJobData {
  meetingProcessingJob_insert: MeetingProcessingJob_Key;
}
```
### Using `AdminInsertMeetingJob`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminInsertMeetingJob, AdminInsertMeetingJobVariables } from '@resiliencesoft/dataconnect';

// The `AdminInsertMeetingJob` mutation requires an argument of type `AdminInsertMeetingJobVariables`:
const adminInsertMeetingJobVars: AdminInsertMeetingJobVariables = {
  organizationId: ..., 
  meetingId: ..., 
  idempotencyKey: ..., 
  triggeredBy: ..., 
};

// Call the `adminInsertMeetingJob()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminInsertMeetingJob(adminInsertMeetingJobVars);
// Variables can be defined inline as well.
const { data } = await adminInsertMeetingJob({ organizationId: ..., meetingId: ..., idempotencyKey: ..., triggeredBy: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminInsertMeetingJob(dataConnect, adminInsertMeetingJobVars);

console.log(data.meetingProcessingJob_insert);

// Or, you can use the `Promise` API.
adminInsertMeetingJob(adminInsertMeetingJobVars).then((response) => {
  const data = response.data;
  console.log(data.meetingProcessingJob_insert);
});
```

### Using `AdminInsertMeetingJob`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminInsertMeetingJobRef, AdminInsertMeetingJobVariables } from '@resiliencesoft/dataconnect';

// The `AdminInsertMeetingJob` mutation requires an argument of type `AdminInsertMeetingJobVariables`:
const adminInsertMeetingJobVars: AdminInsertMeetingJobVariables = {
  organizationId: ..., 
  meetingId: ..., 
  idempotencyKey: ..., 
  triggeredBy: ..., 
};

// Call the `adminInsertMeetingJobRef()` function to get a reference to the mutation.
const ref = adminInsertMeetingJobRef(adminInsertMeetingJobVars);
// Variables can be defined inline as well.
const ref = adminInsertMeetingJobRef({ organizationId: ..., meetingId: ..., idempotencyKey: ..., triggeredBy: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminInsertMeetingJobRef(dataConnect, adminInsertMeetingJobVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.meetingProcessingJob_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.meetingProcessingJob_insert);
});
```

## AdminUpdateMeetingJob
You can execute the `AdminUpdateMeetingJob` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
adminUpdateMeetingJob(vars: AdminUpdateMeetingJobVariables): MutationPromise<AdminUpdateMeetingJobData, AdminUpdateMeetingJobVariables>;

interface AdminUpdateMeetingJobRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: AdminUpdateMeetingJobVariables): MutationRef<AdminUpdateMeetingJobData, AdminUpdateMeetingJobVariables>;
}
export const adminUpdateMeetingJobRef: AdminUpdateMeetingJobRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
adminUpdateMeetingJob(dc: DataConnect, vars: AdminUpdateMeetingJobVariables): MutationPromise<AdminUpdateMeetingJobData, AdminUpdateMeetingJobVariables>;

interface AdminUpdateMeetingJobRef {
  ...
  (dc: DataConnect, vars: AdminUpdateMeetingJobVariables): MutationRef<AdminUpdateMeetingJobData, AdminUpdateMeetingJobVariables>;
}
export const adminUpdateMeetingJobRef: AdminUpdateMeetingJobRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the adminUpdateMeetingJobRef:
```typescript
const name = adminUpdateMeetingJobRef.operationName;
console.log(name);
```

### Variables
The `AdminUpdateMeetingJob` mutation requires an argument of type `AdminUpdateMeetingJobVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface AdminUpdateMeetingJobVariables {
  id: UUIDString;
  status?: string | null;
  attempts?: number | null;
  errorMessage?: string | null;
  startedAt?: TimestampString | null;
  completedAt?: TimestampString | null;
}
```
### Return Type
Recall that executing the `AdminUpdateMeetingJob` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `AdminUpdateMeetingJobData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface AdminUpdateMeetingJobData {
  meetingProcessingJob_update?: MeetingProcessingJob_Key | null;
}
```
### Using `AdminUpdateMeetingJob`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, adminUpdateMeetingJob, AdminUpdateMeetingJobVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpdateMeetingJob` mutation requires an argument of type `AdminUpdateMeetingJobVariables`:
const adminUpdateMeetingJobVars: AdminUpdateMeetingJobVariables = {
  id: ..., 
  status: ..., // optional
  attempts: ..., // optional
  errorMessage: ..., // optional
  startedAt: ..., // optional
  completedAt: ..., // optional
};

// Call the `adminUpdateMeetingJob()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpdateMeetingJob(adminUpdateMeetingJobVars);
// Variables can be defined inline as well.
const { data } = await adminUpdateMeetingJob({ id: ..., status: ..., attempts: ..., errorMessage: ..., startedAt: ..., completedAt: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await adminUpdateMeetingJob(dataConnect, adminUpdateMeetingJobVars);

console.log(data.meetingProcessingJob_update);

// Or, you can use the `Promise` API.
adminUpdateMeetingJob(adminUpdateMeetingJobVars).then((response) => {
  const data = response.data;
  console.log(data.meetingProcessingJob_update);
});
```

### Using `AdminUpdateMeetingJob`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, adminUpdateMeetingJobRef, AdminUpdateMeetingJobVariables } from '@resiliencesoft/dataconnect';

// The `AdminUpdateMeetingJob` mutation requires an argument of type `AdminUpdateMeetingJobVariables`:
const adminUpdateMeetingJobVars: AdminUpdateMeetingJobVariables = {
  id: ..., 
  status: ..., // optional
  attempts: ..., // optional
  errorMessage: ..., // optional
  startedAt: ..., // optional
  completedAt: ..., // optional
};

// Call the `adminUpdateMeetingJobRef()` function to get a reference to the mutation.
const ref = adminUpdateMeetingJobRef(adminUpdateMeetingJobVars);
// Variables can be defined inline as well.
const ref = adminUpdateMeetingJobRef({ id: ..., status: ..., attempts: ..., errorMessage: ..., startedAt: ..., completedAt: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = adminUpdateMeetingJobRef(dataConnect, adminUpdateMeetingJobVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.meetingProcessingJob_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.meetingProcessingJob_update);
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
  updatedBy: string;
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
  updatedBy: ..., 
};

// Call the `adminUpsertRolePermission()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await adminUpsertRolePermission(adminUpsertRolePermissionVars);
// Variables can be defined inline as well.
const { data } = await adminUpsertRolePermission({ organizationId: ..., role: ..., permission: ..., allowed: ..., updatedBy: ..., });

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
  updatedBy: ..., 
};

// Call the `adminUpsertRolePermissionRef()` function to get a reference to the mutation.
const ref = adminUpsertRolePermissionRef(adminUpsertRolePermissionVars);
// Variables can be defined inline as well.
const ref = adminUpsertRolePermissionRef({ organizationId: ..., role: ..., permission: ..., allowed: ..., updatedBy: ..., });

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

## CreateProjectPlan
You can execute the `CreateProjectPlan` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createProjectPlan(vars: CreateProjectPlanVariables): MutationPromise<CreateProjectPlanData, CreateProjectPlanVariables>;

interface CreateProjectPlanRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateProjectPlanVariables): MutationRef<CreateProjectPlanData, CreateProjectPlanVariables>;
}
export const createProjectPlanRef: CreateProjectPlanRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createProjectPlan(dc: DataConnect, vars: CreateProjectPlanVariables): MutationPromise<CreateProjectPlanData, CreateProjectPlanVariables>;

interface CreateProjectPlanRef {
  ...
  (dc: DataConnect, vars: CreateProjectPlanVariables): MutationRef<CreateProjectPlanData, CreateProjectPlanVariables>;
}
export const createProjectPlanRef: CreateProjectPlanRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createProjectPlanRef:
```typescript
const name = createProjectPlanRef.operationName;
console.log(name);
```

### Variables
The `CreateProjectPlan` mutation requires an argument of type `CreateProjectPlanVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateProjectPlanVariables {
  organizationId: UUIDString;
  projectId: UUIDString;
  version: number;
  title: string;
  summary: string;
  planJson: string;
  sourceMeetingIdsJson: string;
  sourceAnalysisIdsJson: string;
  instructions: string;
  provider: string;
  model: string;
  generatedBy: string;
  parentPlanId?: UUIDString | null;
  createdBy: string;
  createdByName: string;
}
```
### Return Type
Recall that executing the `CreateProjectPlan` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateProjectPlanData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateProjectPlanData {
  projectPlan_insert: ProjectPlan_Key;
}
```
### Using `CreateProjectPlan`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createProjectPlan, CreateProjectPlanVariables } from '@resiliencesoft/dataconnect';

// The `CreateProjectPlan` mutation requires an argument of type `CreateProjectPlanVariables`:
const createProjectPlanVars: CreateProjectPlanVariables = {
  organizationId: ..., 
  projectId: ..., 
  version: ..., 
  title: ..., 
  summary: ..., 
  planJson: ..., 
  sourceMeetingIdsJson: ..., 
  sourceAnalysisIdsJson: ..., 
  instructions: ..., 
  provider: ..., 
  model: ..., 
  generatedBy: ..., 
  parentPlanId: ..., // optional
  createdBy: ..., 
  createdByName: ..., 
};

// Call the `createProjectPlan()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createProjectPlan(createProjectPlanVars);
// Variables can be defined inline as well.
const { data } = await createProjectPlan({ organizationId: ..., projectId: ..., version: ..., title: ..., summary: ..., planJson: ..., sourceMeetingIdsJson: ..., sourceAnalysisIdsJson: ..., instructions: ..., provider: ..., model: ..., generatedBy: ..., parentPlanId: ..., createdBy: ..., createdByName: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createProjectPlan(dataConnect, createProjectPlanVars);

console.log(data.projectPlan_insert);

// Or, you can use the `Promise` API.
createProjectPlan(createProjectPlanVars).then((response) => {
  const data = response.data;
  console.log(data.projectPlan_insert);
});
```

### Using `CreateProjectPlan`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createProjectPlanRef, CreateProjectPlanVariables } from '@resiliencesoft/dataconnect';

// The `CreateProjectPlan` mutation requires an argument of type `CreateProjectPlanVariables`:
const createProjectPlanVars: CreateProjectPlanVariables = {
  organizationId: ..., 
  projectId: ..., 
  version: ..., 
  title: ..., 
  summary: ..., 
  planJson: ..., 
  sourceMeetingIdsJson: ..., 
  sourceAnalysisIdsJson: ..., 
  instructions: ..., 
  provider: ..., 
  model: ..., 
  generatedBy: ..., 
  parentPlanId: ..., // optional
  createdBy: ..., 
  createdByName: ..., 
};

// Call the `createProjectPlanRef()` function to get a reference to the mutation.
const ref = createProjectPlanRef(createProjectPlanVars);
// Variables can be defined inline as well.
const ref = createProjectPlanRef({ organizationId: ..., projectId: ..., version: ..., title: ..., summary: ..., planJson: ..., sourceMeetingIdsJson: ..., sourceAnalysisIdsJson: ..., instructions: ..., provider: ..., model: ..., generatedBy: ..., parentPlanId: ..., createdBy: ..., createdByName: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createProjectPlanRef(dataConnect, createProjectPlanVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.projectPlan_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.projectPlan_insert);
});
```

## UpdateProjectPlanStatus
You can execute the `UpdateProjectPlanStatus` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
updateProjectPlanStatus(vars: UpdateProjectPlanStatusVariables): MutationPromise<UpdateProjectPlanStatusData, UpdateProjectPlanStatusVariables>;

interface UpdateProjectPlanStatusRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: UpdateProjectPlanStatusVariables): MutationRef<UpdateProjectPlanStatusData, UpdateProjectPlanStatusVariables>;
}
export const updateProjectPlanStatusRef: UpdateProjectPlanStatusRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
updateProjectPlanStatus(dc: DataConnect, vars: UpdateProjectPlanStatusVariables): MutationPromise<UpdateProjectPlanStatusData, UpdateProjectPlanStatusVariables>;

interface UpdateProjectPlanStatusRef {
  ...
  (dc: DataConnect, vars: UpdateProjectPlanStatusVariables): MutationRef<UpdateProjectPlanStatusData, UpdateProjectPlanStatusVariables>;
}
export const updateProjectPlanStatusRef: UpdateProjectPlanStatusRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the updateProjectPlanStatusRef:
```typescript
const name = updateProjectPlanStatusRef.operationName;
console.log(name);
```

### Variables
The `UpdateProjectPlanStatus` mutation requires an argument of type `UpdateProjectPlanStatusVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface UpdateProjectPlanStatusVariables {
  id: UUIDString;
  status: string;
  title?: string | null;
  updatedBy: string;
}
```
### Return Type
Recall that executing the `UpdateProjectPlanStatus` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `UpdateProjectPlanStatusData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface UpdateProjectPlanStatusData {
  projectPlan_update?: ProjectPlan_Key | null;
}
```
### Using `UpdateProjectPlanStatus`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, updateProjectPlanStatus, UpdateProjectPlanStatusVariables } from '@resiliencesoft/dataconnect';

// The `UpdateProjectPlanStatus` mutation requires an argument of type `UpdateProjectPlanStatusVariables`:
const updateProjectPlanStatusVars: UpdateProjectPlanStatusVariables = {
  id: ..., 
  status: ..., 
  title: ..., // optional
  updatedBy: ..., 
};

// Call the `updateProjectPlanStatus()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await updateProjectPlanStatus(updateProjectPlanStatusVars);
// Variables can be defined inline as well.
const { data } = await updateProjectPlanStatus({ id: ..., status: ..., title: ..., updatedBy: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await updateProjectPlanStatus(dataConnect, updateProjectPlanStatusVars);

console.log(data.projectPlan_update);

// Or, you can use the `Promise` API.
updateProjectPlanStatus(updateProjectPlanStatusVars).then((response) => {
  const data = response.data;
  console.log(data.projectPlan_update);
});
```

### Using `UpdateProjectPlanStatus`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, updateProjectPlanStatusRef, UpdateProjectPlanStatusVariables } from '@resiliencesoft/dataconnect';

// The `UpdateProjectPlanStatus` mutation requires an argument of type `UpdateProjectPlanStatusVariables`:
const updateProjectPlanStatusVars: UpdateProjectPlanStatusVariables = {
  id: ..., 
  status: ..., 
  title: ..., // optional
  updatedBy: ..., 
};

// Call the `updateProjectPlanStatusRef()` function to get a reference to the mutation.
const ref = updateProjectPlanStatusRef(updateProjectPlanStatusVars);
// Variables can be defined inline as well.
const ref = updateProjectPlanStatusRef({ id: ..., status: ..., title: ..., updatedBy: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = updateProjectPlanStatusRef(dataConnect, updateProjectPlanStatusVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.projectPlan_update);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.projectPlan_update);
});
```

## CreateNotificationMessage
You can execute the `CreateNotificationMessage` mutation using the following action shortcut function, or by calling `executeMutation()` after calling the following `MutationRef` function, both of which are defined in [dataconnect-generated/index.d.ts](./index.d.ts):
```typescript
createNotificationMessage(vars: CreateNotificationMessageVariables): MutationPromise<CreateNotificationMessageData, CreateNotificationMessageVariables>;

interface CreateNotificationMessageRef {
  ...
  /* Allow users to create refs without passing in DataConnect */
  (vars: CreateNotificationMessageVariables): MutationRef<CreateNotificationMessageData, CreateNotificationMessageVariables>;
}
export const createNotificationMessageRef: CreateNotificationMessageRef;
```
You can also pass in a `DataConnect` instance to the action shortcut function or `MutationRef` function.
```typescript
createNotificationMessage(dc: DataConnect, vars: CreateNotificationMessageVariables): MutationPromise<CreateNotificationMessageData, CreateNotificationMessageVariables>;

interface CreateNotificationMessageRef {
  ...
  (dc: DataConnect, vars: CreateNotificationMessageVariables): MutationRef<CreateNotificationMessageData, CreateNotificationMessageVariables>;
}
export const createNotificationMessageRef: CreateNotificationMessageRef;
```

If you need the name of the operation without creating a ref, you can retrieve the operation name by calling the `operationName` property on the createNotificationMessageRef:
```typescript
const name = createNotificationMessageRef.operationName;
console.log(name);
```

### Variables
The `CreateNotificationMessage` mutation requires an argument of type `CreateNotificationMessageVariables`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:

```typescript
export interface CreateNotificationMessageVariables {
  organizationId: UUIDString;
  recipientUid: string;
  recipientEmail: string;
  projectId?: UUIDString | null;
  entityType: string;
  entityId: string;
  subject: string;
  body: string;
  channel: string;
  deliveryStatus: string;
  errorMessage: string;
  senderUid: string;
  senderName: string;
}
```
### Return Type
Recall that executing the `CreateNotificationMessage` mutation returns a `MutationPromise` that resolves to an object with a `data` property.

The `data` property is an object of type `CreateNotificationMessageData`, which is defined in [dataconnect-generated/index.d.ts](./index.d.ts). It has the following fields:
```typescript
export interface CreateNotificationMessageData {
  notificationMessage_insert: NotificationMessage_Key;
}
```
### Using `CreateNotificationMessage`'s action shortcut function

```typescript
import { getDataConnect } from 'firebase/data-connect';
import { connectorConfig, createNotificationMessage, CreateNotificationMessageVariables } from '@resiliencesoft/dataconnect';

// The `CreateNotificationMessage` mutation requires an argument of type `CreateNotificationMessageVariables`:
const createNotificationMessageVars: CreateNotificationMessageVariables = {
  organizationId: ..., 
  recipientUid: ..., 
  recipientEmail: ..., 
  projectId: ..., // optional
  entityType: ..., 
  entityId: ..., 
  subject: ..., 
  body: ..., 
  channel: ..., 
  deliveryStatus: ..., 
  errorMessage: ..., 
  senderUid: ..., 
  senderName: ..., 
};

// Call the `createNotificationMessage()` function to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await createNotificationMessage(createNotificationMessageVars);
// Variables can be defined inline as well.
const { data } = await createNotificationMessage({ organizationId: ..., recipientUid: ..., recipientEmail: ..., projectId: ..., entityType: ..., entityId: ..., subject: ..., body: ..., channel: ..., deliveryStatus: ..., errorMessage: ..., senderUid: ..., senderName: ..., });

// You can also pass in a `DataConnect` instance to the action shortcut function.
const dataConnect = getDataConnect(connectorConfig);
const { data } = await createNotificationMessage(dataConnect, createNotificationMessageVars);

console.log(data.notificationMessage_insert);

// Or, you can use the `Promise` API.
createNotificationMessage(createNotificationMessageVars).then((response) => {
  const data = response.data;
  console.log(data.notificationMessage_insert);
});
```

### Using `CreateNotificationMessage`'s `MutationRef` function

```typescript
import { getDataConnect, executeMutation } from 'firebase/data-connect';
import { connectorConfig, createNotificationMessageRef, CreateNotificationMessageVariables } from '@resiliencesoft/dataconnect';

// The `CreateNotificationMessage` mutation requires an argument of type `CreateNotificationMessageVariables`:
const createNotificationMessageVars: CreateNotificationMessageVariables = {
  organizationId: ..., 
  recipientUid: ..., 
  recipientEmail: ..., 
  projectId: ..., // optional
  entityType: ..., 
  entityId: ..., 
  subject: ..., 
  body: ..., 
  channel: ..., 
  deliveryStatus: ..., 
  errorMessage: ..., 
  senderUid: ..., 
  senderName: ..., 
};

// Call the `createNotificationMessageRef()` function to get a reference to the mutation.
const ref = createNotificationMessageRef(createNotificationMessageVars);
// Variables can be defined inline as well.
const ref = createNotificationMessageRef({ organizationId: ..., recipientUid: ..., recipientEmail: ..., projectId: ..., entityType: ..., entityId: ..., subject: ..., body: ..., channel: ..., deliveryStatus: ..., errorMessage: ..., senderUid: ..., senderName: ..., });

// You can also pass in a `DataConnect` instance to the `MutationRef` function.
const dataConnect = getDataConnect(connectorConfig);
const ref = createNotificationMessageRef(dataConnect, createNotificationMessageVars);

// Call `executeMutation()` on the reference to execute the mutation.
// You can use the `await` keyword to wait for the promise to resolve.
const { data } = await executeMutation(ref);

console.log(data.notificationMessage_insert);

// Or, you can use the `Promise` API.
executeMutation(ref).then((response) => {
  const data = response.data;
  console.log(data.notificationMessage_insert);
});
```

