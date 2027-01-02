import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeAuditMetadata, sanitizeAuditText } from "../src/lib/audit-sanitization.ts";
import { withAuditContext, auditCorrelationId } from "../src/lib/audit-context.ts";
test("nested audit secrets and contacts are redacted without removing business totals", () => {
  const result = sanitizeAuditMetadata({ amount: 100, previous: { password: "credential", apiKey: "private", recoveryEnvelope: "material", otp: "secret-otp", emailOtpEnabled: true, parentPhone: "9876543210", phone: 9876543210 }, updated: [{ enabled: true, accessToken: "credential", email: "private@example.invalid" }] });
  const text = JSON.stringify(result);
  assert.ok(!text.includes("credential")); assert.ok(!text.includes("secret-otp")); assert.ok(text.includes('"emailOtpEnabled":true')); assert.ok(!text.includes("9876543210")); assert.ok(!text.includes("private@example")); assert.ok(text.includes('"amount":100')); assert.ok(text.includes('"enabled":true'));
});
test("free-text audit values redact contact and credential patterns", () => {
  const value = sanitizeAuditText("Updated 9876543210 parent@example.invalid Bearer bearer-value secret=private-value");
  for (const secret of ["9876543210", "parent@example", "bearer-value", "private-value"]) assert.ok(!value.includes(secret));
});
test("audit recursion and arrays are bounded", () => {
  const circular: Record<string, unknown> = {}; circular.child = circular;
  assert.doesNotThrow(() => sanitizeAuditMetadata(circular));
  assert.equal((sanitizeAuditMetadata(Array.from({ length: 2000 }, () => 1)) as unknown[]).length, 1000);
});
test("correlation IDs stay within a request and never leak between concurrent requests", async () => {
  const values = await Promise.all([1, 2].map(() => withAuditContext(async () => { const id = auditCorrelationId(); await Promise.resolve(); assert.equal(auditCorrelationId(), id); return id; })));
  assert.notEqual(values[0], values[1]);
});
