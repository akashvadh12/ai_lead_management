import test from "node:test";
import assert from "node:assert/strict";
import { shouldSkipJobExecution, stripMarkdownCodeFences } from "../lib/job_logic";

test("shouldSkipJobExecution guarantees idempotent completed and active processing jobs are skipped", () => {
  assert.equal(shouldSkipJobExecution("completed"), true);
  assert.equal(shouldSkipJobExecution("processing"), true);
  assert.equal(shouldSkipJobExecution("queued"), false);
  assert.equal(shouldSkipJobExecution("failed"), false);
});

test("stripMarkdownCodeFences parses wrapped JSON payloads cleanly", () => {
  assert.equal(stripMarkdownCodeFences("```json\n{\"ok\":true}\n```"), "{\"ok\":true}");
  assert.equal(stripMarkdownCodeFences("{\"ok\":true}"), "{\"ok\":true}");
});
