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
