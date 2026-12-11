import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const source = (path: string) => readFileSync(new URL("../" + path, import.meta.url), "utf8");

test("encrypted delivery revalidates membership, session, grant and scope before one-time consumption", () => {
  const service = source("src/features/contact-access/delivery.service.ts");
  assert.match(service, /recipientSessionFingerprint: context\.sessionFingerprint/);
  assert.match(service, /status: "DELIVERED", consumedAt: null/);
  assert.match(service, /await authorizedEncryptedStudent\(tx, context, member, request\.studentId\)/);
  assert.match(service, /data: \{ status: "CONSUMED", consumedAt: new Date\(\) \}/);
});

test("delivery API forbids browser and intermediary caching", () => {
  const route = source("src/app/api/v1/contact-delivery/route.ts");
  assert.match(route, /private, no-store, max-age=0/);
  assert.match(route, /Pragma", "no-cache/);
});

test("Principal delivery decrypts only the requested field and staff keys remain ephemeral", () => {
  const principal = source("src/features/contact-access/ContactDeliveryInbox.tsx");
  const staff = source("src/features/contact-access/ContactAccessWorkspace.tsx");
  assert.match(principal, /payload\[item\.binding\.field/);
  assert.match(principal, /encryptContactDelivery/);
  assert.match(staff, /generateContactRecipientKeyPair\(\)/);
  assert.doesNotMatch(staff, /localStorage\.setItem[\s\S]{0,120}ContactRecipient/);
  assert.match(staff, /Math\.min\(30_000/);
});

test("delivery tables preserve request audit while permitting expired ciphertext cleanup", () => {
  const migration = source("prisma/migrations/20261210150000_encrypted_contact_delivery/migration.sql");
  assert.match(migration, /BEFORE UPDATE ON "ContactEncryptedDelivery"/);
  assert.doesNotMatch(migration, /BEFORE UPDATE OR DELETE ON "ContactEncryptedDelivery"/);
  assert.match(migration, /INTERVAL '30 seconds'/);
});
