import test from "node:test";
import assert from "node:assert/strict";
import { schoolDayBounds,reviewQueueFilter,scorePercent } from "../src/features/admissions/review-queue-policy.ts";
test("school day boundaries are in IST, not server time",()=>{const {start,end}=schoolDayBounds(new Date("2026-11-30T20:00:00Z"));assert.equal(start.toISOString(),"2026-11-30T18:30:00.000Z");assert.equal(end.toISOString(),"2026-12-01T18:30:00.000Z");});
test("only known action filters are accepted",()=>{assert.equal(reviewQueueFilter("documents"),"documents");assert.equal(reviewQueueFilter("unknown"),undefined);});
test("percentages respect maximum marks and preserve zero",()=>{assert.equal(scorePercent(0,20),0);assert.equal(scorePercent(7,12),58.3);assert.equal(scorePercent(null,100),null);});
