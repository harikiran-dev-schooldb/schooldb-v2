import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import test from "node:test";

import {
  COMMUNICATION_PERMISSIONS,
  hasCommunicationPermission,
} from "../src/features/communication/permissions.ts";
import {
  canSendVerifiedPaymentSuccess,
  isChannelAllowedByPrivacy,
  maskEmail,
  maskPhone,
  redactCommunicationLogPayload,
  resolveAllowedChannelsWithFallback,
} from "../src/features/communication/privacy.ts";
import { validateGoogleWorkspaceSenderIdentity } from "../src/features/communication/providers.ts";
import {
  estimateInboundSpamScore,
  shouldIgnoreInboundEmail,
} from "../src/features/communication/support-inbox-rules.ts";
import {
  renderBrandedEmail,
  sanitizeActionUrl,
  validateTemplateVariables,
} from "../src/features/communication/templates.ts";
import {
  canAdvanceDeliveryStatus,
  mapEmailWebhookEventType,
  verifyHmacWebhookSignature,
} from "../src/features/communication/webhook-security.ts";

test("RBAC enforces all 10 communication permissions server-side", () => {
  assert.equal(COMMUNICATION_PERMISSIONS.length, 10);
  assert.equal(
    hasCommunicationPermission({ role: "SUPER_ADMIN" }, "MANAGE_COMMUNICATION_PROVIDERS"),
    true,
  );
  assert.equal(
    hasCommunicationPermission({ role: "SCHOOL_ADMIN", designation: "Principal" }, "MANAGE_COMMUNICATION_PRIVACY"),
    true,
  );
  assert.equal(
    hasCommunicationPermission({ role: "SCHOOL_ADMIN", designation: "Vice Principal" }, "MANAGE_COMMUNICATION_PRIVACY"),
    false,
  );
  assert.equal(
    hasCommunicationPermission({ role: "SCHOOL_ADMIN" }, "MANAGE_COMMUNICATION_PROVIDERS"),
    false,
  );
  assert.equal(
    hasCommunicationPermission({ role: "TEACHER" }, "SEND_BULK_COMMUNICATIONS"),
    false,
  );
  assert.equal(
    hasCommunicationPermission({ role: "PARENT" }, "VIEW_COMMUNICATIONS"),
    false,
  );
  assert.equal(
    hasCommunicationPermission(
      { role: "TEACHER", customPermissionsEnabled: true, permissions: ["COMM:APPROVE_COMMUNICATIONS"] },
      "APPROVE_COMMUNICATIONS",
    ),
    true,
  );
});

test("privacy modes always override automation rules and fallback channels", () => {
  for (const channel of ["WHATSAPP", "SMS"] as const) {
    assert.equal(isChannelAllowedByPrivacy({ privacyMode: "STANDARD", channel, contactPrivacyEnforced: true, containsSensitiveStudentData: false }).allowed, false);
  }
  assert.deepEqual(resolveAllowedChannelsWithFallback({ privacyMode: "STANDARD", preferredChannels: ["WHATSAPP"], fallbackChannels: ["SMS", "IN_APP"], smsEnabled: true, contactPrivacyEnforced: true }).allowed, ["IN_APP"]);
  assert.equal(
    isChannelAllowedByPrivacy({ privacyMode: "SCHOOL_ENCRYPTED", channel: "WHATSAPP" }).allowed,
    false,
  );
  assert.equal(
    isChannelAllowedByPrivacy({ privacyMode: "NO_COLLECTION", channel: "SMS" }).allowed,
    false,
  );
  assert.equal(
    isChannelAllowedByPrivacy({
      privacyMode: "SCHOOL_ENCRYPTED",
      channel: "EMAIL",
      containsSensitiveStudentData: true,
      hasAuthenticatedLinkOnly: false,
    }).allowed,
    false,
  );
  assert.equal(
    isChannelAllowedByPrivacy({
      privacyMode: "SCHOOL_ENCRYPTED",
      channel: "EMAIL",
      containsSensitiveStudentData: true,
      hasAuthenticatedLinkOnly: true,
    }).allowed,
    true,
  );

  const fallback = resolveAllowedChannelsWithFallback({
    privacyMode: "NO_COLLECTION",
    preferredChannels: ["WHATSAPP", "SMS"],
    fallbackChannels: ["EMAIL", "IN_APP"],
    smsEnabled: true,
  });
  assert.deepEqual(fallback.allowed, ["EMAIL", "IN_APP"]);
  assert.equal(fallback.blocked.length, 2);
});

test("Cashfree payment success notification guard blocks unverified or non-success statuses", () => {
  for (const status of ["INITIATED", "PENDING", "CANCELLED", "FAILED", "", null]) {
    assert.equal(
      canSendVerifiedPaymentSuccess({ gatewayStatus: status, verified: true, paymentPosted: true }).allowed,
      false,
      String(status),
    );
  }
  assert.equal(
    canSendVerifiedPaymentSuccess({ gatewayStatus: "SUCCESS", verified: false, paymentPosted: true }).allowed,
    false,
  );
  assert.equal(
    canSendVerifiedPaymentSuccess({ gatewayStatus: "SUCCESS", verified: true, paymentPosted: false }).allowed,
    false,
  );
  assert.equal(
    canSendVerifiedPaymentSuccess({ gatewayStatus: "SUCCESS", verified: true, paymentPosted: true }).allowed,
    true,
  );
});

