import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = readFileSync(new URL("../src/features/privacy/emergency-access.service.ts", import.meta.url), "utf8");
const revocationSource = readFileSync(new URL("../src/lib/authorization/revocation.ts", import.meta.url), "utf8");
const combinedSource = `${source}\n${revocationSource}`;

test("emergency staff revocation is tenant-scoped, recently authenticated and comprehensive", () => {
  assert.match(source, /canOwnSchoolVault\(actor\)/);
  assert.match(source, /requireSensitiveSession\(actor\)/);
  assert.match(source, /schoolId: actor\.schoolId/);
  assert.match(source, /revokeStaffAuthorizations\(tx,/);
  for (const model of ["membership", "contactAccessGrant", "contactAccessRequest", "contactRevealRequest", "authenticationEvent", "vaultDevice"]) {
    assert.match(combinedSource, new RegExp(`tx\\.${model}\\.updateMany`));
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
  assert.match(combinedSource, /status: \{ in: \["PENDING", "DELIVERED"\] \}/);
  assert.match(combinedSource, /data: \{ status: "REVOKED" \}/);
  assert.doesNotMatch(combinedSource, /status: "REVOKED", expiresAt:/);
  assert.match(combinedSource, /tx\.contactChangeRequest\.updateMany/);
  assert.match(combinedSource, /makerMembershipId: input\.targetMembershipId,\s*status: "PENDING"/);
  assert.match(combinedSource, /status: "CANCELLED",\s*checkerMembershipId: actorMembershipId/);
  assert.ok(source.indexOf("canOwnSchoolVault(principal)") < source.indexOf("tx.membership.updateMany"));
});
