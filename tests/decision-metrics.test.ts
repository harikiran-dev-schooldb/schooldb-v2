import assert from "node:assert/strict";
import test from "node:test";
import {decisionSchoolDate,decisionRate,decisionScoreChange} from "../src/features/reports/decision-metrics.ts";

test("daily brief uses IST midnight rather than UTC",()=>{
  assert.equal(decisionSchoolDate(new Date("2026-12-11T18:29:59Z")),"2026-12-11");
  assert.equal(decisionSchoolDate(new Date("2026-12-11T18:30:00Z")),"2026-12-12");
});
test("undefined denominator does not become a zero percent result",()=>{
  assert.equal(decisionRate(0,0),"N/A");
  assert.equal(decisionRate(0,20),"0.0%");
  assert.equal(decisionRate(2,3),"66.7%");
});
test("student trends exclude pending and grade-only results",()=>{
  assert.equal(decisionScoreChange([{pending:1,score:20},{pending:0,score:59},{pending:0,score:null},{pending:0,score:67}]),8);
  assert.equal(decisionScoreChange([{pending:0,score:59},{pending:1,score:67}]),null);
  assert.equal(decisionScoreChange([{pending:0,score:70},{pending:0,score:60}]),-10);
});
