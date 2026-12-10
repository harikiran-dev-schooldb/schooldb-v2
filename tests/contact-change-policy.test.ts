import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const source = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("contact changes enforce maker-checker and mandatory reasons in database and service", () => {
  const migration = source("prisma/migrations/20261210160000_principal_contact_changes/migration.sql");
  const service = source("src/features/contact-access/change.service.ts");
  assert.match(migration, /"checkerMembershipId" <> "makerMembershipId"/);
  assert.match(migration, /length\(btrim\("decisionReason"\)\) >= 10/);
  assert.match(service, /makerMembershipId: \{ not: actor\.id \}/);
  assert.match(service, /decisionReason: z\.string\(\)\.trim\(\)\.min\(10\)/);
});

test("approval applies encrypted data only with exact source revision", () => {
  const service = source("src/features/contact-access/change.service.ts");
  assert.match(service, /record\.updatedAt\.getTime\(\) !== request\.expectedRecordUpdatedAt\.getTime\(\)/);
  assert.match(service, /updatedAt: record\.updatedAt/);
  assert.match(service, /updatedAt: nextVaultRevision\(record\.updatedAt\)/);
  assert.doesNotMatch(service, /student\.update|phone:\s*input|fatherPhone:\s*input/);
});

test("staff proposals cover every approved Principal device and bulk is bounded", () => {
  const service = source("src/features/contact-access/change.service.ts");
  assert.match(service, /z\.array\(requestItemSchema\)\.min\(1\)\.max\(25\)/);
  assert.match(service, /submittedIds\.length !== deviceIds\.length/);
  assert.match(service, /Create an encrypted proposal for every approved Principal device/);
});

test("ordinary audit metadata contains no original or proposed contact value", () => {
  const service = source("src/features/contact-access/change.service.ts");
  assert.match(service, /metadata: \{ field: request\.field, operation: request\.operation/);
  assert.doesNotMatch(service, /metadata: \{[^}]*proposal|metadata: \{[^}]*value/);
});
