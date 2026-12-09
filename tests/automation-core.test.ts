import assert from "node:assert/strict";
import test from "node:test";

import { automationDayKey, automationDedupeKey, automationHour, isAutomationQuietHour } from "../src/features/automation/core.ts";

test("automation scheduling uses the school IST day and hour", () => {
  const instant = new Date("2026-12-03T19:45:00.000Z");
  assert.equal(automationDayKey(instant), "2026-12-04");
  assert.equal(automationHour(instant), 1);
});

test("quiet hours support overnight and daytime windows", () => {
  assert.equal(isAutomationQuietHour(20, 7, 23), true);
  assert.equal(isAutomationQuietHour(20, 7, 6), true);
  assert.equal(isAutomationQuietHour(20, 7, 12), false);
  assert.equal(isAutomationQuietHour(9, 17, 12), true);
  assert.equal(isAutomationQuietHour(9, 17, 18), false);
  assert.equal(isAutomationQuietHour(0, 0, 12), false);
});

test("automation dedupe keys isolate date, entity, channel and recipient", () => {
  const base = { ruleId: "rule", date: "2026-12-04", entityId: "entity", channel: "EMAIL" };
  assert.equal(automationDedupeKey(base), "rule:2026-12-04:entity:EMAIL:audience");
  assert.notEqual(automationDedupeKey(base), automationDedupeKey({ ...base, recipientId: "parent" }));
});
