# Basic Usage

```dart
DefaultConnector.instance.UpsertMyProfile(upsertMyProfileVariables).execute();
DefaultConnector.instance.UpdateMyPreferences(updateMyPreferencesVariables).execute();
DefaultConnector.instance.UpdateOrganizationProfile(updateOrganizationProfileVariables).execute();
DefaultConnector.instance.CreateLead(createLeadVariables).execute();
DefaultConnector.instance.UpdateLead(updateLeadVariables).execute();
DefaultConnector.instance.AddLeadNote(addLeadNoteVariables).execute();
DefaultConnector.instance.DeleteLeadNote(deleteLeadNoteVariables).execute();
DefaultConnector.instance.CreateProject(createProjectVariables).execute();
DefaultConnector.instance.UpdateProject(updateProjectVariables).execute();
DefaultConnector.instance.CreateAiAnalysis(createAiAnalysisVariables).execute();

```

## Optional Fields

Some operations may have optional fields. In these cases, the Flutter SDK exposes a builder method, and will have to be set separately.

Optional fields can be discovered based on classes that have `Optional` object types.

This is an example of a mutation with an optional field:

```dart
await DefaultConnector.instance.AdminListMeetingsPage({ ... })
.organizationId(...)
.execute();
```

Note: the above example is a mutation, but the same logic applies to query operations as well. Additionally, `createMovie` is an example, and may not be available to the user.

