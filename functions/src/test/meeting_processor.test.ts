import test from "node:test";
import assert from "node:assert/strict";
import {
  PROCESSING_LEASE_MS,
  isOrgMeetingAudioPath,
  shouldSkipJobExecution,
  stripMarkdownCodeFences,
} from "../lib/job_logic";
import { geminiModelChain, normalizeGeminiModel, splitKeyList } from "../lib/gemini";

test("shouldSkipJobExecution skips completed jobs and live processing jobs only", () => {
  const now = Date.parse("2026-12-10T10:00:00Z");
  assert.equal(shouldSkipJobExecution("completed", null, now), true);
  assert.equal(shouldSkipJobExecution("queued", null, now), false);
  assert.equal(shouldSkipJobExecution("failed", null, now), false);
  // live attempt (started 1 min ago) is skipped
  assert.equal(shouldSkipJobExecution("processing", new Date(now - 60_000).toISOString(), now), true);
});

test("shouldSkipJobExecution recovers jobs stuck in processing after the lease", () => {
  const now = Date.parse("2026-12-10T10:00:00Z");
  const stale = new Date(now - PROCESSING_LEASE_MS - 1000).toISOString();
  assert.equal(shouldSkipJobExecution("processing", stale, now), false);
  assert.equal(shouldSkipJobExecution("processing", null, now), false);
  assert.equal(shouldSkipJobExecution("processing", "not-a-date", now), false);
});

test("isOrgMeetingAudioPath rejects cross-tenant and traversal paths", () => {
  assert.equal(isOrgMeetingAudioPath("organizations/o1/meetings/m1/a.webm", "o1", "m1"), true);
  assert.equal(isOrgMeetingAudioPath("organizations/o2/meetings/m1/a.webm", "o1", "m1"), false);
  assert.equal(isOrgMeetingAudioPath("organizations/o1/meetings/m2/a.webm", "o1", "m1"), false);
  assert.equal(isOrgMeetingAudioPath("organizations/o1/meetings/m1/../../o2/x.webm", "o1", "m1"), false);
  assert.equal(isOrgMeetingAudioPath("organizations/o1/meetings/m1/sub/a.webm", "o1", "m1"), false);
  assert.equal(isOrgMeetingAudioPath(null, "o1", "m1"), false);

  const orgId = "257d2bd30f4645d69a792b974c2d3b19";
  const otherOrgId = "f6f458d65d75480c99c3f113ebb1cff9";
  const meetId = "4c8a1099887766554433221100aabbcc";
  const clientPath = "Resiliencesoft (257d2b)/clients/Acme Corp (9f1c2e)/meetings/2026-12-10 - Call (4c8a10)/audio/call.webm";
  const projectPath = "Resiliencesoft (257d2b)/projects/CRM (aa11bb)/meetings/2026-12-10 - Call (4c8a10)/audio/call.webm";
  const orgPath = "Resiliencesoft (257d2b)/meetings/2026-12-10 - Call (4c8a10)/audio/call.webm";

  assert.equal(isOrgMeetingAudioPath(clientPath, orgId, meetId), true);
  assert.equal(isOrgMeetingAudioPath(projectPath, orgId, meetId), true);
  assert.equal(isOrgMeetingAudioPath(orgPath, orgId, meetId), true);
  assert.equal(isOrgMeetingAudioPath(clientPath, otherOrgId, meetId), false);
  assert.equal(isOrgMeetingAudioPath(clientPath, orgId, "11223344556677889900aabbccddeeff"), false);
});

test("gemini helpers normalise retired models and split key lists", () => {
  assert.equal(normalizeGeminiModel("models/gemini-2.5-flash"), "gemini-3.5-flash-lite");
  assert.equal(normalizeGeminiModel(""), "gemini-3.6-flash");
  assert.deepEqual(geminiModelChain("gemini-3.6-flash"), ["gemini-3.6-flash", "gemini-3.8-flash", "gemini-3.5-flash-lite"]);
  assert.deepEqual(splitKeyList(" a, b,a ,,"), ["a", "b"]);
});

test("stripMarkdownCodeFences parses wrapped JSON payloads cleanly", () => {
  assert.equal(stripMarkdownCodeFences("```json\n{\"ok\":true}\n```"), "{\"ok\":true}");
  assert.equal(stripMarkdownCodeFences("{\"ok\":true}"), "{\"ok\":true}");
});
