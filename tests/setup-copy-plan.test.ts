import assert from "node:assert/strict";
import test from "node:test";
import { emptySetupCounts, resolveSetupRecord } from "../src/features/schools/setup-copy-plan.ts";

test("preview never invokes create, even when parent or child is missing", async () => {
  const counts = { created: emptySetupCounts(), reused: emptySetupCounts() };
  const fail = async () => { throw new Error("preview must not write"); };
  assert.equal(await resolveSetupRecord(counts, false, "syllabi", null, fail), null);
  assert.equal(await resolveSetupRecord(counts, false, "branches", null, fail), null);
  assert.equal(await resolveSetupRecord(counts, false, "classes", { id: "existing" }, fail), "existing");
  assert.equal(counts.created.syllabi, 1);
  assert.equal(counts.created.branches, 1);
  assert.equal(counts.reused.classes, 1);
});

test("apply reuses existing records and returns new destination IDs for missing records", async () => {
  const counts = { created: emptySetupCounts(), reused: emptySetupCounts() };
  let writes = 0;
  const create = async () => { writes++; return { id: "new-destination-id" }; };
  assert.equal(await resolveSetupRecord(counts, true, "years", { id: "target-year" }, create), "target-year");
  assert.equal(await resolveSetupRecord(counts, true, "sections", null, create), "new-destination-id");
  assert.equal(writes, 1);
  assert.equal(counts.reused.years, 1);
  assert.equal(counts.created.sections, 1);
});
