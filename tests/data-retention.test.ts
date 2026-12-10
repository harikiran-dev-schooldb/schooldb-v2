import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const source = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("retention controls are school-scoped, recently authenticated and non-destructive", () => {
  const service = source("src/features/privacy/data-retention.service.ts");
  const migration = source("prisma/migrations/20261211110000_school_data_retention/migration.sql");
  assert.match(service, /requireSensitiveSession\(member\)/);
  assert.match(service, /schoolId: member\.schoolId/g);
  assert.match(service, /automaticDeletionEnabled: false/g);
  assert.doesNotMatch(service, /deleteMany|\.delete\(/);
  assert.match(migration, /CHECK \("automaticDeletionEnabled" = false\)/);
  assert.match(migration, /ON DELETE CASCADE/);
});

test("retention candidate views return counts rather than protected rows", () => {
  const service = source("src/features/privacy/data-retention.service.ts");
  assert.match(service, /supportTicket\.count/);
  assert.match(service, /pushDeliveryReport\.count/);
  assert.match(service, /auditLog\.count/);
  assert.doesNotMatch(service, /findMany/);
  assert.match(service, /enforcement: "REVIEW_ONLY"/);
});
