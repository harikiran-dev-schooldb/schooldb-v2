import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
const card = readFileSync(new URL("../src/features/privacy/StudentContactVaultCard.tsx", import.meta.url), "utf8");
test("contact vault discards stale unlock results and locks on hidden tabs", () => {
  assert.match(card, /generation !== unlockGeneration.current/);
  assert.match(card, /visibilitychange/);
  assert.match(card, /pagehide/);
  assert.match(card, /unlockResult.data.schoolId !== school.id/);
});

test("student vault reads and writes recheck current tenant device key and membership in their transaction", () => {
  const route = readFileSync(new URL("../src/app/api/v1/vault/students/[id]/contact/route.ts", import.meta.url), "utf8");
  const helper = route.slice(route.indexOf("async function activeContactKey"), route.indexOf("async function handleContact"));
  for (const required of ['id: actor.id', 'schoolId: actor.schoolId', 'userId: actor.userId', 'status: "APPROVED"', 'revokedAt: null', 'isActive: true', 'status: "ACTIVE"', 'canOwnSchoolVault(membership)', 'vaultDeviceKeyEnvelope.findUnique']) assert.ok(helper.includes(required), required);
  for (const method of ["GET", "PUT"]) {
    const body = route.split("export async function " + method)[1].split("export async function ")[0];
    assert.ok(body.indexOf("prisma.$transaction") < body.indexOf("await activeContactKey"));
    assert.ok(body.indexOf("await activeContactKey") < body.indexOf("tx.encryptedStudentData.findUnique"));
    assert.match(body, /isolationLevel: "Serializable"/);
  }
  assert.match(route, /record.keyVersion !== keyVersion/);
  assert.match(route, /record.formatVersion !== VAULT_FORMAT_VERSION/);
  assert.doesNotMatch(route, /console\.error|apiHandler\(/);
});
test("locking during encryption prevents a pending vault save from starting and ignores stale responses", () => {
  const save = card.slice(card.indexOf("async function save()"));
  const guard = 'generation !== unlockGeneration.current || document.visibilityState !== "visible"';
  assert.ok(save.indexOf("await encryptContactPayload") < save.indexOf(guard));
  assert.ok(save.indexOf(guard) < save.indexOf("await fetch"));
  assert.ok(save.lastIndexOf(guard) > save.indexOf("await response.json"));
  assert.ok(save.lastIndexOf(guard) < save.indexOf("setRecord"));
});
