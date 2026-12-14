# Basic Usage

Always prioritize using a supported framework over using the generated SDK
directly. Supported frameworks simplify the developer experience and help ensure
best practices are followed.





## Advanced Usage
If a user is not using a supported framework, they can use the generated SDK directly.

Here's an example of how to use it with the first 5 operations:

```js
import { adminUpsertUserProfile, updateMyPreferences, adminUpsertUserSecretKey, adminDeleteUserSecretKey, adminSetPlatformAdmin, adminCreateOrganization, adminUpsertMember, adminDeleteMember, adminUpsertRolePermission, adminUpsertMemberPermission } from '@resiliencesoft/dataconnect';


// Operation AdminUpsertUserProfile:  For variables, look at type AdminUpsertUserProfileVars in ../index.d.ts
const { data } = await AdminUpsertUserProfile(dataConnect, adminUpsertUserProfileVars);

// Operation UpdateMyPreferences:  For variables, look at type UpdateMyPreferencesVars in ../index.d.ts
const { data } = await UpdateMyPreferences(dataConnect, updateMyPreferencesVars);

// Operation AdminUpsertUserSecretKey:  For variables, look at type AdminUpsertUserSecretKeyVars in ../index.d.ts
const { data } = await AdminUpsertUserSecretKey(dataConnect, adminUpsertUserSecretKeyVars);

// Operation AdminDeleteUserSecretKey:  For variables, look at type AdminDeleteUserSecretKeyVars in ../index.d.ts
const { data } = await AdminDeleteUserSecretKey(dataConnect, adminDeleteUserSecretKeyVars);

// Operation AdminSetPlatformAdmin:  For variables, look at type AdminSetPlatformAdminVars in ../index.d.ts
const { data } = await AdminSetPlatformAdmin(dataConnect, adminSetPlatformAdminVars);

// Operation AdminCreateOrganization:  For variables, look at type AdminCreateOrganizationVars in ../index.d.ts
const { data } = await AdminCreateOrganization(dataConnect, adminCreateOrganizationVars);

// Operation AdminUpsertMember:  For variables, look at type AdminUpsertMemberVars in ../index.d.ts
const { data } = await AdminUpsertMember(dataConnect, adminUpsertMemberVars);

// Operation AdminDeleteMember:  For variables, look at type AdminDeleteMemberVars in ../index.d.ts
const { data } = await AdminDeleteMember(dataConnect, adminDeleteMemberVars);

// Operation AdminUpsertRolePermission:  For variables, look at type AdminUpsertRolePermissionVars in ../index.d.ts
const { data } = await AdminUpsertRolePermission(dataConnect, adminUpsertRolePermissionVars);

// Operation AdminUpsertMemberPermission:  For variables, look at type AdminUpsertMemberPermissionVars in ../index.d.ts
const { data } = await AdminUpsertMemberPermission(dataConnect, adminUpsertMemberPermissionVars);


```