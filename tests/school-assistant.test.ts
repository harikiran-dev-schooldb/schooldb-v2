import test from "node:test";
import assert from "node:assert/strict";
import { identifyTopic, permittedTopics, guidanceInput, formatMetric } from "../src/features/school-assistant/core.ts";
test("routes supported natural language questions", () => {
  assert.equal(identifyTopic("Which students have low attendance?"), "attendance");
  assert.equal(identifyTopic("How much fee collection is pending?"), "fees");
  assert.equal(identifyTopic("What requires my attention today?"), "workflows");
  assert.equal(identifyTopic("Show academic performance"), "academics");
  assert.equal(identifyTopic("Show school overview"), "overview");
});
test("rejects unsupported and mutating requests", () => {
  assert.equal(identifyTopic("Delete attendance records"), null);
  assert.equal(identifyTopic("Send fee reminders"), null);
  assert.equal(identifyTopic("Show student phone numbers"), null);
  assert.equal(identifyTopic("Tell me a joke"), null);
  assert.equal(identifyTopic("attendance and fees"), null);
});
test("overview only includes permitted topics", () => {
  assert.deepEqual(permittedTopics("overview", new Set(["attendance", "fees"])), ["attendance", "fees"]);
  assert.deepEqual(permittedTopics("fees", new Set(["attendance"])), []);
});
test("provider boundary only accepts fixed topic tokens", () => {
  assert.equal(guidanceInput("attendance"), "Generic school administrator checklist topic: attendance");
  assert.equal(guidanceInput("attendance for student 123"), null);
  assert.equal(guidanceInput({ topic: "attendance" }), null);
});
test("missing and zero metrics are not confused", () => {
  assert.equal(formatMetric(NaN, "percent"), "Unavailable");
  assert.equal(formatMetric(0, "count"), "0");
  assert.equal(formatMetric(75, "percent"), "75%");
});
