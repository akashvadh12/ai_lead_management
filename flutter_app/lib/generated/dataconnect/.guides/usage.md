# Basic Usage

```dart
DefaultConnector.instance.AdminUpsertUserProfile(adminUpsertUserProfileVariables).execute();
DefaultConnector.instance.UpdateMyPreferences(updateMyPreferencesVariables).execute();
DefaultConnector.instance.AdminUpsertUserSecretKey(adminUpsertUserSecretKeyVariables).execute();
DefaultConnector.instance.AdminDeleteUserSecretKey(adminDeleteUserSecretKeyVariables).execute();
DefaultConnector.instance.AdminSetPlatformAdmin(adminSetPlatformAdminVariables).execute();
DefaultConnector.instance.AdminCreateOrganization(adminCreateOrganizationVariables).execute();
DefaultConnector.instance.AdminUpsertMember(adminUpsertMemberVariables).execute();
DefaultConnector.instance.AdminDeleteMember(adminDeleteMemberVariables).execute();
DefaultConnector.instance.AdminUpsertRolePermission(adminUpsertRolePermissionVariables).execute();
DefaultConnector.instance.AdminUpsertMemberPermission(adminUpsertMemberPermissionVariables).execute();

```

## Optional Fields

Some operations may have optional fields. In these cases, the Flutter SDK exposes a builder method, and will have to be set separately.

Optional fields can be discovered based on classes that have `Optional` object types.

This is an example of a mutation with an optional field:

```dart
await DefaultConnector.instance.AdminInsertActivityLog({ ... })
.entityId(...)
.execute();
```

Note: the above example is a mutation, but the same logic applies to query operations as well. Additionally, `createMovie` is an example, and may not be available to the user.

