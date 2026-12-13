import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { buildPaidCorrectionPlan } from "../src/features/student-enrollments/paid-class-correction.ts";
import { receiptIdentity } from "../src/features/fee-payments/receipt-context.ts";
import { redactContactPhonesDeep } from "../src/features/contact-access/preview.ts";

const source = { id:"old", planId:"old-plan", active:true, categoryId:"tuition", term:"Term 1", payablePaise:1000000, paidPaise:800000 };
const target = { key:"template:new", templateId:"new", planId:"new-plan", categoryId:"tuition", term:"Term 1", payablePaise:1200000, paidPaise:0 };
const allocation = { id:"allocation", paymentId:"receipt", installmentId:"old", amountPaise:800000, providerLinked:false };
test("eligible paid correction transfers the exact amount without inventing a receipt", () => {
  const plan = buildPaidCorrectionPlan([source],[target],[allocation]);
  assert.deepEqual(plan.errors,[]);
  assert.equal(plan.transferPaise,800000);
  assert.deepEqual(plan.moves,[{allocationId:"allocation",paymentId:"receipt",sourceId:"old",targetKey:"template:new",amountPaise:800000}]);
  assert.equal(target.payablePaise-plan.transferPaise,400000);
});
test("retained shared fee plan never moves provider-linked payments", () => {
  const plan=buildPaidCorrectionPlan([source],[{...target,id:"old",key:"existing:old",paidPaise:source.paidPaise}],[{...allocation,providerLinked:true}]);
  assert.deepEqual(plan.errors,[]);
  assert.equal(plan.moves.length,0);
});
test("ambiguous, excess, provider-linked and unreconciled transfers are blocked", () => {
  assert.ok(buildPaidCorrectionPlan([source],[target,{...target,key:"another"}],[allocation]).errors.length);
  assert.ok(buildPaidCorrectionPlan([source],[{...target,payablePaise:799999}],[allocation]).errors.length);
  assert.ok(buildPaidCorrectionPlan([source],[target],[{...allocation,providerLinked:true}]).errors.length);
  assert.ok(buildPaidCorrectionPlan([source],[target],[{...allocation,amountPaise:799999}]).errors.length);
  assert.ok(buildPaidCorrectionPlan([source],[],[allocation]).errors.length);
});
test("receipt display prefers original identity and labels legacy fallback", () => {
  const fallback={admissionNo:"ARCHIVED-x",studentName:"Old",className:"7",sectionName:"A",academicYearName:"2026-27"};
  const original={...fallback,admissionNo:"1050",className:"6",source:"AT_ISSUE"};
  assert.deepEqual(receiptIdentity(original,fallback),original);
  assert.equal(receiptIdentity(null,fallback).source,"CURRENT_PROFILE");
});
test("nested phone redaction preserves original data and date serialization", () => {
  const date=new Date("2026-06-01");
  const input={data:[{student:{phone:"123",fatherPhone:"456",doctorPhone:"789",fullName:"Synthetic"},date}]};
  const masked=redactContactPhonesDeep(input);
  assert.deepEqual(masked.data[0].student,{phone:null,fatherPhone:null,doctorPhone:null,fullName:"Synthetic"});
  assert.equal(masked.data[0].date,date);
  assert.equal(input.data[0].student.phone,"123");
});
test("reuse is bound to conversion and old records remain reserved until conversion succeeds", () => {
  const service=readFileSync("src/features/admissions/admission.service.ts","utf8");
  assert.match(service,/archiveAdmissionForReuse\(tx/);
  assert.match(service,/admissionNumberReused: Boolean\(reused\)/);
  const guard=readFileSync("prisma/migrations/20261213130100_admission_reuse_receipt_context/migration.sql","utf8");
  assert.match(guard,/Archived admission identity is immutable/);
  assert.match(guard,/Receipt context is immutable/);
});
