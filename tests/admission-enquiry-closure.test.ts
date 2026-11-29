import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { enquiryActionSchema, taskSchema } from "../src/features/admissions/intake.schema.ts";
import { enquiryCloseReasonLabel, enquiryCloseReasons, enquiryClosedTaskOutcome } from "../src/features/admissions/intake-policy.ts";

test("closure needs a supported reason and other needs meaningful remarks", () => {
  assert.equal(enquiryActionSchema.safeParse({action:"CLOSE"}).success,false);
  assert.equal(enquiryActionSchema.safeParse({action:"CLOSE",reason:"UNKNOWN"}).success,false);
  for (const reason of enquiryCloseReasons) {
    assert.equal(enquiryActionSchema.safeParse({action:"CLOSE",reason,remarks:"Parent discussion"}).success,true);
    assert.notEqual(enquiryCloseReasonLabel(reason),"Not recorded");
  }
  assert.equal(enquiryActionSchema.safeParse({action:"CLOSE",reason:"OTHER",remarks:"   "}).success,false);
  assert.equal(enquiryActionSchema.safeParse({action:"CLOSE",reason:"NO_RESPONSE",remarks:"a".repeat(1001)}).success,false);
  assert.equal(enquiryActionSchema.safeParse({action:"REOPEN"}).success,true);
  assert.equal(enquiryCloseReasonLabel(null),"Not recorded");
  assert.equal(taskSchema.safeParse({action:"COMPLETE",taskId:"cjld2cjxh0000qzrmn831i7rn",outcome:enquiryClosedTaskOutcome,completionNote:""}).success,false);
});

test("closure and follow-up updates stay tenant scoped and atomic", () => {
  const route=readFileSync("src/app/api/v1/admissions/intake/[id]/route.ts","utf8");
  assert.match(route,/where: \{ schoolId: actor.schoolId, enquiryId: id, completedAt: null \}/);
  assert.match(route,/isolationLevel: "Serializable"/);
  assert.match(route,/cancelledFollowUps: cancelled.count/);
  assert.match(route,/previousClosedAt/);
  const migration=readFileSync("prisma/migrations/20261129090000_enquiry_closure_metadata/migration.sql","utf8");
  assert.match(migration,/t\."schoolId" = e\."schoolId"/);
  assert.match(migration,/e\."state" = 'CLOSED' AND t\."completedAt" IS NULL/);
  assert.doesNotMatch(migration,/DELETE FROM|DROP TABLE|TRUNCATE/i);
});
