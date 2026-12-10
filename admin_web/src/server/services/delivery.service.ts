import 'server-only';
import { gqlRead, gqlWrite } from '../firebase/admin.ts';
import { ApiError } from '../http/errors.ts';
import { getEmailConfig, isValidEmail, sendEmail } from '../email/provider.ts';

export interface DeliveryRecipient {
  uid: string | null;
  email: string;
  name: string;
}

export interface DeliveryResult {
  recipients: Array<DeliveryRecipient & { inApp: boolean; email: 'sent' | 'failed' | 'skipped'; error?: string }>;
  emailProvider: 'resend' | 'none';
  sentAt: string;
}

/**
 * Resolve recipients for a project: explicit uids (must be active org members),
 * else the project's team (assignedTeam + creator). Extra emails are allowed
 * only when they belong to active org members, so nothing leaves the tenant.
 */
export async function resolveProjectRecipients(
  organizationId: string,
  projectTeamUids: string[],
  requested: { recipientUids?: string[]; emails?: string[] },
): Promise<DeliveryRecipient[]> {
  const res = await gqlRead<{
    organizationMembers: Array<{ userUid: string; name: string; email: string; status: string }>;
  }>(
    `query DeliveryMembers($orgId: UUID!) {
      organizationMembers(where: { organizationId: { eq: $orgId } }) { userUid name email status }
    }`,
    { orgId: organizationId },
  );
  const active = (res.organizationMembers ?? []).filter((m) => m.status === 'active');
  const byUid = new Map(active.map((m) => [m.userUid, m]));
  const byEmail = new Map(active.map((m) => [m.email.toLowerCase(), m]));

  const uids = requested.recipientUids?.length ? requested.recipientUids : projectTeamUids;
  const out = new Map<string, DeliveryRecipient>();
  for (const uid of uids) {
    const m = byUid.get(uid);
    if (m) out.set(m.userUid, { uid: m.userUid, email: m.email, name: m.name });
  }
  for (const raw of requested.emails ?? []) {
    const email = raw.trim().toLowerCase();
    if (!isValidEmail(email)) throw new ApiError(400, 'VALIDATION_ERROR', `Invalid email: ${raw}`);
    const m = byEmail.get(email);
    if (!m) throw new ApiError(400, 'VALIDATION_ERROR', `${raw} is not an active member of this organization.`);
    out.set(m.userUid, { uid: m.userUid, email: m.email, name: m.name });
  }
  if (!out.size) {
    throw new ApiError(400, 'VALIDATION_ERROR', 'No recipients: assign members to the project or pick recipients.');
  }
  return [...out.values()];
}

/** In-app notification for every recipient + email when a provider is configured. */
export async function deliverToRecipients(opts: {
  organizationId: string;
  projectId: string | null;
  entityType: 'plan' | 'analysis';
  entityId: string;
  subject: string;
  text: string;
  html: string;
  recipients: DeliveryRecipient[];
  sender: { uid: string; name: string; email: string };
}): Promise<DeliveryResult> {
  const cfg = getEmailConfig();
  const results: DeliveryResult['recipients'] = [];
  for (const r of opts.recipients) {
    let email: 'sent' | 'failed' | 'skipped' = 'skipped';
    let error: string | undefined;
    if (cfg.provider !== 'none' && r.email) {
      const sent = await sendEmail(
        { to: r.email, subject: opts.subject, text: opts.text, html: opts.html, replyTo: opts.sender.email || undefined },
        cfg,
      );
      email = sent.ok ? 'sent' : 'failed';
      error = sent.error;
    }
    let inApp = false;
    if (r.uid) {
      await gqlWrite(
        `mutation DeliveryInsertNotification(
          $orgId: UUID! $recipientUid: String! $recipientEmail: String! $projectId: UUID
          $entityType: String! $entityId: String! $subject: String! $body: String!
          $channel: String! $deliveryStatus: String! $errorMessage: String!
          $senderUid: String! $senderName: String!
        ) {
          notificationMessage_insert(data: {
            organizationId: $orgId recipientUid: $recipientUid recipientEmail: $recipientEmail
            projectId: $projectId entityType: $entityType entityId: $entityId subject: $subject
            body: $body channel: $channel deliveryStatus: $deliveryStatus errorMessage: $errorMessage
            senderUid: $senderUid senderName: $senderName
          })
        }`,
        {
          orgId: opts.organizationId,
          recipientUid: r.uid,
          recipientEmail: r.email,
          projectId: opts.projectId,
          entityType: opts.entityType,
          entityId: opts.entityId,
          subject: opts.subject.slice(0, 250),
          body: opts.text.slice(0, 60000),
          channel: email === 'sent' ? 'email' : 'in_app',
          deliveryStatus: email === 'failed' ? 'email_failed' : 'delivered',
          errorMessage: (error ?? '').slice(0, 500),
          senderUid: opts.sender.uid,
          senderName: opts.sender.name,
        },
      );
      inApp = true;
    }
    results.push({ ...r, inApp, email, error });
  }
  return { recipients: results, emailProvider: cfg.provider, sentAt: new Date().toISOString() };
}

export async function listMyNotifications(organizationId: string, uid: string) {
  const res = await gqlRead<{
    notificationMessages: Array<{
      id: string; projectId: string | null; entityType: string; entityId: string; subject: string; body: string;
      channel: string; deliveryStatus: string; senderName: string; readAt: string | null; createdAt: string;
    }>;
  }>(
    `query ServerMyNotifications($orgId: UUID!, $uid: String!) {
      notificationMessages(
        where: { organizationId: { eq: $orgId }, recipientUid: { eq: $uid } }
        orderBy: [{ createdAt: DESC }]
        limit: 100
      ) { id projectId entityType entityId subject body channel deliveryStatus senderName readAt createdAt }
    }`,
    { orgId: organizationId, uid },
  );
  const items = res.notificationMessages ?? [];
  return { items, unread: items.filter((n) => !n.readAt).length };
}

export async function markNotificationRead(organizationId: string, uid: string, id: string) {
  const res = await gqlRead<{ notificationMessage: { id: string; organizationId: string; recipientUid: string } | null }>(
    `query ServerGetNotification($id: UUID!) { notificationMessage(id: $id) { id organizationId recipientUid } }`,
    { id },
  );
  const n = res.notificationMessage;
  if (!n || n.organizationId !== organizationId || n.recipientUid !== uid) {
    throw new ApiError(404, 'NOT_FOUND', 'Notification not found.');
  }
  await gqlWrite(
    `mutation ServerReadNotification($id: UUID!, $readAt: Timestamp!) {
      notificationMessage_update(id: $id, data: { readAt: $readAt })
    }`,
    { id, readAt: new Date().toISOString() },
  );
  return { id, read: true };
}