test("template rendering escapes HTML, blocks javascript URLs, and supports Telugu/Hindi", () => {
  const check = validateTemplateVariables({
    templateText: "Hello {{parentName}}, fee {{feeAmount}} due {{dueDate}}",
    values: { parentName: "Lakshmi", feeAmount: "₹5,000", dueDate: "2027-01-10" },
  });
  assert.equal(check.valid, true);
  assert.equal(
    validateTemplateVariables({ templateText: "Hi {{unknownVar}}" }).valid,
    false,
  );
  assert.equal(sanitizeActionUrl("javascript:alert(1)"), null);
  assert.equal(sanitizeActionUrl("/demo/fees/outstanding"), "/demo/fees/outstanding");

  const rendered = renderBrandedEmail({
    schoolName: "ABC Public School",
    language: "te",
    subject: "ఫీజు రిమైండర్ {{studentName}}",
    bodyText: "నమస్కారం <script>alert(1)</script> {{parentName}}",
    ctaLabel: "చెల్లించండి",
    ctaUrl: "javascript:alert(1)",
    variables: { studentName: "Ravi", parentName: "<b>Rao</b>" },
  });
  assert.match(rendered.subject, /ఫీజు రిమైండర్ Ravi/);
  assert.ok(!rendered.html.includes("<script>"));
  assert.ok(rendered.html.includes("&lt;b&gt;Rao&lt;/b&gt;"));
  assert.ok(!rendered.html.includes("javascript:"));
});

test("webhook HMAC signature verification enforces authenticity, replay window, and monotonic status", () => {
  const secret = "test-secret-123";
  const body = JSON.stringify({ type: "email.delivered", data: { email_id: "m1" } });
  const now = 1_700_000_000;
  const sig = createHmac("sha256", secret).update(`${now}.${body}`).digest("hex");

  assert.equal(
    verifyHmacWebhookSignature({ rawBody: body, secret, signatureHeader: sig, timestampHeader: String(now), nowSeconds: now + 30 }).valid,
    true,
  );
  assert.equal(
    verifyHmacWebhookSignature({ rawBody: body, secret, signatureHeader: "0".repeat(64), timestampHeader: String(now), nowSeconds: now }).valid,
    false,
  );
  assert.equal(
    verifyHmacWebhookSignature({ rawBody: body, secret, signatureHeader: sig, timestampHeader: String(now - 600), nowSeconds: now }).valid,
    false,
  );

  assert.equal(canAdvanceDeliveryStatus("ACCEPTED", "DELIVERED"), true);
  assert.equal(canAdvanceDeliveryStatus("DELIVERED", "ACCEPTED"), false);
  assert.equal(mapEmailWebhookEventType("email.bounced").suppressReason, "HARD_BOUNCE");
  assert.equal(mapEmailWebhookEventType("email.complained").suppressReason, "COMPLAINT");
});

test("Workspace sender registry distinguishes OAuth mailboxes from aliases/groups", () => {
  assert.equal(validateGoogleWorkspaceSenderIdentity("support@schooldb.co.in").supportsIndependentOAuth, true);
  assert.equal(validateGoogleWorkspaceSenderIdentity("founder@schooldb.co.in").supportsIndependentOAuth, true);
  assert.equal(validateGoogleWorkspaceSenderIdentity("billing@schooldb.co.in").supportsIndependentOAuth, false);
  assert.equal(validateGoogleWorkspaceSenderIdentity("no-reply@schooldb.co.in").identityKind, "ALIAS");
  assert.equal(validateGoogleWorkspaceSenderIdentity("sales@schooldb.co.in").identityKind, "GROUP");
});

test("support email loop filter, spam heuristic, masking, and log redaction protect data", () => {
  assert.equal(shouldIgnoreInboundEmail("no-reply@schooldb.co.in").ignore, true);
  assert.equal(shouldIgnoreInboundEmail("parent@example.com").ignore, false);
  assert.ok(estimateInboundSpamScore("URGENT LOTTERY!!!!!", "wire transfer") >= 70);
  assert.equal(maskEmail("harikiran@schooldb.co.in"), "ha***@schooldb.co.in");
  assert.equal(maskPhone("+91 9876543210"), "******3210");

  const safe = redactCommunicationLogPayload({
    eventType: "FEE_PAYMENT_CONFIRMED",
    recipientEmail: "a@b.com",
    phone: "9876543210",
    otp: "123456",
    nested: { messageBody: "secret text", count: 2 },
  });
  assert.equal(safe.recipientEmail, "[REDACTED]");
  assert.equal(safe.phone, "[REDACTED]");
  assert.equal(safe.otp, "[REDACTED]");
  assert.deepEqual(safe.nested, { messageBody: "[REDACTED]", count: 2 });
  assert.equal(safe.eventType, "FEE_PAYMENT_CONFIRMED");
});


test("branded email uses a supplied school accent without accepting CSS injection", () => {
  const input = { schoolName: "Test school", subject: "School update", bodyText: "An update", variables: {} };
  const branded = renderBrandedEmail({ ...input, accentColor: "#8a1538" });
  assert.ok(branded.html.includes("background:#8a1538"));
  const invalid = renderBrandedEmail({ ...input, accentColor: "red; background:url(https://example.com)" });
  assert.ok(!invalid.html.includes("background:url"));
});
