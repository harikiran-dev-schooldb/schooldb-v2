import { createHash } from "node:crypto";

export type PrivacyMode = "STANDARD" | "SCHOOL_ENCRYPTED" | "NO_COLLECTION";
export type ChannelKey = "EMAIL" | "WHATSAPP" | "PUSH" | "IN_APP" | "SMS";

export function hashDestination(value: string): string {
  return createHash("sha256")
    .update(value.trim().toLowerCase())
    .digest("hex");
}

export function maskEmail(value: string | null | undefined): string {
  if (!value) return "—";
  const trimmed = value.trim();
  const [local, domain] = trimmed.split("@");
  if (!local || !domain) return "Email recorded";
  const visible = local.length <= 2 ? local.slice(0, 1) : local.slice(0, 2);
  return `${visible}***@${domain}`;
}

export function maskPhone(value: string | null | undefined): string {
  if (!value) return "—";
  const digits = value.replace(/\D/g, "");
  if (digits.length < 4) return "Phone recorded";
  return `******${digits.slice(-4)}`;
}

export function maskDestinationForChannel(
  channel: ChannelKey,
  value: string | null | undefined,
): string {
  if (channel === "EMAIL") return maskEmail(value);
  if (channel === "WHATSAPP" || channel === "SMS") return maskPhone(value);
  return value ? "Registered account" : "—";
}

export function isChannelAllowedByPrivacy(input: {
  privacyMode: PrivacyMode;
  channel: ChannelKey;
  containsSensitiveStudentData?: boolean;
  hasAuthenticatedLinkOnly?: boolean;
  contactPrivacyEnforced?: boolean;
}): { allowed: boolean; reason?: string } {
  const {
    privacyMode,
    channel,
    containsSensitiveStudentData = false,
    hasAuthenticatedLinkOnly = false,
    contactPrivacyEnforced = false,
  } = input;

  // WhatsApp and SMS are strictly disabled outside STANDARD privacy mode.
  if (
    (channel === "WHATSAPP" || channel === "SMS") &&
    (privacyMode !== "STANDARD" || contactPrivacyEnforced)
  ) {
    return {
      allowed: false,
      reason: `${channel} is disabled while school contact privacy is enforced.`,
    };
  }

  // Under enforced vault / encrypted / no-collection modes, never send
  // plaintext sensitive student details over external channels.
  if (
    (channel === "EMAIL" || channel === "WHATSAPP" || channel === "SMS") &&
    (privacyMode !== "STANDARD" || contactPrivacyEnforced) &&
    containsSensitiveStudentData &&
    !hasAuthenticatedLinkOnly
  ) {
    return {
      allowed: false,
      reason:
        "Sensitive student details cannot be sent in plaintext under this school's privacy policy. Use an authenticated expiring link instead.",
    };
  }

  return { allowed: true };
}

/**
 * Privacy ALWAYS overrides automation rules and channel fallback chains.
 */
export function resolveAllowedChannelsWithFallback(input: {
  privacyMode: PrivacyMode;
  preferredChannels: readonly ChannelKey[];
  fallbackChannels?: readonly ChannelKey[];
  containsSensitiveStudentData?: boolean;
  hasAuthenticatedLinkOnly?: boolean;
  contactPrivacyEnforced?: boolean;
  smsEnabled?: boolean;
}): { allowed: ChannelKey[]; blocked: Array<{ channel: ChannelKey; reason: string }> } {
  const candidates = [
    ...new Set([...input.preferredChannels, ...(input.fallbackChannels ?? [])]),
  ];
  const allowed: ChannelKey[] = [];
  const blocked: Array<{ channel: ChannelKey; reason: string }> = [];

  for (const channel of candidates) {
    if (channel === "SMS" && !input.smsEnabled) {
      blocked.push({ channel, reason: "SMS provider is disabled by feature flag." });
      continue;
    }
    const check = isChannelAllowedByPrivacy({
      privacyMode: input.privacyMode,
      channel,
      containsSensitiveStudentData: input.containsSensitiveStudentData,
      hasAuthenticatedLinkOnly: input.hasAuthenticatedLinkOnly,
      contactPrivacyEnforced: input.contactPrivacyEnforced,
    });
    if (check.allowed) {
      allowed.push(channel);
    } else {
      blocked.push({ channel, reason: check.reason ?? "Blocked by privacy policy." });
    }
  }

  return { allowed, blocked };
}

/**
 * Strict payment notification guard:
 * Never send a payment success message for initiated, pending, cancelled, or
 * failed Cashfree/gateway transactions.
 */
export function canSendVerifiedPaymentSuccess(input: {
  gatewayStatus: string | null | undefined;
  verified: boolean;
  paymentPosted?: boolean;
}): { allowed: boolean; reason?: string } {
  const normalized = (input.gatewayStatus ?? "").trim().toUpperCase();
  if (!input.verified) {
    return {
      allowed: false,
      reason: "Payment confirmation has not been cryptographically or API-verified.",
    };
  }
  if (normalized !== "SUCCESS" && normalized !== "PAID") {
    return {
      allowed: false,
      reason: `Payment success notifications are blocked for status "${normalized || "UNKNOWN"}".`,
    };
  }
  if (input.paymentPosted === false) {
    return {
      allowed: false,
      reason: "Fee receipt is not posted yet; wait for ledger confirmation.",
    };
  }
  return { allowed: true };
}

const SENSITIVE_LOG_KEY_PATTERN =
  /(email|phone|mobile|token|secret|password|otp|authorization|cookie|body|message|content|html)/i;

export function redactCommunicationLogPayload(
  payload: Record<string, unknown>,
): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(payload)) {
    if (SENSITIVE_LOG_KEY_PATTERN.test(key)) {
      clean[key] = "[REDACTED]";
      continue;
    }
    if (value && typeof value === "object" && !Array.isArray(value)) {
      clean[key] = redactCommunicationLogPayload(value as Record<string, unknown>);
      continue;
    }
    clean[key] = value;
  }
  return clean;
}
