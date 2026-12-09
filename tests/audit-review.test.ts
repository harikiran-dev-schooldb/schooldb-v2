import assert from "node:assert/strict";
import { test } from "node:test";
import { auditChange, auditDateBoundary, auditToday } from "../src/lib/audit-review.ts";

test("audit dates use India midnight rather than server midnight", () => {
  assert.equal(auditDateBoundary("2026-11-29")?.toISOString(), "2026-11-28T18:30:00.000Z");
  assert.equal(auditDateBoundary("2026-11-29", true)?.toISOString(), "2026-11-29T18:29:59.999Z");
  assert.equal(auditToday(new Date("2026-11-28T19:00:00Z")), "2026-11-29");
  assert.equal(auditDateBoundary("2026-02-30"), undefined);
  assert.equal(auditDateBoundary("bad"), undefined);
});
test("audit changes reveal only allowlisted values", () => {
  assert.deepEqual(auditChange("ADMISSION_YEAR", { before: false, after: true, secret: "not exposed" }), { before: "Disabled", after: "Enabled" });
  assert.equal(auditChange("USER", { before: "private", after: "private" }), null);
  assert.equal(auditChange("ADMISSION_YEAR", { before: {}, after: true }), null);
});
