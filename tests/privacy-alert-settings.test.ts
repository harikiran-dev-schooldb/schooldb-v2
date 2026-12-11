import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const service = readFileSync(new URL("../src/features/contact-access/service.ts", import.meta.url), "utf8");

test("contact anomaly thresholds are school-scoped and Principal configurable", () => {
  assert.match(service, /schoolPrivacyAlertSetting\.findUnique\(\{ where: \{ schoolId \} \}\)/);
  assert.match(service, /revealThresholdPerHour/);
  assert.match(service, /deniedThresholdPerHour/);
  assert.match(service, /const approver = await principal\(tx, context\)/);
  assert.match(service, /escalation recipient must be an active school administrator/i);
});

test("contact anomaly notifications contain no contact value and are deduplicated hourly", () => {
  assert.match(service, /kind: action === "REVEALED" \? "UNUSUAL_REVEAL_ACTIVITY" : "SUSPICIOUS_ACCESS"/);
  assert.match(service, /Math\.floor\(Date\.now\(\) \/ \(60 \* 60_000\)\)/);
  assert.match(service, /\["REVEALED", "CONSUMED"\]/);
  assert.match(readFileSync(new URL("../src/features/contact-access/delivery.service.ts", import.meta.url), "utf8"), /maybeQueueContactAlert\(context\.schoolId, context\.membershipId, "REVEALED"\)/);
  const helper = service.slice(service.indexOf("async function maybeQueueContactAlert"), service.indexOf("export async function updateContactAlertSettings"));
  assert.doesNotMatch(helper, /phone|ciphertext|wrappedKey|recovery/);
});
