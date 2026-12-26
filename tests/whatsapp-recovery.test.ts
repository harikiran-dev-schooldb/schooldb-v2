import assert from "node:assert/strict";
import test from "node:test";

import {
  buildWhatsAppDeepLink,
  formatOverdueRecoveryMessage,
  normalizeIndianWhatsAppPhone,
  type OverdueRecoveryItem,
} from "../src/features/fees/whatsapp-recovery.ts";

const sampleItem: OverdueRecoveryItem = {
  studentId: "stu-1",
  studentName: "Sanjana Kumar",
  admissionNo: "DEMO26-0065",
  classSection: "X - B",
  phone: "+91 98765-43210",
  whatsappPhone: "919876543210",
  outstandingAmount: 12500,
  installmentCount: 4,
  installmentNames: ["Term 1", "Term 2", "Transport Q1", "Lab Fee"],
  oldestDueDate: "2026-09-15",
  daysOverdue: 102,
};

test("normalizeIndianWhatsAppPhone normalizes Indian formats cleanly", () => {
  assert.equal(normalizeIndianWhatsAppPhone("9876543210"), "919876543210");
  assert.equal(normalizeIndianWhatsAppPhone("09876543210"), "919876543210");
  assert.equal(normalizeIndianWhatsAppPhone("+91 98765-43210"), "919876543210");
  assert.equal(normalizeIndianWhatsAppPhone("12345"), null);
  assert.equal(normalizeIndianWhatsAppPhone(""), null);
});

test("formatOverdueRecoveryMessage includes Direct UPI, amount, tone, and summarizes installments", () => {
  const polite = formatOverdueRecoveryMessage({
    schoolName: "ABC Public School",
    directUpiId: "abcschool@okaxis",
    item: sampleItem,
    tone: "POLITE",
  });
  assert.match(polite, /gentle reminder/);
  assert.match(polite, /₹12,500/);
  assert.match(polite, /Term 1, Term 2, Transport Q1 \(\+1 more\)/);
  assert.match(polite, /abcschool@okaxis/);

  const urgent = formatOverdueRecoveryMessage({
    schoolName: "ABC Public School",
    directUpiId: null,
    item: sampleItem,
    tone: "URGENT",
  });
  assert.match(urgent, /Urgent notice/);
  assert.match(urgent, /102 days/);
  assert.doesNotMatch(urgent, /Direct UPI/);
});

test("buildWhatsAppDeepLink encodes message and rejects invalid phone numbers", () => {
  const link = buildWhatsAppDeepLink("9876543210", "Hello parent");
  assert.equal(link, "https://wa.me/919876543210?text=Hello%20parent");
  assert.equal(buildWhatsAppDeepLink("999", "Hello"), null);
});
