import assert from "node:assert/strict";
import test from "node:test";
import { contactAccessDecision, contactScopeDecision, validContactScope, canApproveContactAccess, type Actor, type Grant } from "../src/features/contact-access/policy.ts";
const now = new Date("2026-12-08T12:00:00Z");
const actor: Actor = {id:"teacher",schoolId:"school-a",role:"TEACHER",isActive:true};
const grant: Grant = {id:"g",membershipId:actor.id,schoolId:actor.schoolId,scope:"ASSIGNED_CLASSES",classIds:[],sectionIds:[],approvedAt:new Date(now.getTime()-1000),expiresAt:new Date(now.getTime()+1000),revokedAt:null};
const assigned = {academicYearId:"year-a",classId:"class-a",sectionId:"section-a"};
const base = {actor,studentSchoolId:"school-a",grant,now,privacyMode:"STANDARD",hasEncryptedContact:false,activeTeacher:true,enrollments:[{...assigned,schoolId:"school-a",active:true,academicYearActive:true}],assignments:[assigned]};
test("teacher grant follows current assignment, not historical or unrelated classes",()=>{
  assert.equal(contactAccessDecision(base),"ALLOWED");
  assert.equal(contactAccessDecision({...base,assignments:[]}),"DENIED_TEACHER_SCOPE");
  assert.equal(contactAccessDecision({...base,assignments:[{...assigned,sectionId:"section-b"}]}),"DENIED_TEACHER_SCOPE");
  assert.equal(contactAccessDecision({...base,enrollments:[{...base.enrollments[0],academicYearActive:false}]}),"DENIED_TEACHER_SCOPE");
  assert.equal(contactAccessDecision({...base,activeTeacher:false}),"DENIED_TEACHER_SCOPE");
});
test("no grant, disabled account, cross-tenant, another membership, expiry and revocation deny",()=>{
  assert.notEqual(contactAccessDecision({...base,grant:null}),"ALLOWED");
  assert.notEqual(contactAccessDecision({...base,actor:{...actor,isActive:false}}),"ALLOWED");
  assert.notEqual(contactAccessDecision({...base,studentSchoolId:"school-b"}),"ALLOWED");
  assert.notEqual(contactAccessDecision({...base,grant:{...grant,schoolId:"school-b"}}),"ALLOWED");
  assert.notEqual(contactAccessDecision({...base,grant:{...grant,membershipId:"other"}}),"ALLOWED");
  assert.notEqual(contactAccessDecision({...base,now:grant.expiresAt!}),"ALLOWED");
  assert.notEqual(contactAccessDecision({...base,grant:{...grant,revokedAt:now}}),"ALLOWED");
});
test("office staff explicitly selected scope or school-wide, never implied by role",()=>{
  const office={...actor,role:"RECEPTIONIST"};
  const scoped:Grant={...grant,scope:"SELECTED",sectionIds:["section-a"]};
  assert.equal(contactAccessDecision({...base,actor:office,grant:scoped}),"ALLOWED");
  assert.notEqual(contactAccessDecision({...base,actor:office,grant:{...scoped,sectionIds:["section-b"]}}),"ALLOWED");
  assert.notEqual(contactAccessDecision({...base,actor:office,grant:null}),"ALLOWED");
  assert.equal(contactAccessDecision({...base,actor:office,grant:{...grant,scope:"SCHOOL_WIDE"}}),"ALLOWED");
  assert.equal(validContactScope(actor,{...grant,scope:"SCHOOL_WIDE"}),false);
});
test("only explicit school Privacy Authority approves; encrypted copies remain outside legacy reveal",()=>{
  assert.equal(canApproveContactAccess({...actor,role:"SCHOOL_ADMIN",designation:"Principal",isPrivacyAuthority:true}),true);
  assert.equal(canApproveContactAccess({...actor,role:"SCHOOL_ADMIN",designation:"Principal",isPrivacyAuthority:false}),false);
  assert.equal(canApproveContactAccess({...actor,role:"SUPER_ADMIN",designation:"Principal",isPrivacyAuthority:true}),false);
  assert.equal(canApproveContactAccess({...actor,role:"SCHOOL_ADMIN",designation:"Administrator"}),false);
  assert.notEqual(contactAccessDecision({...base,hasEncryptedContact:true}),"ALLOWED");
  assert.notEqual(contactAccessDecision({...base,privacyMode:"SCHOOL_ENCRYPTED"}),"ALLOWED");
});

