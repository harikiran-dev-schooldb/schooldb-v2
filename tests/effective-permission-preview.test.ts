import { test } from "node:test";
import assert from "node:assert/strict";
import { previewAuthorization } from "../src/lib/authorization/preview.ts";
import { BASE_ROLES, type AuthorizationActor } from "../src/lib/authorization/types.ts";
function actor(role: string): AuthorizationActor { return { schoolId: "school", userId: "user", membershipId: "member", role, isMembershipActive: true, customPermissionsEnabled: false, permissions: [], school: { moduleAccessRestricted: false, routeAccessRestricted: false, allowedRoutes: [] } }; }
test("saved permission preview never confers privacy authority through role/designation", () => {
  for (const role of BASE_ROLES) {
    const preview = previewAuthorization({ ...actor(role), designation: "Principal", isPrivacyAuthority: false });
    assert.equal(preview.privacy.allowed, false);
    assert.ok(preview.explanation.includes("grants no access"));
  }
});
test("preview uses the central permission override and feature switches", () => {
  const restricted = previewAuthorization({ ...actor("ACCOUNTANT"), customPermissionsEnabled: true, permissions: ["FEES:VIEW"] });
  assert.equal(restricted.checks.find(c => c.permission === "FEES:UPDATE")?.allowed, false);
  const teacher = previewAuthorization(actor("TEACHER"));
  assert.equal(teacher.checks.find(c => c.permission === "ATTENDANCE:VIEW")?.allowed, false);
  assert.equal(previewAuthorization({ ...actor("SCHOOL_ADMIN"), isMembershipActive: false }).privacy.allowed, false);
});
