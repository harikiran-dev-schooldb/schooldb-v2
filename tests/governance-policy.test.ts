import assert from "node:assert/strict";
import { test } from "node:test";
import { approvalDueAt, approvalPendingKey, canDecideApproval, sameApprovalRevision } from "../src/features/governance/policy.ts";

const pending = { makerUserId: "maker", checkerUserId: null, status: "PENDING" };
test("maker cannot approve even with administrator role", () => {
  assert.equal(canDecideApproval({...pending, actorUserId:"maker", actorRole:"SUPER_ADMIN"}),false);
});
test("only independent administrators can decide pending requests", () => {
  assert.equal(canDecideApproval({...pending,actorUserId:"checker",actorRole:"SCHOOL_ADMIN"}),true);
  assert.equal(canDecideApproval({...pending,actorUserId:"checker",actorRole:"RECEPTIONIST"}),false);
  assert.equal(canDecideApproval({...pending,actorUserId:"checker",actorRole:"PARENT"}),false);
  assert.equal(canDecideApproval({...pending,status:"APPROVED",actorUserId:"checker",actorRole:"SUPER_ADMIN"}),false);
});
test("assigned checker is enforced", () => {
  assert.equal(canDecideApproval({...pending,checkerUserId:"principal",actorUserId:"other",actorRole:"SUPER_ADMIN"}),false);
  assert.equal(canDecideApproval({...pending,checkerUserId:"principal",actorUserId:"principal",actorRole:"SCHOOL_ADMIN"}),true);
});
test("deadlines and application revisions are deterministic", () => {
  const start=new Date("2026-11-29T12:00:00Z");
  assert.equal(approvalDueAt(start,24).toISOString(),"2026-11-30T12:00:00.000Z");
  assert.throws(()=>approvalDueAt(start,0));
  assert.throws(()=>approvalDueAt(start,169));
  assert.throws(()=>approvalDueAt(start,1.5));
  assert.equal(sameApprovalRevision(start,new Date(start.getTime())),true);
  assert.equal(sameApprovalRevision(start,new Date(start.getTime()+1)),false);
  assert.equal(approvalPendingKey("abc"),"ADMISSION_APPROVAL:abc");
});
