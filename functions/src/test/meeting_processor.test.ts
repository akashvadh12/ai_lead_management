import test from "node:test";
import assert from "node:assert/strict";
import {
  PROCESSING_LEASE_MS,
  isOrgMeetingAudioPath,
  shouldSkipJobExecution,
  stripMarkdownCodeFences,
} from "../lib/job_logic";
import {
  GEMINI_DECISION_MODEL,
  GEMINI_FAST_MODEL,
  buildGeminiThinkingConfig,
  chunkItems,
  geminiModelChain,
  normalizeGeminiModel,
  normalizeLanguageKey,
  splitKeyList,
} from "../lib/gemini";
import { decideAudioPreFlightCore } from "../lib/decisions";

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

test("functions gemini helpers support language normalization, thinkingConfig, and chunking", () => {
  assert.equal(GEMINI_DECISION_MODEL, "gemini-decision-1");
  assert.equal(GEMINI_FAST_MODEL, "gemini-3.5-flash-lite");
  assert.equal(normalizeLanguageKey("English"), "en");
  assert.equal(normalizeLanguageKey("Hindi"), "hi");
  assert.equal(normalizeLanguageKey("Hinglish"), "hinglish");
  assert.deepEqual(buildGeminiThinkingConfig("gemini-3.8-flash", "minimal"), {
    thinkingLevel: "minimal",
    includeThoughts: false,
  });
  assert.equal(buildGeminiThinkingConfig("gemini-3.5-transcribe", "minimal"), undefined);
  assert.deepEqual(chunkItems(["a", "b", "c"], 2), [["a", "b"], ["c"]]);
});

test("functions decideAudioPreFlightCore detects spoken language and fails open on errors", async () => {
  const okRes = await decideAudioPreFlightCore({
    keys: ["k1"],
    audioUri: "https://generativelanguage.googleapis.com/v1beta/files/x",
    mimeType: "audio/webm",
    requestedLanguage: "auto",
    caller: async () => ({
      answers: {
        has_speech: { type: "noul", noul: 0.94, confidence: 0.94 },
        spoken_language: { type: "choice", choice: "hi", confidence: 0.89, probabilities: { en: 0.05, hi: 0.89, hinglish: 0.06 } },
        complexity: { type: "choice", choice: "dense", confidence: 0.81, probabilities: { light: 0.05, standard: 0.14, dense: 0.81 } },
      },
    }),
  });
  assert.equal(okRes.hasSpeech, true);
  assert.equal(okRes.spokenLanguage, "hi");
  assert.equal(okRes.complexity, "dense");

  const fallbackRes = await decideAudioPreFlightCore({
    keys: ["k1"],
    audioBase64: "AAAA",
    mimeType: "audio/webm",
    requestedLanguage: "auto",
    caller: async () => {
      throw new Error("unsupported");
    },
  });
  assert.equal(fallbackRes.usedDecisionModel, false);
  assert.equal(fallbackRes.hasSpeech, true);
  assert.equal(fallbackRes.spokenLanguage, "en");
});
