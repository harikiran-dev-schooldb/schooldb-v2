import assert from "node:assert/strict";
import test from "node:test";

import { scanTrackedFile } from "../scripts/secret-scan-core.mjs";

test("secret scanner rejects credential files and common production secrets", () => {
  assert.equal(scanTrackedFile("config/service-account.json", "{}").length, 1);
  assert.equal(scanTrackedFile("certs/server.pem", "redacted").length, 1);
  assert.equal(scanTrackedFile("src/config.ts", "const key = 'AKIAABCDEFGHIJKLMNOP'").length, 1);
  assert.equal(scanTrackedFile("src/config.ts", "postgresql://admin:real-password@db.example/school").length, 1);
});

test("secret scanner permits documented placeholders and normal source", () => {
  assert.deepEqual(scanTrackedFile(".env.example", "DATABASE_URL=postgresql://USER:PASSWORD@HOST/DB"), []);
  assert.deepEqual(scanTrackedFile("docs/security.md", "Synthetic example: postgresql://user:placeholder@host/db"), []);
  assert.deepEqual(scanTrackedFile("src/config.ts", "export const region = 'ap-south-1'"), []);
});
