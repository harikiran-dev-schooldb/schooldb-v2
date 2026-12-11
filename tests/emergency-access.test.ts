import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../src/features/privacy/emergency-access.service.ts", import.meta.url), "utf8");

test("emergency staff revocation is tenant-scoped, recently authenticated and comprehensive", () => {
  assert.match(source, /canOwnSchoolVault\(actor\)/);
  assert.match(source, /requireSensitiveSession\(actor\)/);
  assert.match(source, /schoolId: actor\.schoolId/);
  for (const model of ["membership", "contactAccessGrant", "contactAccessRequest", "contactRevealRequest", "authenticationEvent", "vaultDevice"]) {
    assert.match(source, new RegExp(`tx\\.${model}\\.updateMany`));
  }
  assert.match(source, /client\.sessions\.revokeSession/);
  assert.match(source, /clerkRevocationPending = true/);
});

test("emergency staff revocation refuses implicit Principal succession", () => {
  assert.match(source, /Use the Principal succession workflow/);
  assert.ok(source.indexOf("canOwnSchoolVault(member)") < source.indexOf("tx.membership.updateMany"));
});


test("emergency revocation is compatible with database constraints and cancels outstanding changes", () => {
  const migration = readFileSync(new URL("../prisma/migrations/20261211130000_contact_reveal_revocation_status/migration.sql", import.meta.url), "utf8");
  assert.match(migration, /CHECK \("status" IN \('PENDING','DELIVERED','CONSUMED','EXPIRED','REVOKED'\)\)/);
  assert.match(source, /status: \{ in: \["PENDING", "DELIVERED"\] \}/);
  assert.match(source, /data: \{ status: "REVOKED" \}/);
  assert.doesNotMatch(source, /status: "REVOKED", expiresAt:/);
  assert.match(source, /tx\.contactChangeRequest\.updateMany/);
  assert.match(source, /makerMembershipId: member\.id, status: "PENDING"/);
  assert.match(source, /status: "CANCELLED", checkerMembershipId: actor\.id/);
  assert.ok(source.indexOf("canOwnSchoolVault(principal)") < source.indexOf("tx.membership.updateMany"));
});
