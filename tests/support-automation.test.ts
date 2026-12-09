import assert from "node:assert/strict";import test from "node:test";import {parseSupportAutomation,supportAutomationSchema} from "../src/lib/support-automation.ts";
test("legacy SLA behavior retained; routing is manual",()=>assert.deepEqual(parseSupportAutomation(null),{assignments:{},escalationEnabled:true,escalationGraceHours:0}));
test("invalid persisted settings fail closed",()=>{assert.equal(parseSupportAutomation({escalationGraceHours:-1}).escalationEnabled,false);assert.equal(supportAutomationSchema.safeParse({escalationGraceHours:169}).success,false);});
