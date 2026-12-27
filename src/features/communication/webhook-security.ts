import { createHmac, timingSafeEqual } from "node:crypto";

export type DeliveryStatusValue =
  | "QUEUED"
  | "PROCESSING"
  | "ACCEPTED"
  | "DELIVERED"
  | "BOUNCED"
  | "COMPLAINED"
  | "FAILED"
  | "DEAD_LETTER"
  | "SUPPRESSED"
  | "SKIPPED";

const STATUS_RANK: Record<DeliveryStatusValue, number> = {
  QUEUED: 1,
  PROCESSING: 2,
  ACCEPTED: 3,
  FAILED: 4,
  SKIPPED: 4,
  SUPPRESSED: 5,
  DEAD_LETTER: 6,
  DELIVERED: 7,
  BOUNCED: 8,
  COMPLAINED: 9,
};

export function canAdvanceDeliveryStatus(
  current: DeliveryStatusValue,
  incoming: DeliveryStatusValue,
): boolean {
  if (current === incoming) return false;
  return STATUS_RANK[incoming] > STATUS_RANK[current];
}

export function verifyHmacWebhookSignature(input: {
  rawBody: string;
  secret: string | null | undefined;
  signatureHeader: string | null | undefined;
  timestampHeader?: string | null;
  maxAgeSeconds?: number;
  nowSeconds?: number;
}): { valid: boolean; reason?: string } {
  if (!input.secret) {
    return { valid: false, reason: "Webhook secret is not configured." };
  }
  if (!input.signatureHeader) {
    return { valid: false, reason: "Missing webhook signature header." };
  }

  const maxAge = input.maxAgeSeconds ?? 300;
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const signedPayload = input.timestampHeader
    ? `${input.timestampHeader}.${input.rawBody}`
    : input.rawBody;

  if (input.timestampHeader) {
    const ts = Number(input.timestampHeader);
    if (!Number.isFinite(ts) || Math.abs(now - ts) > maxAge) {
      return { valid: false, reason: "Webhook timestamp expired or invalid." };
    }
  }

  const expectedHex = createHmac("sha256", input.secret)
    .update(signedPayload)
    .digest("hex");
  const normalizedProvided = input.signatureHeader
    .trim()
    .replace(/^sha256=/i, "")
    .replace(/^v1[,=]/i, "");

  if (normalizedProvided.length !== expectedHex.length) {
    return { valid: false, reason: "Signature mismatch." };
  }

  try {
    const valid = timingSafeEqual(
      Buffer.from(expectedHex, "utf8"),
      Buffer.from(normalizedProvided, "utf8"),
    );
    return valid ? { valid: true } : { valid: false, reason: "Signature mismatch." };
  } catch {
    return { valid: false, reason: "Signature comparison failed." };
  }
}

export function mapEmailWebhookEventType(rawType: string): {
  status: DeliveryStatusValue | null;
  suppressReason: "HARD_BOUNCE" | "COMPLAINT" | null;
} {
  const normalized = rawType.trim().toLowerCase();
  if (normalized === "email.sent" || normalized === "send" || normalized === "accepted") {
    return { status: "ACCEPTED", suppressReason: null };
  }
  if (normalized === "email.delivered" || normalized === "delivery" || normalized === "delivered") {
    return { status: "DELIVERED", suppressReason: null };
  }
  if (normalized === "email.bounced" || normalized === "bounce" || normalized === "bounced") {
    return { status: "BOUNCED", suppressReason: "HARD_BOUNCE" };
  }
  if (normalized === "email.complained" || normalized === "complaint" || normalized === "complained") {
    return { status: "COMPLAINED", suppressReason: "COMPLAINT" };
  }
  if (normalized === "email.delivery_delayed" || normalized === "deliverydelay") {
    return { status: null, suppressReason: null };
  }
  return { status: null, suppressReason: null };
}
