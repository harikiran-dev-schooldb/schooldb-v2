import { test } from "node:test";
import assert from "node:assert/strict";
import { indiaDay, shiftDay, classifyFollowUp, needsDailyReminder, digestBody, type Summary } from "../src/features/compliance/automation-core.ts";
const empty: Summary = { students: 0, consentMissing: 0, consentPending: 0, consentReceived: 0, consentDeclined: 0, consentNotRequired: 0, apaarMissing: 0, penMissing: 0, overdueDeadlines: 0, upcomingDeadlines: 0, openCases: 0, noNotice: 0, failedNotices: 0, followUpsDue: 0 };
test("IST dates and month rollover", () => {
  assert.equal(indiaDay(new Date("2026-11-30T18:30:00Z")), "2026-12-01");
  assert.equal(shiftDay("2026-12-01", -7), "2026-11-24");
});
test("attendance review distinguishes missing, failed, acknowledged and waiting notices", () => {
  const sentAt = new Date("2026-11-27T02:00:00Z");
  assert.equal(classifyFollowUp(null, "2026-12-04"), "NO_NOTICE");
  assert.equal(classifyFollowUp({ sentAt, deliveryStatus: "FAILED", acknowledgedAt: null }, "2026-12-04"), "FAILED");
  assert.equal(classifyFollowUp({ sentAt, deliveryStatus: "SENT", acknowledgedAt: sentAt }, "2026-12-04"), "ACKNOWLEDGED");
  assert.equal(classifyFollowUp({ sentAt, deliveryStatus: "QUEUED", acknowledgedAt: null }, "2026-12-04"), "REVIEW_DUE");
  assert.equal(classifyFollowUp({ sentAt, deliveryStatus: "RECORDED", acknowledgedAt: null }, "2026-12-03"), "WAITING");
});
test("alerts for urgent cases daily, missing consent weekly, no pressure for declined consent", () => {
  assert.equal(needsDailyReminder(empty, "2026-12-04"), false);
  assert.equal(needsDailyReminder({ ...empty, overdueDeadlines: 1 }, "2026-12-04"), true);
  assert.equal(needsDailyReminder({ ...empty, consentPending: 1 }, "2026-12-07"), true);
  assert.equal(needsDailyReminder({ ...empty, consentPending: 1 }, "2026-12-04"), false);
  assert.equal(needsDailyReminder({ ...empty, consentDeclined: 1 }, "2026-12-07"), false);
});
test("digest explains scope and does not imply automatic parent contact", () => {
  const body = digestBody({ ...empty, students: 12, consentDeclined: 2 }, "2026–27", "2026-12-04");
  assert.match(body, /12/);
  assert.match(body, /2 declined/);
  assert.match(body, /No automatic family contact/);
});
