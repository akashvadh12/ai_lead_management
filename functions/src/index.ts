import { setGlobalOptions } from "firebase-functions/v2";
import { REGION } from "./lib/config";

setGlobalOptions({ region: REGION, maxInstances: 10 });

export { createOrganization } from "./organizations";
export {
  inviteMember,
  revokeInvitation,
  acceptInvitation,
  declineInvitation,
  removeMember,
  updateMemberRole,
  setMemberStatus,
  updateRolePermissions,
} from "./members";
export { deleteLead, deleteProject } from "./data";
export {
  superadminOverview,
  superadminListOrganizations,
  superadminManageOrganization,
  superadminListUsers,
  superadminManageUser,
  superadminListMeetings,
} from "./superadmin";
export { saveUserApiKey, getDecryptedApiKeys, deleteUserApiKey } from "./secrets";
export { proxyAiRequest } from "./ai_proxy";
export { processMeetingJob } from "./workers/meeting_processor";
