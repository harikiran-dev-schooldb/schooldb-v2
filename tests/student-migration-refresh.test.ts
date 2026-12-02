import assert from "node:assert/strict";
import test from "node:test";
import { studentRefreshReviewMatches } from "../src/features/privacy/contact-migration-core.ts";

test("student refresh requires a current failed review of exact source and copy revisions",()=>{
  const sourceUpdatedAt=new Date("2026-12-02T00:00:00.000Z");
  const recordUpdatedAt=new Date("2026-12-02T00:00:01.000Z");
  const input={sourceUpdatedAt,recordUpdatedAt,keyVersion:2};
  const review={...input,outcome:"MISMATCH"};
  assert.equal(studentRefreshReviewMatches({...input,review}),true);
  assert.equal(studentRefreshReviewMatches({...input,review:{...review,outcome:"UNREADABLE"}}),true);
  assert.equal(studentRefreshReviewMatches({...input,review:null}),false);
  assert.equal(studentRefreshReviewMatches({...input,review:{...review,outcome:"MATCH"}}),false);
  assert.equal(studentRefreshReviewMatches({...input,review:{...review,sourceUpdatedAt:new Date(sourceUpdatedAt.getTime()-1)}}),false);
  assert.equal(studentRefreshReviewMatches({...input,review:{...review,recordUpdatedAt:new Date(recordUpdatedAt.getTime()-1)}}),false);
  assert.equal(studentRefreshReviewMatches({...input,review:{...review,keyVersion:1}}),false);
});
