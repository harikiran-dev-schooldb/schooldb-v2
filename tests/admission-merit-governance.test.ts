import test from "node:test";
import assert from "node:assert/strict";
import {meritPercentage,rankMerit} from "../src/features/admissions/merit-policy.ts";
import {finalApprovalError} from "../src/features/admissions/approval-policy.ts";
const passed={status:"PASSED",score:40,maximum:50};
const waived={status:"NOT_REQUIRED",score:null,maximum:null};
test("merit normalizes each stage, excludes missing marks and all-waived applications",()=>{assert.equal(meritPercentage(passed,{status:"PASSED",score:90,maximum:100}),85);assert.equal(meritPercentage(passed,waived),80);assert.equal(meritPercentage(waived,waived),null);assert.equal(meritPercentage(passed,{...passed,score:null}),null);assert.equal(meritPercentage(passed,{...passed,status:"FAILED"}),null);});
test("ties share a rank",()=>{const submittedAt=new Date(0);assert.deepEqual(rankMerit([{id:"a",submittedAt,percentage:80},{id:"b",submittedAt,percentage:90},{id:"c",submittedAt,percentage:90},{id:"d",submittedAt,percentage:null}]).map(r=>[r.id,r.rank]),[["b",1],["c",1],["a",3]]);});
test("approval policy defaults preserve behavior and opt-in rules gate final approval",()=>{assert.equal(finalApprovalError(false,false,"RECEPTIONIST","SUBMITTED"),null);assert.ok(finalApprovalError(true,false,"RECEPTIONIST","UNDER_REVIEW"));assert.ok(finalApprovalError(true,true,"SCHOOL_ADMIN","SUBMITTED"));assert.equal(finalApprovalError(true,true,"SCHOOL_ADMIN","UNDER_REVIEW"),null);});
