import assert from "node:assert/strict";
import test from "node:test";

import {
  createAlumniSchema,
  engagementLabel,
  listAlumniSchema,
  updateAlumniSchema,
} from "../src/features/alumni/alumni.ts";
import { isAdmissionsPackageApiAllowed } from "../src/lib/route-access.ts";

test("alumni creation requires a valid graduation year", () => {
  assert.equal(createAlumniSchema.safeParse({ studentId: "student-1", graduationYear: 2026 }).success, true);
  assert.equal(createAlumniSchema.safeParse({ studentId: "student-1", graduationYear: 1900 }).success, false);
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

test("strict school packages only expose alumni when its route is enabled", () => {
  const base = { routeAccessRestricted: true, moduleAccessRestricted: true, defaultLandingRoute: null };
  assert.equal(isAdmissionsPackageApiAllowed({ ...base, allowedRoutes: ["students"] }, "/api/v1/alumni", "SCHOOL_ADMIN", "GET"), false);
  assert.equal(isAdmissionsPackageApiAllowed({ ...base, allowedRoutes: ["alumni"] }, "/api/v1/alumni/profile-1", "SCHOOL_ADMIN", "PATCH"), true);
});
