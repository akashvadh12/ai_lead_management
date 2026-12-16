import { z } from 'zod';
import { dcUuidSchema } from '../http/validation.ts';

/**
 * Pure rules for moving a meeting (session) into a project. No I/O here so the rules are unit
 * tested; `moveMeetingToProject` in meeting.service.ts does the reads and writes.
 */

/** Statuses during which the AI pipeline still reads the meeting's project and writes analyses. */
export const MOVE_BLOCKED_STATUSES: readonly string[] = ['queued', 'processing', 'transcribing', 'analyzing'];

export const moveMeetingSchema = z
  .object({
    /** Existing project to move into. `null` takes the meeting out of its project. */
    projectId: dcUuidSchema.nullable().optional(),
    /** Create this project first, then move the meeting into it. */
    newProject: z
      .object({
        name: z.string().trim().min(1).max(160),
        /** Client (lead) of the new project; defaults to the meeting's client. */
        leadId: dcUuidSchema.optional(),
      })
      .optional(),
  })
  .refine((v) => (v.projectId !== undefined) !== (v.newProject !== undefined), {
    message: 'Send either projectId or newProject.',
  });

export type MoveMeetingInput = z.infer<typeof moveMeetingSchema>;

export interface MovableMeeting {
  createdBy: string;
  status: string;
  projectId: string | null;
  leadId: string | null;
  pendingLanguages?: readonly string[];
}

/** Same rule as editing a meeting: the `meetings.record` permission, or being its author. */
export function canMoveMeeting(
  permissions: readonly string[],
  meeting: Pick<MovableMeeting, 'createdBy'>,
  uid: string,
): boolean {
  return permissions.includes('meetings.record') || meeting.createdBy === uid;
}

/** Client for a project created from a meeting: the explicit pick, else the meeting's own client. */
export function leadForNewProject(
  meeting: Pick<MovableMeeting, 'leadId'>,
  requestedLeadId: string | undefined,
): string | null {
  return requestedLeadId ?? meeting.leadId ?? null;
}

export function isMeetingBusy(meeting: Pick<MovableMeeting, 'status' | 'pendingLanguages'>): boolean {
  return MOVE_BLOCKED_STATUSES.includes(meeting.status) || (meeting.pendingLanguages?.length ?? 0) > 0;
}

export type MovePlan =
  | { action: 'noop' }
  | { action: 'move'; projectId: string | null; leadId: string | null; fromProjectId: string | null };

/**
 * What a move writes. Moving into a project also re-points the meeting's client at the project's
 * client, exactly like recording a meeting from a project does. Taking it out of a project keeps the client.
 */
export function planMeetingMove(
  meeting: Pick<MovableMeeting, 'projectId' | 'leadId'>,
  target: { projectId: string | null; projectLeadId: string | null },
): MovePlan {
  if ((meeting.projectId ?? null) === target.projectId) return { action: 'noop' };
  return {
    action: 'move',
    projectId: target.projectId,
    leadId: target.projectId ? (target.projectLeadId ?? meeting.leadId) : meeting.leadId,
    fromProjectId: meeting.projectId ?? null,
  };
}
