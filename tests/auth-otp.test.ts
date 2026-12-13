import assert from "node:assert/strict";
import test from "node:test";

import {
  emailHash,
  managedClerkPhoneIdentifier,
  managedClerkIdentifiers,
  normalizeLoginEmail,
  phoneHash,
  shouldUseSchoolDbStudentIdentifiers,
} from "../src/features/auth/otp-identifiers.ts";

test("normalizes registered login email addresses", () => {
  assert.equal(
    normalizeLoginEmail("  Parent.Name+child@Example.COM "),
    "parent.name+child@example.com",
  );
});

test("rejects malformed login email addresses", () => {
  assert.equal(normalizeLoginEmail("parent@example"), null);
  assert.equal(normalizeLoginEmail("parent @example.com"), null);
  assert.equal(normalizeLoginEmail(""), null);
});

test("keeps email and mobile OTP challenge keys separate", () => {
  assert.notEqual(
    emailHash("school-1", "parent@example.com"),
    phoneHash("school-1", "parent@example.com"),
  );
});

test("new Clerk accounts reserve real email and E.164 mobile identifiers", () => {
  const identifiers = managedClerkIdentifiers({
    externalId: "schooldb:school:staff:9876543210",
    email: " Staff@Example.org ",
    phone: "98765 43210",
  });
  assert.equal(identifiers.emails[0], "staff@example.org");
  assert.match(
    identifiers.emails[1],
    /^account_[a-f0-9]{20}@schooldb\.example\.com$/,
  );
  assert.deepEqual(identifiers.phones, ["+919876543210"]);
});

test("shared or absent contacts retain the internal Clerk fallback", () => {
  const identifiers = managedClerkIdentifiers({
    externalId: "schooldb:school:student:student-id",
    email: null,
    phone: null,
  });
  assert.deepEqual(identifiers.phones, []);
  assert.match(
    identifiers.emails[0],
    /^account_[a-f0-9]{20}@schooldb\.example\.com$/,
  );
});

test("SchoolDB OTP staff phones do not require Clerk phone identifiers", () => {
  assert.equal(
    managedClerkPhoneIdentifier("98765 43210", "SCHOOLDB_OTP"),
    null,
  );
  assert.equal(
    managedClerkPhoneIdentifier("98765 43210", "CLERK"),
    "9876543210",
  );
});

test("new student accounts use SchoolDB verified contact flows", () => {
  assert.equal(shouldUseSchoolDbStudentIdentifiers({ role: "STUDENT" }), true);
  const identifiers = managedClerkIdentifiers({ externalId: "schooldb:school:student:student-id" });
  assert.equal(shouldUseSchoolDbStudentIdentifiers({ role: "STUDENT", existingEmails: identifiers.emails, existingPhones: [] }), true);
  assert.deepEqual(identifiers.phones, []);
  assert.equal(identifiers.emails.length, 1);
});

test("legacy native student identifiers and staff behavior are preserved", () => {
  assert.equal(shouldUseSchoolDbStudentIdentifiers({ role: "STUDENT", existingEmails: ["native@example.org"] }), false);
  assert.equal(shouldUseSchoolDbStudentIdentifiers({ role: "STUDENT", existingPhones: ["+919876543210"] }), false);
  assert.equal(shouldUseSchoolDbStudentIdentifiers({ role: "TEACHER" }), false);
  assert.equal(shouldUseSchoolDbStudentIdentifiers({ role: "SCHOOL_ADMIN" }), false);
});
