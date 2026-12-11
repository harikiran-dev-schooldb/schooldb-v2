import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const policy = JSON.parse(readFileSync(new URL("../config/production-secret-rotation.json", import.meta.url), "utf8"));

test("production credential classes have bounded rotation ages without secret values", () => {
  assert.equal(policy.version, 1);
  assert.ok(policy.credentials.length >= 8);
  assert.equal(new Set(policy.credentials.map((item: { name: string }) => item.name)).size, policy.credentials.length);
  for (const item of policy.credentials) {
    assert.match(item.name, /^[A-Z][A-Z0-9_]+$/);
    assert.ok(Number.isInteger(item.maximumAgeDays) && item.maximumAgeDays >= 1 && item.maximumAgeDays <= 365);
    assert.deepEqual(Object.keys(item).sort(), ["maximumAgeDays", "name"]);
  }
});
