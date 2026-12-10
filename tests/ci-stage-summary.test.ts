import assert from "node:assert/strict";
import test from "node:test";

import { markdownSummary, summarizeStages } from "../scripts/ci-stage-summary.mjs";

test("CI summary counts passed, failed, skipped and cancelled accurately", () => {
  const summary = summarizeStages({ verify: { result: "success" }, android: { result: "failure" }, emulator: { result: "skipped" }, e2e: { result: "cancelled" } });
  assert.deepEqual(summary.counts, { passed: 1, failed: 1, skipped: 1, cancelled: 1, unknown: 0 });
});

test("routine CI labels emulator tests as skipped instead of passed", () => {
  const text = markdownSummary(summarizeStages({ emulator: { result: "skipped" } }, false));
  assert.match(text, /not requested and is reported as skipped/);
  assert.match(text, /instrumentation APK compilation remains/);
});
