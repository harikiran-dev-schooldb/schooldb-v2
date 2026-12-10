import assert from "node:assert/strict";
import test from "node:test";

import { privacySafeAuditRow, privacySafeStudentActivity, privacySafeText } from "../src/lib/privacy-safe-projection.ts";

test("privacy-safe text redacts phones, email, Aadhaar-like identifiers and secrets", () => {
  const text = privacySafeText("Called +91 98765-43210 at parent@example.com Aadhaar 1234 5678 9012 OTP: 482911");
  assert.equal(text.includes("98765"), false);
  assert.equal(text.includes("parent@example.com"), false);
  assert.equal(text.includes("1234 5678 9012"), false);
  assert.equal(text.includes("482911"), false);
});

test("safe audit projection discards arbitrary metadata and malformed references", () => {
  const row = privacySafeAuditRow({ summary: "Updated 9876543210", entityId: "../../contact", metadata: { phone: "9876543210" } });
  assert.equal(row.summary, "Updated [protected]");
  assert.equal(row.entityId, null);
  assert.equal(row.metadata, undefined);
});

test("safe student activity keeps structure without historical metadata", () => {
  const row = privacySafeStudentActivity({ title: "Parent called", description: "Use 9876543210", sourceId: "receipt_123", metadata: { contact: "9876543210" } });
  assert.equal(row.description, "Use [protected]");
  assert.equal(row.sourceId, "receipt_123");
  assert.equal(row.metadata, undefined);
});