test("never-expiring grants remain scoped and revocable", () => {
  const permanent: Grant = {...grant, expiresAt: null};
  const later = new Date("2090-01-01T00:00:00Z");
  const input = {...base, grant: permanent, now: later};
  assert.equal(contactAccessDecision(input), "ALLOWED");
  assert.notEqual(contactAccessDecision({...input, assignments: []}), "ALLOWED");
  assert.notEqual(contactAccessDecision({...input, activeTeacher: false}), "ALLOWED");
  assert.notEqual(contactAccessDecision({...input, actor: {...actor, isActive: false}}), "ALLOWED");
  assert.notEqual(contactAccessDecision({...input, studentSchoolId: "another-school"}), "ALLOWED");
  assert.notEqual(contactAccessDecision({...input, grant: {...permanent, revokedAt: later}}), "ALLOWED");
  assert.notEqual(contactAccessDecision({...input, hasEncryptedContact: true}), "ALLOWED");
  const office = {...actor, role: "RECEPTIONIST"};
  const scoped: Grant = {...permanent, scope: "SELECTED", sectionIds: ["section-a"]};
  assert.equal(contactAccessDecision({...input, actor: office, grant: scoped}), "ALLOWED");
  assert.notEqual(contactAccessDecision({...input, actor: office, grant: {...scoped, sectionIds: ["other"]}}), "ALLOWED");
});

test("disabled staff cannot request, receive or use even never-expiring grants",()=>{
  const disabled={...actor,contactAccessRequestsEnabled:false};
  const permanent={...grant,expiresAt:null};
  assert.equal(validContactScope(disabled,permanent),false);
  assert.equal(contactAccessDecision({...base,actor:disabled,grant:permanent}),"DENIED_STAFF_DISABLED");
  assert.equal(contactAccessDecision({...base,actor:{...disabled,role:"RECEPTIONIST"},grant:{...permanent,scope:"SCHOOL_WIDE"}}),"DENIED_STAFF_DISABLED");
  assert.notEqual(contactAccessDecision({...base,actor:{...disabled,contactAccessRequestsEnabled:true},grant:{...permanent,revokedAt:now}}),"ALLOWED");
});

test("encrypted mediation scope eligibility is not permission to reveal legacy plaintext", () => {
  const encrypted = {...base, hasEncryptedContact: true};
  assert.equal(contactScopeDecision(encrypted), "ALLOWED");
  assert.equal(contactAccessDecision(encrypted), "DENIED_VAULT_MEDIATION_REQUIRED");
  assert.equal(contactScopeDecision({...encrypted, grant: null}), "DENIED_GRANT");
  assert.equal(contactScopeDecision({...encrypted, grant: {...grant, revokedAt: now}}), "DENIED_EXPIRED_OR_REVOKED");
  assert.equal(contactScopeDecision({...encrypted, studentSchoolId: "other"}), "DENIED_TENANT_OR_ACCOUNT");
  assert.equal(contactScopeDecision({...encrypted, assignments: []}), "DENIED_TEACHER_SCOPE");
  assert.equal(contactAccessDecision({...encrypted, actor: {...actor, role: "SCHOOL_ADMIN", designation: "Principal"}}), "DENIED_VAULT_MEDIATION_REQUIRED");
});


test("production enforcement and emergency holds deny legacy reveals even with an active grant", () => {
  assert.equal(contactAccessDecision({ ...base, privacyBoundaryActive: true }), "DENIED_VAULT_MEDIATION_REQUIRED");
  assert.equal(contactAccessDecision({ ...base, privacyBoundaryActive: false }), "ALLOWED");
});
