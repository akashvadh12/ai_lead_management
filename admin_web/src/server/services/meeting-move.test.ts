import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canMoveMeeting,
  isMeetingBusy,
  leadForNewProject,
  moveMeetingSchema,
  planMeetingMove,
} from './meeting-move.ts';

const P1 = '7b0c6a0e-3d0f-4c1e-9a43-0d6c1c7f2b11';
const P2 = '0d6c1c7f2b117b0c6a0e3d0f4c1e9a43';
const L1 = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

test('schema takes exactly one of projectId or newProject', () => {
  assert.ok(moveMeetingSchema.safeParse({ projectId: P1 }).success);
  assert.ok(moveMeetingSchema.safeParse({ projectId: P2 }).success);
  assert.ok(moveMeetingSchema.safeParse({ projectId: null }).success);
  assert.ok(moveMeetingSchema.safeParse({ newProject: { name: '  Urgent  ' } }).success);
  assert.equal(moveMeetingSchema.parse({ newProject: { name: '  Urgent  ' } }).newProject?.name, 'Urgent');
  assert.ok(!moveMeetingSchema.safeParse({}).success);
  assert.ok(!moveMeetingSchema.safeParse({ projectId: P1, newProject: { name: 'x' } }).success);
  assert.ok(!moveMeetingSchema.safeParse({ projectId: 'nope' }).success);
  assert.ok(!moveMeetingSchema.safeParse({ newProject: { name: '   ' } }).success);
  assert.ok(!moveMeetingSchema.safeParse({ newProject: { name: 'x', leadId: 'bad' } }).success);
});

test('permission: meetings.record or being the author', () => {
  assert.equal(canMoveMeeting(['meetings.record'], { createdBy: 'u2' }, 'u1'), true);
  assert.equal(canMoveMeeting(['meetings.view'], { createdBy: 'u1' }, 'u1'), true);
  assert.equal(canMoveMeeting(['meetings.view', 'projects.view'], { createdBy: 'u2' }, 'u1'), false);
  assert.equal(canMoveMeeting([], { createdBy: '' }, 'u1'), false);
});

test('a new project takes the picked client, else the meeting client, else none', () => {
  assert.equal(leadForNewProject({ leadId: L1 }, undefined), L1);
  assert.equal(leadForNewProject({ leadId: L1 }, P1), P1);
  assert.equal(leadForNewProject({ leadId: null }, undefined), null);
});

test('meetings still being processed cannot move', () => {
  for (const status of ['queued', 'processing', 'transcribing', 'analyzing']) {
    assert.equal(isMeetingBusy({ status }), true, status);
  }
  for (const status of ['recorded', 'transcribed', 'completed', 'failed']) {
    assert.equal(isMeetingBusy({ status }), false, status);
  }
  assert.equal(isMeetingBusy({ status: 'completed', pendingLanguages: ['hi'] }), true);
  assert.equal(isMeetingBusy({ status: 'completed', pendingLanguages: [] }), false);
});

test('moving into another project switches project and client', () => {
  assert.deepEqual(planMeetingMove({ projectId: null, leadId: null }, { projectId: P1, projectLeadId: L1 }), {
    action: 'move',
    projectId: P1,
    leadId: L1,
    fromProjectId: null,
  });
  assert.deepEqual(planMeetingMove({ projectId: P1, leadId: 'old' }, { projectId: P2, projectLeadId: L1 }), {
    action: 'move',
    projectId: P2,
    leadId: L1,
    fromProjectId: P1,
  });
});

test('moving to the same project does nothing', () => {
  assert.deepEqual(planMeetingMove({ projectId: P1, leadId: L1 }, { projectId: P1, projectLeadId: L1 }), { action: 'noop' });
  assert.deepEqual(planMeetingMove({ projectId: null, leadId: L1 }, { projectId: null, projectLeadId: null }), { action: 'noop' });
});

test('taking a meeting out of its project keeps its client', () => {
  assert.deepEqual(planMeetingMove({ projectId: P1, leadId: L1 }, { projectId: null, projectLeadId: null }), {
    action: 'move',
    projectId: null,
    leadId: L1,
    fromProjectId: P1,
  });
});
