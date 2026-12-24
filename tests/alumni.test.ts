import assert from "node:assert/strict";
import test from "node:test";

import {
  createAlumniSchema,
  canContactAlumnus,
  compareAlumniRegister,
  engagementLabel,
  listAlumniSchema,
  updateOwnAlumniSchema,
  updateAlumniSchema,
} from "../src/features/alumni/alumni.ts";
import { isAdmissionsPackageApiAllowed } from "../src/lib/route-access.ts";

test("alumni creation requires a valid graduation year", () => {
  assert.equal(createAlumniSchema.safeParse({ studentId: "student-1", graduationYear: 2026 }).success, true);
  assert.equal(createAlumniSchema.safeParse({ studentId: "student-1", graduationYear: 1900 }).success, false);
});

test("alumni self-service accepts public profile fields only", () => {
  assert.equal(updateOwnAlumniSchema.safeParse({ currentCity: "Pune", contactConsent: true }).success, true);
  assert.equal(updateOwnAlumniSchema.safeParse({ engagementStatus: "DONOR" }).success, false);
  assert.equal(updateOwnAlumniSchema.safeParse({ notes: "Change internal notes" }).success, false);
});

test("alumni updates normalize empty optional fields", () => {
  const parsed = updateAlumniSchema.parse({ occupation: "", linkedinUrl: "" });
  assert.equal(parsed.occupation, null);
  assert.equal(parsed.linkedinUrl, null);
  assert.deepEqual(Object.keys(parsed).sort(), ["linkedinUrl", "occupation"]);
});

test("alumni list filters accept supported engagement stages", () => {
  const parsed = listAlumniSchema.parse({ graduationYear: "2024", engagementStatus: "MENTOR" });
  assert.equal(parsed.graduationYear, 2024);
  assert.equal(engagementLabel(parsed.engagementStatus!), "Mentor");
  assert.equal(listAlumniSchema.safeParse({ engagementStatus: "UNKNOWN" }).success, false);
});

test("alumni pages are bounded and support recorded leaving-class filters", () => {
  const input = listAlumniSchema.parse({ page: "3", pageSize: "50", graduationClass: "X - B" });
  assert.equal(input.page, 3);
  assert.equal(input.pageSize, 50);
  assert.equal(input.graduationClass, "X - B");
  assert.equal(listAlumniSchema.safeParse({ page: 0 }).success, false);
  assert.equal(listAlumniSchema.safeParse({ pageSize: 201 }).success, false);
});

test("alumni registers group latest batch first then leaving class, section and natural admission", () => {
  const profile = (id: string, graduationYear: number, graduationClass: string | null, admissionNo: string) => ({ id, graduationYear, graduationClass, student: { admissionNo } });
  const sorted = [profile("old", 2025, "X - A", "ADM-1"), profile("b", 2026, "X - B", "ADM-1"), profile("a10", 2026, "X - A", "ADM-10"), profile("a2", 2026, "X - A", "ADM-2"), profile("unknown", 2026, null, "ADM-1")].sort(compareAlumniRegister);
  assert.deepEqual(sorted.map(item => item.id), ["a2", "a10", "b", "unknown", "old"]);
});

test("consent does not override an alumnus's do-not-contact preference", () => {
  assert.equal(canContactAlumnus({ contactConsent: true, engagementStatus: "DO_NOT_CONTACT" }), false);
  assert.equal(canContactAlumnus({ contactConsent: false, engagementStatus: "CONTACTED" }), false);
  assert.equal(canContactAlumnus({ contactConsent: true, engagementStatus: "MENTOR" }), true);
});

test("strict school packages only expose alumni when its route is enabled", () => {
  const base = { routeAccessRestricted: true, moduleAccessRestricted: true, defaultLandingRoute: null };
  assert.equal(isAdmissionsPackageApiAllowed({ ...base, allowedRoutes: ["students"] }, "/api/v1/alumni", "SCHOOL_ADMIN", "GET"), false);
  assert.equal(isAdmissionsPackageApiAllowed({ ...base, allowedRoutes: ["alumni"] }, "/api/v1/alumni/profile-1", "SCHOOL_ADMIN", "PATCH"), true);
});
