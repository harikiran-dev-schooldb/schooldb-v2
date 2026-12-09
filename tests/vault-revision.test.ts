import assert from "node:assert/strict";
import test from "node:test";
import { nextVaultRevision } from "../src/features/privacy/vault-revision.ts";

test("vault revisions increase for simultaneous and backward-clock writes", () => {
  const previous = new Date("2026-12-01T00:00:00.000Z");
  assert.equal(nextVaultRevision(previous, previous.getTime()).getTime(), previous.getTime() + 1);
  assert.equal(nextVaultRevision(previous, previous.getTime() - 1000).getTime(), previous.getTime() + 1);
  assert.equal(nextVaultRevision(previous, previous.getTime() + 1000).getTime(), previous.getTime() + 1000);
});
