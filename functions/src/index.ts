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
export { onLeadWritten, onProjectWritten, onOrganizationWritten } from "./triggers";
