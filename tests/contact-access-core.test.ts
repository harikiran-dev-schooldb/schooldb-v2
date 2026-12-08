import assert from "node:assert/strict";
import test from "node:test";
import { canApproveContactGrant, decideContactReveal, maskContact, type Actor, type Grant, type Placement } from "../src/features/privacy/contact-access-core.ts";

const now = new Date("2026-12-08T10:00:00Z");
const actor: Actor = { id: "teacher", schoolId: "school-a", role: "TEACHER", isActive: true };
const principal: Actor = { id: "principal", schoolId: "school-a", role: "SCHOOL_ADMIN", designation: "Principal", isActive: true };
const placement: Placement = { schoolId: "school-a", academicYearId: "year", classId: "class-a", sectionId: "section-a", active: true, academicYearActive: true };
const grant: Grant = { id: "grant", schoolId: "school-a", membershipId: actor.id, approvedBy: principal.id, approvedRole: actor.role, enabled: true, revokedAt: null, expiresAt: new Date(now.getTime() + 3600000), scope: { kind: "TEACHER_ASSIGNMENTS" } };
const input = { actor, studentSchoolId: actor.schoolId, studentActive: true, privacyMode: "STANDARD", hasEncryptedContact: false, field: "fatherPhone", reason: "ATTENDANCE", grant, studentPlacements: [placement], teacherPlacements: [placement], teacherActive: true, now };
test("teacher requires approved membership grant and current matching placement", () => {
  assert.equal(decideContactReveal(input), "ALLOW");
  assert.equal(decideContactReveal({ ...input, grant: null }), "NO_GRANT");
  assert.equal(decideContactReveal({ ...input, teacherPlacements: [{ ...placement, sectionId: "section-b" }] }), "OUT_OF_SCOPE");
  assert.equal(decideContactReveal({ ...input, teacherPlacements: [{ ...placement, academicYearActive: false }] }), "OUT_OF_SCOPE");
  assert.equal(decideContactReveal({ ...input, teacherPlacements: [{ ...placement, academicYearId: "old" }] }), "OUT_OF_SCOPE");
  assert.equal(decideContactReveal({ ...input, teacherActive: false }), "TEACHER_DISABLED");
});
test("teacher reassignment immediately uses the new live placement", () => {
  const next = { ...placement, classId: "class-b", sectionId: "section-b" };
  assert.equal(decideContactReveal({ ...input, teacherPlacements: [next] }), "OUT_OF_SCOPE");
  assert.equal(decideContactReveal({ ...input, studentPlacements: [next], teacherPlacements: [next] }), "ALLOW");
});
test("cross-tenant records, grants, placements and roles fail closed", () => {
  assert.equal(decideContactReveal({ ...input, studentSchoolId: "school-b" }), "TENANT");
  assert.equal(decideContactReveal({ ...input, grant: { ...grant, schoolId: "school-b" } }), "NO_GRANT");
  assert.equal(decideContactReveal({ ...input, grant: { ...grant, membershipId: "other" } }), "NO_GRANT");
  assert.equal(decideContactReveal({ ...input, teacherPlacements: [{ ...placement, schoolId: "school-b" }] }), "OUT_OF_SCOPE");
  assert.equal(decideContactReveal({ ...input, actor: { ...actor, role: "ACCOUNTANT" } }), "NO_GRANT");
});
test("expired, disabled and revoked grants and accounts cannot reveal", () => {
  assert.equal(decideContactReveal({ ...input, grant: { ...grant, expiresAt: now } }), "EXPIRED");
  assert.equal(decideContactReveal({ ...input, grant: { ...grant, enabled: false } }), "REVOKED");
  assert.equal(decideContactReveal({ ...input, grant: { ...grant, revokedAt: now } }), "REVOKED");
  assert.equal(decideContactReveal({ ...input, actor: { ...actor, isActive: false } }), "INACTIVE");
});
test("office roles default deny and selected scopes do not leak other sections", () => {
  const office = { ...actor, id: "office", role: "RECEPTIONIST" };
  const officeGrant: Grant = { ...grant, membershipId: office.id, approvedRole: office.role, scope: { kind: "SELECTED", targets: [{ classId: "class-a", sectionId: "section-a" }] } };
  assert.equal(decideContactReveal({ ...input, actor: office, grant: null }), "NO_GRANT");
  assert.equal(decideContactReveal({ ...input, actor: office, grant: officeGrant }), "ALLOW");
  assert.equal(decideContactReveal({ ...input, actor: office, grant: officeGrant, studentPlacements: [{ ...placement, sectionId: "section-b" }] }), "OUT_OF_SCOPE");
});
test("only designated principal can approve, with fresh auth and explicit school-wide confirmation", () => {
  const request = { principal, requester: actor, scope: grant.scope, recentAuthentication: true, schoolWideConfirmed: false, expiresAt: grant.expiresAt, now };
  assert.equal(canApproveContactGrant(request), true);
  assert.equal(canApproveContactGrant({ ...request, principal: { ...principal, role: "SUPER_ADMIN" } }), false);
  assert.equal(canApproveContactGrant({ ...request, principal: { ...principal, designation: "Administrator" } }), false);
  assert.equal(canApproveContactGrant({ ...request, recentAuthentication: false }), false);
  assert.equal(canApproveContactGrant({ ...request, requester: { ...actor, schoolId: "school-b" } }), false);
  assert.equal(canApproveContactGrant({ ...request, expiresAt: now }), false);
  const office = { ...actor, role: "ACCOUNTANT" };
  const wide = { ...request, requester: office, scope: { kind: "SCHOOL_WIDE" } as const };
  assert.equal(canApproveContactGrant(wide), false);
  assert.equal(canApproveContactGrant({ ...wide, schoolWideConfirmed: true }), true);
  assert.equal(canApproveContactGrant({ ...wide, requester: actor, schoolWideConfirmed: true }), false);
});
test("vault and non-standard school policy block legacy plaintext even for principal", () => {
  assert.equal(decideContactReveal({ ...input, hasEncryptedContact: true }), "VAULT_ONLY");
  assert.equal(decideContactReveal({ ...input, actor: principal, privacyMode: "SCHOOL_ENCRYPTED" }), "VAULT_ONLY");
  assert.equal(decideContactReveal({ ...input, privacyMode: "NO_COLLECTION" }), "VAULT_ONLY");
});
test("invalid field/reason never authorizes and masks contain no digits", () => {
  assert.equal(decideContactReveal({ ...input, field: "studentAadhar" }), "INVALID_FIELD");
  assert.equal(decideContactReveal({ ...input, reason: "raw reason" }), "INVALID_REASON");
  assert.equal(maskContact("9876543210"), "••••••••••");
  assert.equal(maskContact(null), null);
});
