# Basic Usage

Always prioritize using a supported framework over using the generated SDK
directly. Supported frameworks simplify the developer experience and help ensure
best practices are followed.





## Advanced Usage
If a user is not using a supported framework, they can use the generated SDK directly.

Here's an example of how to use it with the first 5 operations:

```js
import { upsertMyProfile, updateMyPreferences, updateOrganizationProfile, createLead, updateLead, addLeadNote, deleteLeadNote, createProject, updateProject, createAiAnalysis } from '@resiliencesoft/dataconnect';


// Operation UpsertMyProfile:  For variables, look at type UpsertMyProfileVars in ../index.d.ts
const { data } = await UpsertMyProfile(dataConnect, upsertMyProfileVars);

// Operation UpdateMyPreferences:  For variables, look at type UpdateMyPreferencesVars in ../index.d.ts
const { data } = await UpdateMyPreferences(dataConnect, updateMyPreferencesVars);

// Operation UpdateOrganizationProfile:  For variables, look at type UpdateOrganizationProfileVars in ../index.d.ts
const { data } = await UpdateOrganizationProfile(dataConnect, updateOrganizationProfileVars);

// Operation CreateLead:  For variables, look at type CreateLeadVars in ../index.d.ts
const { data } = await CreateLead(dataConnect, createLeadVars);

// Operation UpdateLead:  For variables, look at type UpdateLeadVars in ../index.d.ts
const { data } = await UpdateLead(dataConnect, updateLeadVars);

// Operation AddLeadNote:  For variables, look at type AddLeadNoteVars in ../index.d.ts
const { data } = await AddLeadNote(dataConnect, addLeadNoteVars);

// Operation DeleteLeadNote:  For variables, look at type DeleteLeadNoteVars in ../index.d.ts
const { data } = await DeleteLeadNote(dataConnect, deleteLeadNoteVars);

// Operation CreateProject:  For variables, look at type CreateProjectVars in ../index.d.ts
const { data } = await CreateProject(dataConnect, createProjectVars);

// Operation UpdateProject:  For variables, look at type UpdateProjectVars in ../index.d.ts
const { data } = await UpdateProject(dataConnect, updateProjectVars);

// Operation CreateAiAnalysis:  For variables, look at type CreateAiAnalysisVars in ../index.d.ts
const { data } = await CreateAiAnalysis(dataConnect, createAiAnalysisVars);


```